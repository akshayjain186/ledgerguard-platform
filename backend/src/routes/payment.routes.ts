import { Router } from 'express';
import { paymentController } from '../controllers/payment.controller';
import { authenticate, authorize } from '../middleware/auth.middleware';
import { resolveTenant } from '../middleware/tenant.middleware';
import { validateBody } from '../middleware/validate.middleware';
import { ProcessPaymentDto, ProcessRefundDto } from '../dto/payment.dto';
import { UserRole } from '../types';

const router = Router();

router.use(authenticate);
router.use(resolveTenant);

router.post(
  '/charge',
  authorize(UserRole.SUPER_ADMIN, UserRole.TENANT_ADMIN, UserRole.MANAGER, UserRole.EMPLOYEE),
  validateBody(ProcessPaymentDto),
  paymentController.processPayment
);

router.post(
  '/refund',
  authorize(UserRole.SUPER_ADMIN, UserRole.TENANT_ADMIN),
  validateBody(ProcessRefundDto),
  paymentController.processRefund
);

router.get('/', paymentController.listPayments);
router.get('/webhooks/logs', authorize(UserRole.SUPER_ADMIN, UserRole.TENANT_ADMIN), paymentController.listWebhooks);

export default router;
