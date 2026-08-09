import { Schema, Connection, Model } from 'mongoose';
import { InvoiceStatus, PaymentStatus, PaymentMethod, LedgerEntryType, LedgerAccountType, AuditAction, AuditSeverity } from '../../types';

// ==========================================
// 1. Counter Schema (Atomic Sequences)
// ==========================================
export const CounterSchema = new Schema(
  {
    _id: { type: String, required: true },
    seq: { type: Number, default: 0 },
  },
  { versionKey: false }
);

// ==========================================
// 2. Customer Schema
// ==========================================
export const CustomerSchema = new Schema(
  {
    customerId: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, trim: true, lowercase: true, index: true },
    companyName: { type: String, trim: true },
    phone: { type: String, trim: true },
    taxNumber: { type: String, trim: true }, // GSTIN, VAT, or EIN
    address: {
      street: { type: String, default: '' },
      city: { type: String, default: '' },
      state: { type: String, default: '' },
      postalCode: { type: String, default: '' },
      country: { type: String, default: 'US' },
    },
    currency: { type: String, default: 'USD' },
    totalInvoiced: { type: Number, default: 0 },
    totalPaid: { type: Number, default: 0 },
    outstandingBalance: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

// ==========================================
// 3. Invoice Schema
// ==========================================
const LineItemSchema = new Schema(
  {
    id: { type: String, required: true },
    description: { type: String, required: true },
    quantity: { type: Number, required: true, min: 1 },
    unitPrice: { type: Number, required: true, min: 0 },
    taxRate: { type: Number, default: 0, min: 0 },
    taxAmount: { type: Number, default: 0, min: 0 },
    discountRate: { type: Number, default: 0, min: 0 },
    discountAmount: { type: Number, default: 0, min: 0 },
    total: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

export const InvoiceSchema = new Schema(
  {
    invoiceNumber: { type: String, required: true, unique: true, index: true },
    customerId: { type: Schema.Types.ObjectId, ref: 'Customer', required: true, index: true },
    customerName: { type: String, required: true },
    customerEmail: { type: String, required: true },
    billingAddress: { type: Object, default: {} },
    status: {
      type: String,
      enum: Object.values(InvoiceStatus),
      default: InvoiceStatus.ISSUED,
      index: true,
    },
    currency: { type: String, default: 'USD', uppercase: true },
    issueDate: { type: Date, default: Date.now },
    dueDate: { type: Date, required: true },
    paidAt: { type: Date },
    cancelledAt: { type: Date },
    lineItems: { type: [LineItemSchema], required: true },
    subtotal: { type: Number, required: true, min: 0 },
    discountTotal: { type: Number, default: 0, min: 0 },
    taxTotal: { type: Number, default: 0, min: 0 },
    totalAmount: { type: Number, required: true, min: 0 },
    amountPaid: { type: Number, default: 0, min: 0 },
    amountRefunded: { type: Number, default: 0, min: 0 },
    balanceDue: { type: Number, required: true, min: 0 },
    notes: { type: String, default: '' },
    terms: { type: String, default: 'Payment due within 30 days.' },
    checksum: { type: String, required: true }, // Tamper-proofing SHA256
    metadata: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

InvoiceSchema.index({ createdAt: -1 });
InvoiceSchema.index({ status: 1, dueDate: 1 });

// ==========================================
// 4. Payment Schema
// ==========================================
const RefundItemSchema = new Schema(
  {
    refundId: { type: String, required: true },
    amount: { type: Number, required: true, min: 0.01 },
    reason: { type: String, default: 'Customer requested refund' },
    status: { type: String, default: 'SUCCEEDED' },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

export const PaymentSchema = new Schema(
  {
    paymentId: { type: String, required: true, unique: true, index: true },
    invoiceId: { type: Schema.Types.ObjectId, ref: 'Invoice', required: true, index: true },
    invoiceNumber: { type: String, required: true },
    customerId: { type: Schema.Types.ObjectId, ref: 'Customer', required: true, index: true },
    amount: { type: Number, required: true, min: 0.01 },
    currency: { type: String, default: 'USD', uppercase: true },
    paymentMethod: {
      type: String,
      enum: Object.values(PaymentMethod),
      default: PaymentMethod.STRIPE_SIMULATED,
    },
    status: {
      type: String,
      enum: Object.values(PaymentStatus),
      default: PaymentStatus.PROCESSING,
      index: true,
    },
    idempotencyKey: { type: String, required: true, unique: true, index: true },
    transactionReference: { type: String, required: true },
    failureReason: { type: String },
    retryCount: { type: Number, default: 0 },
    refunds: { type: [RefundItemSchema], default: [] },
    amountRefunded: { type: Number, default: 0 },
    metadata: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

PaymentSchema.index({ createdAt: -1 });

// ==========================================
// 5. Ledger Entry Schema (Double-Entry Bookkeeping)
// ==========================================
export const LedgerEntrySchema = new Schema(
  {
    entryId: { type: String, required: true, unique: true, index: true },
    transactionId: { type: String, required: true, index: true },
    account: {
      type: String,
      enum: Object.values(LedgerAccountType),
      required: true,
      index: true,
    },
    type: {
      type: String,
      enum: Object.values(LedgerEntryType),
      required: true,
    },
    amount: { type: Number, required: true, min: 0.01 },
    currency: { type: String, default: 'USD', uppercase: true },
    description: { type: String, required: true },
    referenceType: {
      type: String,
      enum: ['INVOICE', 'PAYMENT', 'REFUND', 'ADJUSTMENT'],
      required: true,
    },
    referenceId: { type: String, required: true, index: true },
    hash: { type: String, required: true }, // SHA256 of entry + prevHash
    previousHash: { type: String, required: true },
  },
  { timestamps: true }
);

LedgerEntrySchema.index({ transactionId: 1, createdAt: 1 });

// ==========================================
// 6. Tenant Settings Schema
// ==========================================
export const TenantSettingSchema = new Schema(
  {
    companyName: { type: String, required: true },
    logoUrl: { type: String, default: '' },
    defaultCurrency: { type: String, default: 'USD' },
    defaultTaxRate: { type: Number, default: 18 },
    taxName: { type: String, default: 'GST' },
    invoicePrefix: { type: String, default: 'INV' },
    invoiceFooter: { type: String, default: 'Thank you for your business!' },
    paymentTermsDays: { type: Number, default: 30 },
    webhookUrl: { type: String, default: '' },
    webhookSecret: { type: String, default: '' },
    rsaPublicKey: { type: String, default: '' },
    emailNotifications: {
      invoiceCreated: { type: Boolean, default: true },
      paymentSuccess: { type: Boolean, default: true },
      paymentFailed: { type: Boolean, default: true },
      refundSuccess: { type: Boolean, default: true },
    },
  },
  { timestamps: true }
);

// ==========================================
// 7. Audit Log Schema
// ==========================================
export const AuditLogSchema = new Schema(
  {
    action: {
      type: String,
      enum: Object.values(AuditAction),
      required: true,
      index: true,
    },
    actorId: { type: String, required: true, index: true },
    actorEmail: { type: String, required: true },
    actorRole: { type: String, required: true },
    ipAddress: { type: String, default: '127.0.0.1' },
    userAgent: { type: String, default: 'System' },
    severity: {
      type: String,
      enum: Object.values(AuditSeverity),
      default: AuditSeverity.INFO,
      index: true,
    },
    resourceType: { type: String, required: true },
    resourceId: { type: String, required: true },
    details: { type: Schema.Types.Mixed, default: {} },
    timestamp: { type: Date, default: Date.now, index: true },
  },
  { timestamps: true }
);

AuditLogSchema.index({ timestamp: -1 });

// ==========================================
// 8. Webhook Log Schema
// ==========================================
export const WebhookLogSchema = new Schema(
  {
    eventId: { type: String, required: true, unique: true, index: true },
    eventType: { type: String, required: true },
    payload: { type: Schema.Types.Mixed, required: true },
    url: { type: String, required: true },
    signature: { type: String, required: true },
    status: { type: String, enum: ['DELIVERED', 'FAILED', 'PENDING'], default: 'PENDING' },
    responseCode: { type: Number },
    responseBody: { type: String },
    attempts: { type: Number, default: 0 },
    deliveredAt: { type: Date },
  },
  { timestamps: true }
);

// ==========================================
// Helper to bind all schemas to a dynamically provided Mongoose connection
// ==========================================
export function bindTenantModels(conn: Connection) {
  return {
    Counter: conn.models.Counter || conn.model('Counter', CounterSchema),
    Customer: conn.models.Customer || conn.model('Customer', CustomerSchema),
    Invoice: conn.models.Invoice || conn.model('Invoice', InvoiceSchema),
    Payment: conn.models.Payment || conn.model('Payment', PaymentSchema),
    LedgerEntry: conn.models.LedgerEntry || conn.model('LedgerEntry', LedgerEntrySchema),
    TenantSetting: conn.models.TenantSetting || conn.model('TenantSetting', TenantSettingSchema),
    AuditLog: conn.models.AuditLog || conn.model('AuditLog', AuditLogSchema),
    WebhookLog: conn.models.WebhookLog || conn.model('WebhookLog', WebhookLogSchema),
  };
}
