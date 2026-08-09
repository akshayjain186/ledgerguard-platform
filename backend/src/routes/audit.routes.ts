import { Router } from 'express';
import { auditController } from '../controllers/audit.controller';
import { authenticate, authorize } from '../middleware/auth.middleware';
import { resolveTenant } from '../middleware/tenant.middleware';
import { UserRole } from '../types';

const router = Router();

router.use(authenticate);

// Global audit route for Super Admin
router.get(
  '/global',
  authorize(UserRole.SUPER_ADMIN),
  (req, res, next) => {
    req.query.scope = 'global';
    next();
  },
  auditController.getAuditLogs
);

// Tenant-scoped audit route
router.get('/', resolveTenant, auditController.getAuditLogs);

export default router;
