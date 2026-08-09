import { Router } from 'express';
import { authController } from '../controllers/auth.controller';
import { validateBody } from '../middleware/validate.middleware';
import { authenticate } from '../middleware/auth.middleware';
import { authRateLimiter } from '../middleware/rateLimiter.middleware';
import {
  SignupDto,
  LoginDto,
  RefreshTokenDto,
  SwitchTenantDto,
  ForgotPasswordDto,
  ResetPasswordDto,
} from '../dto/auth.dto';

const router = Router();

router.post('/signup', authRateLimiter, validateBody(SignupDto), authController.signup);
router.post('/login', authRateLimiter, validateBody(LoginDto), authController.login);
router.post('/refresh-token', validateBody(RefreshTokenDto), authController.refreshToken);
router.post('/switch-tenant', authenticate, validateBody(SwitchTenantDto), authController.switchTenant);
router.post('/forgot-password', authRateLimiter, validateBody(ForgotPasswordDto), authController.forgotPassword);
router.post('/reset-password', authRateLimiter, validateBody(ResetPasswordDto), authController.resetPassword);
router.get('/me', authenticate, authController.getMe);

export default router;
