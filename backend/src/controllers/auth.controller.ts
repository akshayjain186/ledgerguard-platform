import { Response, NextFunction } from 'express';
import { CustomRequest } from '../types';
import { authService } from '../services/auth.service';

export class AuthController {
  public async signup(req: CustomRequest, res: Response, next: NextFunction) {
    try {
      const result = await authService.signup(req.body);
      res.status(201).json({
        success: true,
        message: 'Account created successfully.',
        data: result,
      });
    } catch (err) {
      next(err);
    }
  }

  public async login(req: CustomRequest, res: Response, next: NextFunction) {
    try {
      const result = await authService.login({
        email: req.body.email,
        password: req.body.password,
        ipAddress: (req.headers['x-forwarded-for'] as string) || req.socket.remoteAddress,
        userAgent: req.headers['user-agent'],
      });

      res.status(200).json({
        success: true,
        message: 'Authentication successful.',
        data: result,
      });
    } catch (err) {
      next(err);
    }
  }

  public async refreshToken(req: CustomRequest, res: Response, next: NextFunction) {
    try {
      const result = await authService.refreshToken(req.body.refreshToken);
      res.status(200).json({
        success: true,
        message: 'Token refreshed successfully.',
        data: result,
      });
    } catch (err) {
      next(err);
    }
  }

  public async switchTenant(req: CustomRequest, res: Response, next: NextFunction) {
    try {
      const result = await authService.switchTenant(req.user!.userId, req.body.tenantSlug);
      res.status(200).json({
        success: true,
        message: `Switched active tenant context to '${req.body.tenantSlug}'.`,
        data: result,
      });
    } catch (err) {
      next(err);
    }
  }

  public async forgotPassword(req: CustomRequest, res: Response, next: NextFunction) {
    try {
      const result = await authService.forgotPassword(req.body.email);
      res.status(200).json({
        success: true,
        data: result,
      });
    } catch (err) {
      next(err);
    }
  }

  public async resetPassword(req: CustomRequest, res: Response, next: NextFunction) {
    try {
      const result = await authService.resetPassword(req.body.token, req.body.password);
      res.status(200).json({
        success: true,
        data: result,
      });
    } catch (err) {
      next(err);
    }
  }

  public async getMe(req: CustomRequest, res: Response, next: NextFunction) {
    try {
      res.status(200).json({
        success: true,
        data: {
          user: req.user,
          tenant: req.tenant || null,
        },
      });
    } catch (err) {
      next(err);
    }
  }
}

export const authController = new AuthController();
