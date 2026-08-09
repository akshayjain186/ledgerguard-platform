import { Request, Response, NextFunction } from 'express';
import { AppError } from '../errors/AppError';
import { logger } from '../config/logger';
import { env } from '../config/env';

export function errorHandler(err: Error, req: Request, res: Response, next: NextFunction) {
  if (err instanceof AppError) {
    if (err.statusCode >= 500) {
      logger.error(`[AppError] ${err.statusCode} - ${err.message}`, { stack: err.stack, details: err.details });
    } else {
      logger.warn(`[ClientError] ${err.statusCode} - ${err.message}`, { details: err.details });
    }

    return res.status(err.statusCode).json({
      success: false,
      errorCode: err.errorCode,
      message: err.message,
      details: err.details || null,
      timestamp: new Date().toISOString(),
      path: req.originalUrl,
    });
  }

  // Handle Mongoose duplicate key errors
  if ((err as any).code === 11000) {
    const field = Object.keys((err as any).keyValue || {})[0] || 'field';
    return res.status(409).json({
      success: false,
      errorCode: 'DUPLICATE_KEY_ERROR',
      message: `A record with this ${field} already exists.`,
      details: (err as any).keyValue,
      timestamp: new Date().toISOString(),
      path: req.originalUrl,
    });
  }

  // Unhandled internal server errors
  logger.error(`[UnhandledError] ${err.message}`, { stack: err.stack });

  return res.status(500).json({
    success: false,
    errorCode: 'INTERNAL_SERVER_ERROR',
    message: env.NODE_ENV === 'production' ? 'An unexpected internal error occurred.' : err.message,
    stack: env.NODE_ENV === 'development' ? err.stack : undefined,
    timestamp: new Date().toISOString(),
    path: req.originalUrl,
  });
}
