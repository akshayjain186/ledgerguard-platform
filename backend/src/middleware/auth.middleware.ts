import { Response, NextFunction } from 'express';
import { CustomRequest, UserRole } from '../types';
import { cryptoService } from '../services/crypto.service';
import { UnauthorizedError, ForbiddenError } from '../errors/AppError';

export function authenticate(req: CustomRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next(new UnauthorizedError('Missing or malformed Authorization header.'));
  }

  const token = authHeader.split(' ')[1];
  if (!token) {
    return next(new UnauthorizedError('Missing authentication token.'));
  }
  try {
    const decoded = cryptoService.verifyToken(token);
    req.user = {
      userId: decoded.userId,
      email: decoded.email,
      role: decoded.role,
      tenantId: decoded.tenantId,
      tenantSlug: decoded.tenantSlug,
    };
    next();
  } catch (err: any) {
    return next(new UnauthorizedError(`Authentication failed: ${err.message}`));
  }
}

export function authorize(...allowedRoles: UserRole[]) {
  return (req: CustomRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      return next(new UnauthorizedError('Unauthenticated request.'));
    }

    if (req.user.role === UserRole.SUPER_ADMIN) {
      return next(); // Super admin bypasses all role checks
    }

    if (!allowedRoles.includes(req.user.role)) {
      return next(
        new ForbiddenError(
          `User with role '${req.user.role}' lacks permission to access this resource. Allowed roles: [${allowedRoles.join(', ')}]`
        )
      );
    }

    next();
  };
}
