import { connectMasterDatabase, closeMasterDatabase } from '../../src/database/master.connection';
import { tenantConnectionManager } from '../../src/database/tenant.connection';
import { tenantService } from '../../src/services/tenant.service';
import { billingService } from '../../src/services/billing.service';
import { ledgerEngineService } from '../../src/services/ledgerEngine.service';
import { initializeCryptoKeys } from '../../src/config/crypto';
import { initializeRedis } from '../../src/config/redis';
import { InvoiceStatus, PaymentStatus } from '../../src/types';

describe('Idempotent Ledger Engine & ACID Rollback Tests', () => {
  let tenant: any;
  let connection: any;
  let models: any;
  let customer: any;

  beforeAll(async () => {
    initializeCryptoKeys();
    initializeRedis();
    await connectMasterDatabase();

    tenant = await tenantService.createTenant({
      name: 'Gamma Financials',
      slug: 'gamma-fin',
      adminEmail: 'admin@gamma.com',
    });

    const tenantConn = await tenantConnectionManager.getTenantConnection({
      id: tenant.tenantId,
      slug: tenant.slug,
      name: tenant.name,
      databaseName: tenant.databaseName,
      status: tenant.status,
    });

    connection = tenantConn.connection;
    models = tenantConn.models;
    customer = await models.Customer.findOne();
  });

  afterAll(async () => {
    await tenantConnectionManager.closeAll();
    await closeMasterDatabase();
  });

  it('should process payment idempotently and return cached response on replay', async () => {
    const invoice = await billingService.createInvoice(
      tenant.tenantId,
      connection,
      models,
      {
        customerId: customer._id.toString(),
        dueDate: new Date(),
        lineItems: [{ description: 'Cloud Subscription', quantity: 1, unitPrice: 500 }],
      },
      { id: 'usr_test', email: 'tester@gamma.com', role: 'TENANT_ADMIN' }
    );

    const idempotencyKey = 'idemp_unique_key_001';

    // First call
    const firstAttempt = await ledgerEngineService.processPayment({
      tenantId: tenant.tenantId,
      tenantConnection: connection,
      tenantModels: models,
      invoiceId: invoice._id.toString(),
      amount: invoice.totalAmount,
      paymentMethod: 'STRIPE_SIMULATED',
      idempotencyKey,
      actor: { id: 'usr_test', email: 'tester@gamma.com', role: 'TENANT_ADMIN' },
    });

    expect(firstAttempt.success).toBe(true);
    expect(firstAttempt.invoice.status).toBe(InvoiceStatus.PAID);
    expect(firstAttempt.payment.status).toBe(PaymentStatus.SUCCEEDED);

    // Second call with same idempotency key
    const replayAttempt = await ledgerEngineService.processPayment({
      tenantId: tenant.tenantId,
      tenantConnection: connection,
      tenantModels: models,
      invoiceId: invoice._id.toString(),
      amount: invoice.totalAmount,
      paymentMethod: 'STRIPE_SIMULATED',
      idempotencyKey,
      actor: { id: 'usr_test', email: 'tester@gamma.com', role: 'TENANT_ADMIN' },
    });

    expect(replayAttempt.success).toBe(true);
    expect(replayAttempt.idempotentReplay).toBe(true);
    expect(replayAttempt.payment.paymentId).toBe(firstAttempt.payment.paymentId);
  });

  it('should rollback transaction and preserve state on simulated gateway failure', async () => {
    const invoice = await billingService.createInvoice(
      tenant.tenantId,
      connection,
      models,
      {
        customerId: customer._id.toString(),
        dueDate: new Date(),
        lineItems: [{ description: 'Rollback Test Item', quantity: 1, unitPrice: 300 }],
      },
      { id: 'usr_test', email: 'tester@gamma.com', role: 'TENANT_ADMIN' }
    );

    const initialBalanceDue = invoice.balanceDue;

    await expect(
      ledgerEngineService.processPayment({
        tenantId: tenant.tenantId,
        tenantConnection: connection,
        tenantModels: models,
        invoiceId: invoice._id.toString(),
        amount: 300,
        paymentMethod: 'STRIPE_SIMULATED',
        idempotencyKey: 'idemp_failure_key_002',
        actor: { id: 'usr_test', email: 'tester@gamma.com', role: 'TENANT_ADMIN' },
        simulateFailure: true,
      })
    ).rejects.toThrow();

    // Verify invoice balance due was NOT modified (state rolled back)
    const freshInvoice = await models.Invoice.findById(invoice._id);
    expect(freshInvoice.balanceDue).toBe(initialBalanceDue);
    expect(freshInvoice.status).toBe(InvoiceStatus.ISSUED);
  });
});
