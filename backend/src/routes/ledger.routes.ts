import { Router } from 'express';
import { ledgerController } from '../controllers/ledger.controller';
import { authenticate, authorize } from '../middleware/auth.middleware';
import { resolveTenant } from '../middleware/tenant.middleware';
import { UserRole } from '../types';

const router = Router();

router.use(authenticate);
router.use(resolveTenant);

router.get('/', ledgerController.listEntries);
router.get('/integrity/verify', ledgerController.verifyIntegrity);

// Concurrency Simulation and ACID Rollback Test Bench
router.post(
  '/simulate/concurrency',
  authorize(UserRole.SUPER_ADMIN, UserRole.TENANT_ADMIN, UserRole.MANAGER),
  ledgerController.simulateConcurrency
);

export default router;
