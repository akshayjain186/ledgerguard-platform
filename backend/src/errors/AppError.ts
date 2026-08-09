export class AppError extends Error {
  public readonly statusCode: number;
  public readonly errorCode: string;
  public readonly isOperational: boolean;
  public readonly details?: any;

  constructor(
    message: string,
    statusCode = 500,
    errorCode = 'INTERNAL_SERVER_ERROR',
    isOperational = true,
    details?: any
  ) {
    super(message);
    this.statusCode = statusCode;
    this.errorCode = errorCode;
    this.isOperational = isOperational;
    this.details = details;
    Object.setPrototypeOf(this, new.target.prototype);
    Error.captureStackTrace(this, this.constructor);
  }
}

export class BadRequestError extends AppError {
  constructor(message = 'Bad Request', details?: any) {
    super(message, 400, 'BAD_REQUEST', true, details);
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = 'Unauthorized', details?: any) {
    super(message, 401, 'UNAUTHORIZED', true, details);
  }
}

export class ForbiddenError extends AppError {
  constructor(message = 'Forbidden access', details?: any) {
    super(message, 403, 'FORBIDDEN', true, details);
  }
}

export class NotFoundError extends AppError {
  constructor(message = 'Resource not found', details?: any) {
    super(message, 404, 'NOT_FOUND', true, details);
  }
}

export class ConflictError extends AppError {
  constructor(message = 'Resource conflict', details?: any) {
    super(message, 409, 'CONFLICT', true, details);
  }
}

export class ValidationError extends AppError {
  constructor(message = 'Validation failed', details?: any) {
    super(message, 422, 'VALIDATION_ERROR', true, details);
  }
}

export class IdempotencyConflictError extends AppError {
  constructor(message = 'An identical operation is currently being processed or has already completed with this idempotency key', details?: any) {
    super(message, 409, 'IDEMPOTENCY_CONFLICT', true, details);
  }
}

export class ConcurrencyLockError extends AppError {
  constructor(message = 'Resource is currently locked by another financial transaction. Please retry in a moment.', details?: any) {
    super(message, 423, 'CONCURRENCY_LOCK_FAILED', true, details);
  }
}

export class DatabaseIsolationError extends AppError {
  constructor(message = 'Tenant database isolation failure', details?: any) {
    super(message, 503, 'DATABASE_ISOLATION_ERROR', true, details);
  }
}

export class TransactionRollbackError extends AppError {
  constructor(message = 'Financial transaction aborted and rolled back to maintain strict ledger state', details?: any) {
    super(message, 400, 'TRANSACTION_ROLLBACK', true, details);
  }
}
