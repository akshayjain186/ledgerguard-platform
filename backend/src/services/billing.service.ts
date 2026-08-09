import { Connection, ClientSession } from 'mongoose';
import { v4 as uuidv4 } from 'uuid';
import { cryptoService } from './crypto.service';
import { auditService } from './audit.service';
import {
  TenantModels,
  InvoiceStatus,
  LedgerAccountType,
  LedgerEntryType,
  AuditAction,
  LineItem,
} from '../types';
import { BadRequestError, NotFoundError } from '../errors/AppError';

export interface CreateInvoiceDto {
  customerId: string;
  dueDate: string | Date;
  currency?: string;
  lineItems: Array<{
    description: string;
    quantity: number;
    unitPrice: number;
    taxRate?: number;
    discountRate?: number;
  }>;
  notes?: string;
  terms?: string;
  metadata?: Record<string, any>;
}

export class BillingService {
  /**
   * Generates a new sequentially numbered Invoice in the tenant's isolated database
   * and creates corresponding double-entry accounting records (A/R vs Revenue & Tax Payable)
   */
  public async createInvoice(
    tenantId: string,
    tenantConnection: Connection,
    tenantModels: TenantModels,
    dto: CreateInvoiceDto,
    actor: { id: string; email: string; role: string }
  ) {
    if (!dto.lineItems || dto.lineItems.length === 0) {
      throw new BadRequestError('At least one line item is required.');
    }

    const customer = await tenantModels.Customer.findById(dto.customerId);
    if (!customer) {
      throw new NotFoundError(`Customer with ID '${dto.customerId}' not found.`);
    }

    // 1. Fetch Tenant Settings for prefix and default currency
    const settings = await tenantModels.TenantSetting.findOne();
    const prefix = settings?.invoicePrefix || 'INV';
    const currency = (dto.currency || customer.currency || settings?.defaultCurrency || 'USD').toUpperCase();

    // 2. Compute Sequential Invoice Number atomically
    const counter = await tenantModels.Counter.findByIdAndUpdate(
      'invoice',
      { $inc: { seq: 1 } },
      { new: true, upsert: true }
    );
    const year = new Date().getFullYear();
    const invoiceNumber = `${prefix}-${year}-${String(counter.seq).padStart(5, '0')}`;

    // 3. Calculate Line Items, Taxes, and Discounts
    let subtotal = 0;
    let discountTotal = 0;
    let taxTotal = 0;

    const computedLineItems: LineItem[] = dto.lineItems.map((item, idx) => {
      const quantity = Math.max(1, item.quantity);
      const unitPrice = Math.max(0, item.unitPrice);
      const basePrice = quantity * unitPrice;

      const discountRate = Math.min(100, Math.max(0, item.discountRate || 0));
      const discountAmount = Number(((basePrice * discountRate) / 100).toFixed(2));
      const priceAfterDiscount = basePrice - discountAmount;

      const taxRate = Math.max(0, item.taxRate !== undefined ? item.taxRate : settings?.defaultTaxRate || 18);
      const taxAmount = Number(((priceAfterDiscount * taxRate) / 100).toFixed(2));

      const lineTotal = Number((priceAfterDiscount + taxAmount).toFixed(2));

      subtotal += basePrice;
      discountTotal += discountAmount;
      taxTotal += taxAmount;

      return {
        id: `item_${idx + 1}_${uuidv4().substring(0, 6)}`,
        description: item.description,
        quantity,
        unitPrice,
        taxRate,
        taxAmount,
        discountRate,
        discountAmount,
        total: lineTotal,
      };
    });

    subtotal = Number(subtotal.toFixed(2));
    discountTotal = Number(discountTotal.toFixed(2));
    taxTotal = Number(taxTotal.toFixed(2));
    const totalAmount = Number((subtotal - discountTotal + taxTotal).toFixed(2));
    const balanceDue = totalAmount;

    // Cryptographic state checksum
    const checksum = cryptoService.computeSha256({
      invoiceNumber,
      totalAmount,
      amountPaid: 0,
      balanceDue,
      status: InvoiceStatus.ISSUED,
    });

    // 4. Save Invoice in Isolated Tenant DB
    const invoice = new tenantModels.Invoice({
      invoiceNumber,
      customerId: customer._id,
      customerName: customer.name,
      customerEmail: customer.email,
      billingAddress: customer.address,
      status: InvoiceStatus.ISSUED,
      currency,
      dueDate: new Date(dto.dueDate),
      lineItems: computedLineItems,
      subtotal,
      discountTotal,
      taxTotal,
      totalAmount,
      amountPaid: 0,
      amountRefunded: 0,
      balanceDue,
      notes: dto.notes || '',
      terms: dto.terms || settings?.invoiceFooter || 'Payment due within 30 days.',
      checksum,
      metadata: dto.metadata || {},
    });

    await invoice.save();

    // 5. Update Customer Total Invoiced & Balance
    await tenantModels.Customer.findByIdAndUpdate(customer._id, {
      $inc: {
        totalInvoiced: totalAmount,
        outstandingBalance: totalAmount,
      },
    });

    // 6. Record Initial Double-Entry Ledger Transactions
    // Debit Accounts Receivable (Asset) for total invoice value
    // Credit Revenue (Equity/Income) for subtotal - discounts
    // Credit Tax Payable (Liability) for tax total
    const latestEntry = await tenantModels.LedgerEntry.findOne({}, null, { sort: { createdAt: -1, _id: -1 } });
    const previousHash = latestEntry?.hash || 'GENESIS_BLOCK_00000000000000000000000000000000';

    const transactionGroupId = `TXN-INV-${uuidv4()}`;

    // Entry 1: Debit Accounts Receivable
    const arHash = cryptoService.computeSha256({
      entryId: `LED-INV-${Date.now()}-01`,
      transactionId: transactionGroupId,
      account: LedgerAccountType.ACCOUNTS_RECEIVABLE,
      type: LedgerEntryType.DEBIT,
      amount: totalAmount,
      currency,
      referenceId: invoiceNumber,
      previousHash,
    });

    const arEntry = new tenantModels.LedgerEntry({
      entryId: `LED-INV-${Date.now()}-01`,
      transactionId: transactionGroupId,
      account: LedgerAccountType.ACCOUNTS_RECEIVABLE,
      type: LedgerEntryType.DEBIT,
      amount: totalAmount,
      currency,
      description: `Accounts Receivable created for Invoice ${invoiceNumber}`,
      referenceType: 'INVOICE',
      referenceId: invoiceNumber,
      hash: arHash,
      previousHash,
    });

    // Entry 2: Credit Revenue
    const netRevenue = Number((subtotal - discountTotal).toFixed(2));
    const revHash = cryptoService.computeSha256({
      entryId: `LED-INV-${Date.now()}-02`,
      transactionId: transactionGroupId,
      account: LedgerAccountType.REVENUE,
      type: LedgerEntryType.CREDIT,
      amount: netRevenue,
      currency,
      referenceId: invoiceNumber,
      previousHash: arHash,
    });

    const revEntry = new tenantModels.LedgerEntry({
      entryId: `LED-INV-${Date.now()}-02`,
      transactionId: transactionGroupId,
      account: LedgerAccountType.REVENUE,
      type: LedgerEntryType.CREDIT,
      amount: netRevenue,
      currency,
      description: `Revenue recognized for Invoice ${invoiceNumber}`,
      referenceType: 'INVOICE',
      referenceId: invoiceNumber,
      hash: revHash,
      previousHash: arHash,
    });

    const ledgerEntries = [arEntry, revEntry];

    // Entry 3 (if tax applies): Credit Tax Payable
    if (taxTotal > 0) {
      const taxHash = cryptoService.computeSha256({
        entryId: `LED-INV-${Date.now()}-03`,
        transactionId: transactionGroupId,
        account: LedgerAccountType.TAX_PAYABLE,
        type: LedgerEntryType.CREDIT,
        amount: taxTotal,
        currency,
        referenceId: invoiceNumber,
        previousHash: revHash,
      });

      const taxEntry = new tenantModels.LedgerEntry({
        entryId: `LED-INV-${Date.now()}-03`,
        transactionId: transactionGroupId,
        account: LedgerAccountType.TAX_PAYABLE,
        type: LedgerEntryType.CREDIT,
        amount: taxTotal,
        currency,
        description: `Tax liability recognized for Invoice ${invoiceNumber}`,
        referenceType: 'INVOICE',
        referenceId: invoiceNumber,
        hash: taxHash,
        previousHash: revHash,
      });

      ledgerEntries.push(taxEntry);
    }

    await tenantModels.LedgerEntry.create(ledgerEntries);

    await auditService.logEvent({
      tenantId,
      tenantModels,
      action: AuditAction.INVOICE_CREATED,
      actorId: actor.id,
      actorEmail: actor.email,
      actorRole: actor.role,
      resourceType: 'INVOICE',
      resourceId: invoice.invoiceNumber,
      details: { totalAmount, customer: customer.name, currency },
    });

    return invoice;
  }

  /**
   * List paginated invoices with filters
   */
  public async listInvoices(
    tenantModels: TenantModels,
    query: {
      page?: number;
      limit?: number;
      status?: string;
      customerId?: string;
      search?: string;
    }
  ) {
    const page = Number(query.page) || 1;
    const limit = Math.min(Number(query.limit) || 20, 100);
    const skip = (page - 1) * limit;

    const filter: any = {};
    if (query.status) filter.status = query.status;
    if (query.customerId) filter.customerId = query.customerId;
    if (query.search) {
      filter.$or = [
        { invoiceNumber: { $regex: query.search, $options: 'i' } },
        { customerName: { $regex: query.search, $options: 'i' } },
        { customerEmail: { $regex: query.search, $options: 'i' } },
      ];
    }

    const [invoices, total] = await Promise.all([
      tenantModels.Invoice.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).exec(),
      tenantModels.Invoice.countDocuments(filter).exec(),
    ]);

    return {
      data: invoices,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1,
      },
    };
  }

  /**
   * Get single invoice with full customer and payments history
   */
  public async getInvoiceDetails(tenantModels: TenantModels, idOrNumber: string) {
    let invoice = await tenantModels.Invoice.findById(idOrNumber).catch(() => null);
    if (!invoice) {
      invoice = await tenantModels.Invoice.findOne({ invoiceNumber: idOrNumber });
    }
    if (!invoice) {
      throw new NotFoundError(`Invoice '${idOrNumber}' not found.`);
    }

    const payments = await tenantModels.Payment.find({ invoiceId: invoice._id }).sort({ createdAt: -1 });
    const ledgerEntries = await tenantModels.LedgerEntry.find({ referenceId: invoice.invoiceNumber }).sort({ createdAt: 1 });
    const settings = await tenantModels.TenantSetting.findOne();

    return {
      invoice,
      payments,
      ledgerEntries,
      organization: settings,
    };
  }

  /**
   * Cancel / Void an unpaid invoice
   */
  public async cancelInvoice(
    tenantId: string,
    tenantModels: TenantModels,
    invoiceId: string,
    actor: { id: string; email: string; role: string }
  ) {
    const invoice = await tenantModels.Invoice.findById(invoiceId);
    if (!invoice) {
      throw new NotFoundError(`Invoice with ID '${invoiceId}' not found.`);
    }

    if (invoice.amountPaid > 0) {
      throw new BadRequestError('Cannot cancel an invoice with payments applied. Process a refund first.');
    }

    invoice.status = InvoiceStatus.CANCELLED;
    invoice.cancelledAt = new Date();
    await invoice.save();

    // Adjust customer balance
    await tenantModels.Customer.findByIdAndUpdate(invoice.customerId, {
      $inc: {
        totalInvoiced: -invoice.totalAmount,
        outstandingBalance: -invoice.balanceDue,
      },
    });

    await auditService.logEvent({
      tenantId,
      tenantModels,
      action: AuditAction.INVOICE_CANCELLED,
      actorId: actor.id,
      actorEmail: actor.email,
      actorRole: actor.role,
      resourceType: 'INVOICE',
      resourceId: invoice.invoiceNumber,
    });

    return invoice;
  }
}

export const billingService = new BillingService();
