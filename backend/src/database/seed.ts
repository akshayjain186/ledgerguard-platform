import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { v4 as uuidv4 } from 'uuid';
import { MasterUserModel } from '../models/master/MasterUser.model';
import { TenantModel } from '../models/master/Tenant.model';
import { tenantConnectionManager } from './tenant.connection';
import { UserRole, TenantStatus, InvoiceStatus, PaymentStatus, LedgerAccountType, LedgerEntryType } from '../types';
import { cryptoService } from '../services/crypto.service';
import { logger } from '../config/logger';

export async function seedDatabase() {
  try {
    logger.info('🌱 Checking if LedgerGuard master database requires initial seed...');

    const superAdminExists = await MasterUserModel.findOne({ email: 'superadmin@ledgerguard.io' });
    if (superAdminExists) {
      logger.info('Master database already seeded. Skipping initial bootstrap.');
      return;
    }

    logger.info('🌱 Seeding Master Database with Super Admin and Multi-Tenant Organizations...');

    const defaultPassword = 'Password123!';
    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(defaultPassword, salt);

    // 1. Create Super Admin
    await MasterUserModel.create({
      userId: 'usr_superadmin',
      email: 'superadmin@ledgerguard.io',
      passwordHash,
      name: 'Global Security Officer',
      role: UserRole.SUPER_ADMIN,
      isActive: true,
      isEmailVerified: true,
    });

    // 2. Provision Demo Tenant 1: Acme Corp
    const acmeTenant = await TenantModel.create({
      tenantId: 'ten_acmecorp',
      name: 'Acme Corporation',
      slug: 'acme-corp',
      databaseName: 'ledgerguard_tenant_acme_corp',
      adminEmail: 'admin@acme.com',
      status: TenantStatus.ACTIVE,
      plan: 'ENTERPRISE',
      features: {
        customDomain: true,
        auditRetentionDays: 365,
        advancedAnalytics: true,
        dedicatedDb: true,
        maxUsers: 50,
      },
    });

    // Create Acme Admin User
    await MasterUserModel.create({
      userId: 'usr_acme_admin',
      email: 'admin@acme.com',
      passwordHash,
      name: 'Alice Vance (Acme Admin)',
      role: UserRole.TENANT_ADMIN,
      tenantId: acmeTenant.tenantId,
      tenantSlug: acmeTenant.slug,
      isActive: true,
      isEmailVerified: true,
    });

    // Seed Acme Isolated Database
    const acmeDb = await tenantConnectionManager.getTenantConnection({
      id: acmeTenant.tenantId,
      slug: acmeTenant.slug,
      name: acmeTenant.name,
      databaseName: acmeTenant.databaseName,
      status: acmeTenant.status,
    });

    await acmeDb.models.TenantSetting.create({
      companyName: 'Acme Corporation',
      defaultCurrency: 'USD',
      defaultTaxRate: 18,
      taxName: 'GST',
      invoicePrefix: 'ACM',
      webhookSecret: `whsec_${crypto.randomBytes(24).toString('hex')}`,
    });

    const acmeCust1 = await acmeDb.models.Customer.create({
      customerId: 'CUST-0001',
      name: 'Nexus Cloud Technologies',
      email: 'finance@nexuscloud.io',
      companyName: 'Nexus Cloud Technologies LLC',
      phone: '+1 (555) 432-8901',
      taxNumber: 'US-EIN-4492019',
      address: { street: '500 Silicon Way', city: 'San Jose', state: 'CA', postalCode: '95110', country: 'US' },
      currency: 'USD',
      totalInvoiced: 12500,
      totalPaid: 12500,
      outstandingBalance: 0,
    });

    const acmeCust2 = await acmeDb.models.Customer.create({
      customerId: 'CUST-0002',
      name: 'Apex Global Logistics',
      email: 'accounts@apexlogistics.com',
      companyName: 'Apex Global Logistics',
      phone: '+1 (555) 876-1122',
      taxNumber: 'US-EIN-7729103',
      address: { street: '12 Harbor Blvd', city: 'Seattle', state: 'WA', postalCode: '98101', country: 'US' },
      currency: 'USD',
      totalInvoiced: 7800,
      totalPaid: 3900,
      outstandingBalance: 3900,
    });

    // Invoices for Acme
    const inv1 = await acmeDb.models.Invoice.create({
      invoiceNumber: 'ACM-2026-00001',
      customerId: acmeCust1._id,
      customerName: acmeCust1.name,
      customerEmail: acmeCust1.email,
      billingAddress: acmeCust1.address,
      status: InvoiceStatus.PAID,
      currency: 'USD',
      dueDate: new Date(Date.now() + 15 * 86400000),
      paidAt: new Date(),
      lineItems: [
        {
          id: 'item_1',
          description: 'Enterprise Cloud Infrastructure - Q1',
          quantity: 1,
          unitPrice: 10000,
          taxRate: 18,
          taxAmount: 1800,
          discountRate: 0,
          discountAmount: 0,
          total: 11800,
        },
        {
          id: 'item_2',
          description: 'Premium 24/7 SLA Support',
          quantity: 1,
          unitPrice: 700,
          taxRate: 0,
          taxAmount: 0,
          discountRate: 0,
          discountAmount: 0,
          total: 700,
        },
      ],
      subtotal: 10700,
      discountTotal: 0,
      taxTotal: 1800,
      totalAmount: 12500,
      amountPaid: 12500,
      amountRefunded: 0,
      balanceDue: 0,
      checksum: cryptoService.computeSha256({ invoiceNumber: 'ACM-2026-00001', totalAmount: 12500, status: InvoiceStatus.PAID }),
    });

    // Payment for inv1
    await acmeDb.models.Payment.create({
      paymentId: 'PAY-2026-00001',
      invoiceId: inv1._id,
      invoiceNumber: inv1.invoiceNumber,
      customerId: acmeCust1._id,
      amount: 12500,
      currency: 'USD',
      paymentMethod: 'STRIPE_SIMULATED',
      status: PaymentStatus.SUCCEEDED,
      idempotencyKey: 'seed-idemp-acme-001',
      transactionReference: 'txn_acme_seed_99182',
    });

    // Seed Ledger Entries for Acme
    const genesisHash = 'GENESIS_BLOCK_00000000000000000000000000000000';
    const acmeLed1 = await acmeDb.models.LedgerEntry.create({
      entryId: 'LED-ACM-001',
      transactionId: 'TXN-SEED-01',
      account: LedgerAccountType.CASH,
      type: LedgerEntryType.DEBIT,
      amount: 12500,
      currency: 'USD',
      description: 'Payment received for ACM-2026-00001',
      referenceType: 'PAYMENT',
      referenceId: 'PAY-2026-00001',
      hash: cryptoService.computeSha256({ entryId: 'LED-ACM-001', amount: 12500, previousHash: genesisHash }),
      previousHash: genesisHash,
    });

    await acmeDb.models.LedgerEntry.create({
      entryId: 'LED-ACM-002',
      transactionId: 'TXN-SEED-01',
      account: LedgerAccountType.ACCOUNTS_RECEIVABLE,
      type: LedgerEntryType.CREDIT,
      amount: 12500,
      currency: 'USD',
      description: 'Accounts receivable cleared for ACM-2026-00001',
      referenceType: 'PAYMENT',
      referenceId: 'PAY-2026-00001',
      hash: cryptoService.computeSha256({ entryId: 'LED-ACM-002', amount: 12500, previousHash: acmeLed1.hash }),
      previousHash: acmeLed1.hash,
    });

    // 3. Provision Demo Tenant 2: Cyberdyne Systems
    const cyberdyneTenant = await TenantModel.create({
      tenantId: 'ten_cyberdyne',
      name: 'Cyberdyne Systems',
      slug: 'cyberdyne',
      databaseName: 'ledgerguard_tenant_cyberdyne',
      adminEmail: 'admin@cyberdyne.com',
      status: TenantStatus.ACTIVE,
      plan: 'ENTERPRISE',
      features: {
        customDomain: true,
        auditRetentionDays: 365,
        advancedAnalytics: true,
        dedicatedDb: true,
        maxUsers: 50,
      },
    });

    // Create Cyberdyne Admin
    await MasterUserModel.create({
      userId: 'usr_cyberdyne_admin',
      email: 'admin@cyberdyne.com',
      passwordHash,
      name: 'Miles Dyson (Cyberdyne Admin)',
      role: UserRole.TENANT_ADMIN,
      tenantId: cyberdyneTenant.tenantId,
      tenantSlug: cyberdyneTenant.slug,
      isActive: true,
      isEmailVerified: true,
    });

    // Seed Cyberdyne Isolated Database
    const cyberdyneDb = await tenantConnectionManager.getTenantConnection({
      id: cyberdyneTenant.tenantId,
      slug: cyberdyneTenant.slug,
      name: cyberdyneTenant.name,
      databaseName: cyberdyneTenant.databaseName,
      status: cyberdyneTenant.status,
    });

    await cyberdyneDb.models.TenantSetting.create({
      companyName: 'Cyberdyne Systems',
      defaultCurrency: 'USD',
      defaultTaxRate: 20,
      taxName: 'VAT',
      invoicePrefix: 'CYB',
      webhookSecret: `whsec_${crypto.randomBytes(24).toString('hex')}`,
    });

    await cyberdyneDb.models.Customer.create({
      customerId: 'CUST-0001',
      name: 'Department of Defense DefenseNet',
      email: 'billing@defensenet.mil',
      companyName: 'DoD Autonomous Systems',
      phone: '+1 (555) 999-0001',
      taxNumber: 'US-GOV-9021',
      address: { street: 'Pentagon Corridor 4', city: 'Arlington', state: 'VA', postalCode: '20301', country: 'US' },
      currency: 'USD',
      totalInvoiced: 450000,
      totalPaid: 450000,
      outstandingBalance: 0,
    });

    logger.info('✅ Seed finished successfully!');
    logger.info('🔑 Super Admin: superadmin@ledgerguard.io / Password123!');
    logger.info('🔑 Acme Admin: admin@acme.com / Password123!');
    logger.info('🔑 Cyberdyne Admin: admin@cyberdyne.com / Password123!');
  } catch (error) {
    logger.error('Database seed error:', error);
  }
}
