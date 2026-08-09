import { createApp } from './app';
import { env } from './config/env';
import { logger } from './config/logger';
import { connectMasterDatabase, closeMasterDatabase } from './database/master.connection';
import { initializeRedis, getRedisClient } from './config/redis';
import { initializeCryptoKeys } from './config/crypto';
import { seedDatabase } from './database/seed';
import { tenantConnectionManager } from './database/tenant.connection';

async function bootstrap() {
  try {
    logger.info('=====================================================');
    logger.info('🛡️  LEDGERGUARD ENTERPRISE ZERO-KNOWLEDGE BILLING ENGINE');
    logger.info('=====================================================');

    // 1. Initialize RSA-256 Cryptographic Keypair
    initializeCryptoKeys();

    // 2. Initialize Redis (Distributed Locks & Idempotency)
    initializeRedis();

    // 3. Connect to Master Database
    await connectMasterDatabase();

    // 4. Seed initial Master Data and Demo Tenant Databases
    await seedDatabase();

    // 5. Create Express App and Listen
    const app = createApp();
    const server = app.listen(env.PORT, () => {
      logger.info(`🚀 LedgerGuard API Server running in [${env.NODE_ENV}] mode`);
      logger.info(`🌐 Listening on http://localhost:${env.PORT}`);
      logger.info(`📚 Swagger API Documentation: http://localhost:${env.PORT}/api-docs`);
      logger.info(`🔐 Zero-Knowledge JWKS: http://localhost:${env.PORT}${env.API_PREFIX}/security/jwks.json`);
    });

    // Graceful Shutdown Handlers
    const shutdown = async (signal: string) => {
      logger.info(`Received ${signal}. Starting graceful shutdown of LedgerGuard...`);
      server.close(async () => {
        try {
          await tenantConnectionManager.closeAll();
          await closeMasterDatabase();
          const redis = getRedisClient();
          await redis.quit();
          logger.info('Clean shutdown completed.');
          process.exit(0);
        } catch (err) {
          logger.error('Error during shutdown:', err);
          process.exit(1);
        }
      });
    };

    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT', () => shutdown('SIGINT'));
  } catch (error) {
    logger.error('❌ Fatal error during LedgerGuard startup:', error);
    process.exit(1);
  }
}

bootstrap();
