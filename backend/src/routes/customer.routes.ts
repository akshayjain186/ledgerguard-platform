import { Router } from 'express';
import { customerController } from '../controllers/customer.controller';
import { authenticate, authorize } from '../middleware/auth.middleware';
import { resolveTenant } from '../middleware/tenant.middleware';
import { validateBody } from '../middleware/validate.middleware';
import { CreateCustomerDto } from '../dto/billing.dto';
import { UserRole } from '../types';

const router = Router();

router.use(authenticate);
router.use(resolveTenant);

router.post('/', validateBody(CreateCustomerDto), customerController.createCustomer);
router.get('/', customerController.listCustomers);
router.get('/settings/company', customerController.getSettings);
router.put('/settings/company', authorize(UserRole.SUPER_ADMIN, UserRole.TENANT_ADMIN), customerController.updateSettings);
router.get('/:id', customerController.getCustomer);

export default router;
