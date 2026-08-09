import { Router } from 'express';
import { tenantController } from '../controllers/tenant.controller';
import { authenticate, authorize } from '../middleware/auth.middleware';
import { validateBody } from '../middleware/validate.middleware';
import { CreateTenantDto, IsolationAuditDto } from '../dto/tenant.dto';
import { UserRole } from '../types';

const router = Router();

// Super Admin / Public Tenant creation
router.post(
  '/',
  authenticate,
  authorize(UserRole.SUPER_ADMIN),
  validateBody(CreateTenantDto),
  tenantController.createTenant
);

router.get('/', authenticate, tenantController.listTenants);
router.get('/diagnostics/pools', authenticate, authorize(UserRole.SUPER_ADMIN), tenantController.getPoolDiagnostics);
router.post(
  '/audit/isolation-test',
  authenticate,
  authorize(UserRole.SUPER_ADMIN),
  validateBody(IsolationAuditDto),
  tenantController.runIsolationAudit
);
router.get('/:idOrSlug', authenticate, tenantController.getTenant);
router.put('/:id/suspend', authenticate, authorize(UserRole.SUPER_ADMIN), tenantController.suspendTenant);
router.put('/:id/activate', authenticate, authorize(UserRole.SUPER_ADMIN), tenantController.activateTenant);
router.delete('/:id', authenticate, authorize(UserRole.SUPER_ADMIN), tenantController.deleteTenant);

export default router;
