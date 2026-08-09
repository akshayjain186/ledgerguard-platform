import { Router } from 'express';
import authRoutes from './auth.routes';
import tenantRoutes from './tenant.routes';
import billingRoutes from './billing.routes';
import paymentRoutes from './payment.routes';
import ledgerRoutes from './ledger.routes';
import analyticsRoutes from './analytics.routes';
import customerRoutes from './customer.routes';
import auditRoutes from './audit.routes';
import securityRoutes from './security.routes';

const router = Router();

// Health check
router.get('/health', (req, res) => {
  res.status(200).json({
    status: 'HEALTHY',
    service: 'LedgerGuard Enterprise Billing Engine',
    timestamp: new Date().toISOString(),
    version: '1.0.0',
    crypto: 'RSA-256 Enabled',
    multitenancy: 'Dynamic Database Isolation Enabled',
  });
});

router.use('/auth', authRoutes);
router.use('/tenants', tenantRoutes);
router.use('/invoices', billingRoutes);
router.use('/payments', paymentRoutes);
router.use('/ledger', ledgerRoutes);
router.use('/analytics', analyticsRoutes);
router.use('/customers', customerRoutes);
router.use('/audit', auditRoutes);
router.use('/security', securityRoutes);

export default router;
