export enum UserRole {
  SUPER_ADMIN = 'SUPER_ADMIN',
  TENANT_ADMIN = 'TENANT_ADMIN',
  MANAGER = 'MANAGER',
  EMPLOYEE = 'EMPLOYEE',
  VIEWER = 'VIEWER',
}

export enum TenantStatus {
  ACTIVE = 'ACTIVE',
  SUSPENDED = 'SUSPENDED',
  PENDING = 'PENDING',
  DELETED = 'DELETED',
}

export enum InvoiceStatus {
  DRAFT = 'DRAFT',
  ISSUED = 'ISSUED',
  PENDING = 'PENDING',
  PAID = 'PAID',
  PARTIALLY_PAID = 'PARTIALLY_PAID',
  PARTIALLY_REFUNDED = 'PARTIALLY_REFUNDED',
  REFUNDED = 'REFUNDED',
  CANCELLED = 'CANCELLED',
  VOID = 'VOID',
}

export enum PaymentStatus {
  PENDING = 'PENDING',
  PROCESSING = 'PROCESSING',
  SUCCEEDED = 'SUCCEEDED',
  FAILED = 'FAILED',
  REFUNDED = 'REFUNDED',
  PARTIALLY_REFUNDED = 'PARTIALLY_REFUNDED',
  CANCELLED = 'CANCELLED',
}

export enum PaymentMethod {
  CREDIT_CARD = 'CREDIT_CARD',
  BANK_TRANSFER = 'BANK_TRANSFER',
  STRIPE_SIMULATED = 'STRIPE_SIMULATED',
  CRYPTO = 'CRYPTO',
  MANUAL = 'MANUAL',
}

export interface User {
  userId: string;
  email: string;
  name: string;
  role: UserRole;
  tenantId?: string;
  tenantSlug?: string;
}

export interface Tenant {
  _id?: string;
  tenantId: string;
  name: string;
  slug: string;
  databaseName: string;
  adminEmail: string;
  status: TenantStatus;
  plan: string;
  dbStatus?: string;
  metrics?: {
    userCount: number;
    invoiceCount: number;
    customerCount: number;
  };
  createdAt: string;
}

export interface LineItem {
  id: string;
  description: string;
  quantity: number;
  unitPrice: number;
  taxRate: number;
  taxAmount: number;
  discountRate: number;
  discountAmount: number;
  total: number;
}

export interface Invoice {
  _id: string;
  invoiceNumber: string;
  customerId: string;
  customerName: string;
  customerEmail: string;
  billingAddress?: any;
  status: InvoiceStatus;
  currency: string;
  issueDate: string;
  dueDate: string;
  paidAt?: string;
  lineItems: LineItem[];
  subtotal: number;
  discountTotal: number;
  taxTotal: number;
  totalAmount: number;
  amountPaid: number;
  amountRefunded: number;
  balanceDue: number;
  notes?: string;
  terms?: string;
  checksum: string;
  createdAt: string;
}

export interface Payment {
  _id: string;
  paymentId: string;
  invoiceId: string;
  invoiceNumber: string;
  customerId: string;
  amount: number;
  currency: string;
  paymentMethod: PaymentMethod;
  status: PaymentStatus;
  idempotencyKey: string;
  transactionReference: string;
  amountRefunded: number;
  refunds?: Array<{
    refundId: string;
    amount: number;
    reason: string;
    status: string;
    createdAt: string;
  }>;
  createdAt: string;
}

export interface LedgerEntry {
  _id: string;
  entryId: string;
  transactionId: string;
  account: string;
  type: 'DEBIT' | 'CREDIT';
  amount: number;
  currency: string;
  description: string;
  referenceType: string;
  referenceId: string;
  hash: string;
  previousHash: string;
  createdAt: string;
}

export interface Customer {
  _id: string;
  customerId: string;
  name: string;
  email: string;
  companyName?: string;
  phone?: string;
  taxNumber?: string;
  currency: string;
  totalInvoiced: number;
  totalPaid: number;
  outstandingBalance: number;
}

export interface AuditLog {
  _id: string;
  action: string;
  actorId: string;
  actorEmail: string;
  actorRole: string;
  ipAddress: string;
  userAgent: string;
  severity: 'INFO' | 'WARNING' | 'SECURITY' | 'CRITICAL';
  resourceType: string;
  resourceId: string;
  details: any;
  timestamp: string;
}
