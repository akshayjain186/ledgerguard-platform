import mongoose, { Connection } from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { env } from '../config/env';
import { logger } from '../config/logger';

let masterConnection: Connection | null = null;
let mongoMemoryServer: MongoMemoryServer | null = null;
let activeMasterUri: string = env.MONGODB_MASTER_URI;
let activeTenantBaseUri: string = env.MONGODB_TENANT_BASE_URI;

export async function connectMasterDatabase(): Promise<Connection> {
  if (masterConnection && masterConnection.readyState === 1) {
    return masterConnection;
  }

  try {
    if (env.NODE_ENV === 'test') {
      logger.info('Initializing MongoDB In-Memory Server for testing suite...');
      mongoMemoryServer = await MongoMemoryServer.create();
      activeMasterUri = mongoMemoryServer.getUri('ledgerguard_master');
      activeTenantBaseUri = mongoMemoryServer.getUri().replace(/\/$/, '');
    }

    logger.info(`Connecting to Master MongoDB Database at ${activeMasterUri.replace(/\/\/.*@/, '//***@')}...`);
    
    await mongoose.connect(activeMasterUri, {
      maxPoolSize: 20,
      minPoolSize: 2,
      serverSelectionTimeoutMS: 5000,
      socketTimeoutMS: 45000,
    });

    masterConnection = mongoose.connection;

    masterConnection.on('connected', () => {
      logger.info('✅ Master MongoDB Database connected successfully.');
    });

    masterConnection.on('error', (err) => {
      logger.error('❌ Master MongoDB connection error:', err);
    });

    masterConnection.on('disconnected', () => {
      logger.warn('⚠️ Master MongoDB disconnected.');
    });

    return masterConnection;
  } catch (error: any) {
    logger.warn(`Failed connecting to standalone MongoDB (${error.message}). Initializing embedded MongoMemoryServer fallback...`);
    try {
      mongoMemoryServer = await MongoMemoryServer.create();
      activeMasterUri = mongoMemoryServer.getUri('ledgerguard_master');
      activeTenantBaseUri = mongoMemoryServer.getUri().replace(/\/$/, '');
      
      await mongoose.connect(activeMasterUri, {
        maxPoolSize: 20,
      });
      masterConnection = mongoose.connection;
      logger.info(`✅ Embedded MongoMemoryServer connected successfully at ${activeMasterUri}`);
      return masterConnection;
    } catch (fallbackErr) {
      logger.error('❌ Fatal: Failed to initialize embedded MongoDB fallback:', fallbackErr);
      throw fallbackErr;
    }
  }
}

export function getMasterConnection(): Connection {
  if (!masterConnection) {
    throw new Error('Master database connection has not been initialized. Call connectMasterDatabase() first.');
  }
  return masterConnection;
}

export function getActiveTenantBaseUri(): string {
  return activeTenantBaseUri;
}

export async function closeMasterDatabase(): Promise<void> {
  if (masterConnection) {
    await mongoose.disconnect();
    masterConnection = null;
  }
  if (mongoMemoryServer) {
    await mongoMemoryServer.stop();
    mongoMemoryServer = null;
  }
  logger.info('Closed Master MongoDB connection.');
}
