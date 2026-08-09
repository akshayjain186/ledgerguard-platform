import { connectMasterDatabase, closeMasterDatabase } from '../../src/database/master.connection';
import { tenantConnectionManager } from '../../src/database/tenant.connection';
import { tenantService } from '../../src/services/tenant.service';
import { initializeCryptoKeys } from '../../src/config/crypto';
import { initializeRedis } from '../../src/config/redis';

describe('Tenant Dynamic Database Isolation Tests', () => {
  beforeAll(async () => {
    initializeCryptoKeys();
    initializeRedis();
    await connectMasterDatabase();
  });

  afterAll(async () => {
    await tenantConnectionManager.closeAll();
    await closeMasterDatabase();
  });

  it('should provision two distinct isolated tenant databases with zero data leakage', async () => {
    // 1. Create Tenant A
    const tenantA = await tenantService.createTenant({
      name: 'Alpha Corp',
      slug: 'alpha-corp',
      adminEmail: 'admin@alpha.com',
    });

    // 2. Create Tenant B
    const tenantB = await tenantService.createTenant({
      name: 'Beta Ltd',
      slug: 'beta-ltd',
      adminEmail: 'admin@beta.com',
    });

    expect(tenantA.databaseName).not.toEqual(tenantB.databaseName);

    // 3. Connect to Tenant A and insert an invoice
    const connA = await tenantConnectionManager.getTenantConnection({
      id: tenantA.tenantId,
      slug: tenantA.slug,
      name: tenantA.name,
      databaseName: tenantA.databaseName,
      status: tenantA.status,
    });

    const custA = await connA.models.Customer.findOne();
    await connA.models.Invoice.create({
      invoiceNumber: 'ALPHA-001',
      customerId: custA._id,
      customerName: 'Alpha Client',
      customerEmail: 'client@alpha.com',
      dueDate: new Date(),
      lineItems: [{ id: '1', description: 'Alpha Service', quantity: 1, unitPrice: 1000, taxRate: 0, taxAmount: 0, discountRate: 0, discountAmount: 0, total: 1000 }],
      subtotal: 1000,
      totalAmount: 1000,
      balanceDue: 1000,
      checksum: 'alpha_check_123',
    });

    // 4. Connect to Tenant B and verify ALPHA-001 does NOT exist in Beta database
    const connB = await tenantConnectionManager.getTenantConnection({
      id: tenantB.tenantId,
      slug: tenantB.slug,
      name: tenantB.name,
      databaseName: tenantB.databaseName,
      status: tenantB.status,
    });

    const alphaInvoiceInBeta = await connB.models.Invoice.findOne({ invoiceNumber: 'ALPHA-001' });
    expect(alphaInvoiceInBeta).toBeNull();

    // 5. Run isolation audit verification tool
    const auditResult = await tenantService.runIsolationAudit('alpha-corp', 'beta-ltd');
    expect(auditResult.isolationPassed).toBe(true);
    expect(auditResult.tenantA.invoicesInIsolatedDb).toBe(1);
    expect(auditResult.tenantB.invoicesInIsolatedDb).toBe(0);
  });
});
