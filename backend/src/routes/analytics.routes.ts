import { Router } from 'express';
import { analyticsController } from '../controllers/analytics.controller';
import { authenticate } from '../middleware/auth.middleware';
import { resolveTenant } from '../middleware/tenant.middleware';

const router = Router();

router.use(authenticate);
router.use(resolveTenant);

router.get('/dashboard', analyticsController.getDashboardMetrics);
router.get('/aging-report', analyticsController.getAgingReport);

export default router;
