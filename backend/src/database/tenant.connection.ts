import mongoose, { Connection } from 'mongoose';
import { bindTenantModels } from '../models/tenant/schemas';
import { TenantModels, TenantContext } from '../types';
import { getActiveTenantBaseUri } from './master.connection';
import { logger } from '../config/logger';
import { DatabaseIsolationError } from '../errors/AppError';
import { APP_CONSTANTS } from '../constants';

interface PooledTenantConnection {
  connection: Connection;
  models: TenantModels;
  lastAccessed: number;
  databaseName: string;
  tenantSlug: string;
}

class TenantConnectionManager {
  private pool: Map<string, PooledTenantConnection> = new Map();
  private maxPoolSize: number = 50;
  private cleanupInterval: NodeJS.Timeout | null = null;

  constructor() {
    this.startIdleEvictionJob();
  }

  /**
   * Retrieves or establishes an isolated database connection for a specific tenant
   */
  public async getTenantConnection(tenant: TenantContext): Promise<{ connection: Connection; models: TenantModels }> {
    const key = tenant.databaseName || `ledgerguard_tenant_${tenant.slug}`;

    // 1. Check if an active connection already exists in pool
    if (this.pool.has(key)) {
      const pooled = this.pool.get(key)!;
      if (pooled.connection.readyState === 1) {
        pooled.lastAccessed = Date.now();
        return { connection: pooled.connection, models: pooled.models };
      } else if (pooled.connection.readyState === 2) {
        // Connecting state, wait briefly
        await this.waitForConnection(pooled.connection);
        pooled.lastAccessed = Date.now();
        return { connection: pooled.connection, models: pooled.models };
      } else {
        // Disconnected or invalid, remove and recreate
        this.pool.delete(key);
      }
    }

    // 2. Build URI for this tenant's isolated database
    const baseUri = getActiveTenantBaseUri();
    const targetDbName = tenant.databaseName || `ledgerguard_tenant_${tenant.slug}`;
    const uri = tenant.customUri || `${baseUri}/${targetDbName}?authSource=admin`;

    logger.info(`🔌 Provisioning isolated database connection for Tenant [${tenant.name}] -> DB: [${targetDbName}]`);

    try {
      // 3. Create isolated connection
      const connection = mongoose.createConnection(uri, {
        maxPoolSize: APP_CONSTANTS.DEFAULT_POOL_SIZE,
        minPoolSize: 1,
        serverSelectionTimeoutMS: 5000,
        socketTimeoutMS: 45000,
        autoIndex: true,
      });

      await connection.asPromise();

      // 4. Bind tenant schemas to this connection
      const models = bindTenantModels(connection);

      // 5. Register listeners
      connection.on('error', (err) => {
        logger.error(`❌ Tenant DB Connection Error [${targetDbName}]:`, err);
      });

      connection.on('disconnected', () => {
        logger.warn(`⚠️ Tenant DB Connection Disconnected [${targetDbName}]`);
        this.pool.delete(key);
      });

      const pooledEntry: PooledTenantConnection = {
        connection,
        models,
        lastAccessed: Date.now(),
        databaseName: targetDbName,
        tenantSlug: tenant.slug,
      };

      this.pool.set(key, pooledEntry);

      // Check max pool size and evict oldest if needed
      if (this.pool.size > this.maxPoolSize) {
        this.evictOldestConnection();
      }

      logger.info(`✅ Successfully opened isolated database connection pool for tenant: ${tenant.slug}`);
      return { connection, models };
    } catch (error: any) {
      logger.error(`❌ Failed to connect to isolated tenant database [${targetDbName}]:`, error);
      throw new DatabaseIsolationError(`Failed to establish isolated database connection for tenant '${tenant.name}': ${error.message}`);
    }
  }

  /**
   * Health and Diagnostics metrics for all active tenant pools
   */
  public async getPoolDiagnostics() {
    const diagnostics = [];
    for (const [key, pooled] of this.pool.entries()) {
      const startTime = Date.now();
      let pingMs = -1;
      let status = 'DISCONNECTED';
      let collectionsCount = 0;

      try {
        if (pooled.connection.readyState === 1 && pooled.connection.db) {
          await pooled.connection.db.admin().ping();
          pingMs = Date.now() - startTime;
          status = 'CONNECTED_HEALTHY';
          const collections = await pooled.connection.db.listCollections().toArray();
          collectionsCount = collections.length;
        } else {
          status = 'CONNECTING_OR_STALE';
        }
      } catch (err) {
        status = 'PING_ERROR';
      }

      diagnostics.push({
        databaseKey: key,
        databaseName: pooled.databaseName,
        tenantSlug: pooled.tenantSlug,
        readyState: pooled.connection.readyState,
        status,
        pingMs,
        collectionsCount,
        lastAccessed: new Date(pooled.lastAccessed).toISOString(),
        idleSeconds: Math.round((Date.now() - pooled.lastAccessed) / 1000),
      });
    }

    return {
      activePoolsCount: this.pool.size,
      maxPoolSize: this.maxPoolSize,
      pools: diagnostics,
    };
  }

  /**
   * Close a specific tenant's database connection
   */
  public async closeTenantConnection(databaseName: string): Promise<void> {
    if (this.pool.has(databaseName)) {
      const entry = this.pool.get(databaseName)!;
      await entry.connection.close();
      this.pool.delete(databaseName);
      logger.info(`Closed isolated connection for tenant DB: ${databaseName}`);
    }
  }

  /**
   * Gracefully close all tenant pools on server shutdown
   */
  public async closeAll(): Promise<void> {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
    }
    for (const [key, entry] of this.pool.entries()) {
      try {
        await entry.connection.close();
      } catch (err) {
        // ignore
      }
    }
    this.pool.clear();
    logger.info('All tenant database connection pools cleanly disconnected.');
  }

  private evictOldestConnection() {
    let oldestKey: string | null = null;
    let oldestTime = Infinity;

    for (const [key, entry] of this.pool.entries()) {
      if (entry.lastAccessed < oldestTime) {
        oldestTime = entry.lastAccessed;
        oldestKey = key;
      }
    }

    if (oldestKey) {
      const entry = this.pool.get(oldestKey)!;
      entry.connection.close().catch(() => {});
      this.pool.delete(oldestKey);
      logger.info(`Evicted idle tenant database connection pool [${oldestKey}] to free system resources.`);
    }
  }

  private startIdleEvictionJob() {
    this.cleanupInterval = setInterval(() => {
      const now = Date.now();
      for (const [key, entry] of this.pool.entries()) {
        if (now - entry.lastAccessed > APP_CONSTANTS.MAX_IDLE_POOL_MS) {
          logger.info(`Evicting idle tenant connection: ${key} (Idle for > 5m)`);
          entry.connection.close().catch(() => {});
          this.pool.delete(key);
        }
      }
    }, 60000);
    if (this.cleanupInterval && typeof this.cleanupInterval.unref === 'function') {
      this.cleanupInterval.unref();
    }
  }

  private async waitForConnection(conn: Connection, timeoutMs = 5000): Promise<void> {
    const start = Date.now();
    while (conn.readyState === 2) {
      if (Date.now() - start > timeoutMs) {
        throw new Error('Connection timeout waiting for tenant database.');
      }
      await new Promise((r) => setTimeout(r, 50));
    }
  }
}

export const tenantConnectionManager = new TenantConnectionManager();
