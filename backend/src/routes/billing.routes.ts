import { Router } from 'express';
import { billingController } from '../controllers/billing.controller';
import { authenticate, authorize } from '../middleware/auth.middleware';
import { resolveTenant } from '../middleware/tenant.middleware';
import { validateBody } from '../middleware/validate.middleware';
import { CreateInvoiceDto } from '../dto/billing.dto';
import { UserRole } from '../types';

const router = Router();

router.use(authenticate);
router.use(resolveTenant);

router.post(
  '/',
  authorize(UserRole.SUPER_ADMIN, UserRole.TENANT_ADMIN, UserRole.MANAGER),
  validateBody(CreateInvoiceDto),
  billingController.createInvoice
);

router.get('/', billingController.listInvoices);
router.get('/:id', billingController.getInvoice);
router.put(
  '/:id/cancel',
  authorize(UserRole.SUPER_ADMIN, UserRole.TENANT_ADMIN),
  billingController.cancelInvoice
);

export default router;
