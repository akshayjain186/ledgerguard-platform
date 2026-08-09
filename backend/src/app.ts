import express, { Express } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import morgan from 'morgan';
import swaggerUi from 'swagger-ui-express';
import { env } from './config/env';
import { logger } from './config/logger';
import { swaggerSpec } from './config/swagger';
import apiRouter from './routes';
import { errorHandler } from './middleware/errorHandler.middleware';
import { apiRateLimiter } from './middleware/rateLimiter.middleware';

export function createApp(): Express {
  const app = express();

  // 1. Security Headers
  app.use(
    helmet({
      contentSecurityPolicy: false, // Swagger UI compatibility
      crossOriginEmbedderPolicy: false,
    })
  );

  // 2. CORS
  const allowedOrigins = env.CORS_ORIGIN.split(',').map((o) => o.trim());
  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin || allowedOrigins.includes(origin) || allowedOrigins.includes('*')) {
          return callback(null, true);
        }
        return callback(new Error(`Origin ${origin} not allowed by CORS`));
      },
      credentials: true,
      allowedHeaders: ['Content-Type', 'Authorization', 'x-tenant-id', 'idempotency-key', 'x-payload-signature'],
      exposedHeaders: ['idempotency-key', 'x-tenant-id'],
      methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
    })
  );

  // 3. Compression & Parsers
  app.use(compression());
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true, limit: '10mb' }));

  // 4. Request Logging
  app.use(
    morgan('tiny', {
      stream: {
        write: (message) => logger.info(message.trim()),
      },
    })
  );

  // 5. Global API Rate Limiter
  app.use(apiRateLimiter);

  // 6. Swagger API Documentation
  app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));
  app.get('/api-docs.json', (req, res) => {
    res.setHeader('Content-Type', 'application/json');
    res.send(swaggerSpec);
  });

  // 7. Mount Main API Routes
  app.use(env.API_PREFIX, apiRouter);

  // 8. 404 Fallback
  app.use((req, res) => {
    res.status(404).json({
      success: false,
      errorCode: 'ROUTE_NOT_FOUND',
      message: `API endpoint '${req.method} ${req.originalUrl}' does not exist.`,
    });
  });

  // 9. Centralized Error Handler
  app.use(errorHandler);

  return app;
}
