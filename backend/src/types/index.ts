import { Request } from 'express';
import { Connection, Model } from 'mongoose';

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

export enum LedgerEntryType {
  DEBIT = 'DEBIT',
  CREDIT = 'CREDIT',
}

export enum LedgerAccountType {
  ACCOUNTS_RECEIVABLE = 'ACCOUNTS_RECEIVABLE',
  CASH = 'CASH',
  REVENUE = 'REVENUE',
  TAX_PAYABLE = 'TAX_PAYABLE',
  DISCOUNTS = 'DISCOUNTS',
  REFUND_EXPENSE = 'REFUND_EXPENSE',
}

export enum AuditAction {
  USER_SIGNUP = 'USER_SIGNUP',
  USER_LOGIN = 'USER_LOGIN',
  USER_LOGOUT = 'USER_LOGOUT',
  TOKEN_REFRESH = 'TOKEN_REFRESH',
  PASSWORD_RESET_REQUEST = 'PASSWORD_RESET_REQUEST',
  PASSWORD_RESET_SUCCESS = 'PASSWORD_RESET_SUCCESS',
  TENANT_CREATED = 'TENANT_CREATED',
  TENANT_UPDATED = 'TENANT_UPDATED',
  TENANT_SUSPENDED = 'TENANT_SUSPENDED',
  TENANT_ACTIVATED = 'TENANT_ACTIVATED',
  TENANT_DELETED = 'TENANT_DELETED',
  TENANT_SWITCHED = 'TENANT_SWITCHED',
  INVOICE_CREATED = 'INVOICE_CREATED',
  INVOICE_UPDATED = 'INVOICE_UPDATED',
  INVOICE_ISSUED = 'INVOICE_ISSUED',
  INVOICE_CANCELLED = 'INVOICE_CANCELLED',
  PAYMENT_ATTEMPTED = 'PAYMENT_ATTEMPTED',
  PAYMENT_SUCCEEDED = 'PAYMENT_SUCCEEDED',
  PAYMENT_FAILED = 'PAYMENT_FAILED',
  PAYMENT_REFUNDED = 'PAYMENT_REFUNDED',
  LEDGER_TRANSACTION_COMMITTED = 'LEDGER_TRANSACTION_COMMITTED',
  LEDGER_TRANSACTION_ROLLBACK = 'LEDGER_TRANSACTION_ROLLBACK',
  SECURITY_KEY_ROTATED = 'SECURITY_KEY_ROTATED',
  IDEMPOTENCY_DUPLICATE_BLOCKED = 'IDEMPOTENCY_DUPLICATE_BLOCKED',
}

export enum AuditSeverity {
  INFO = 'INFO',
  WARNING = 'WARNING',
  SECURITY = 'SECURITY',
  CRITICAL = 'CRITICAL',
}

export interface JwtPayload {
  userId: string;
  email: string;
  role: UserRole;
  tenantId?: string;
  tenantSlug?: string;
  tokenId?: string;
  iat?: number;
  exp?: number;
}

export interface AuthenticatedUser {
  userId: string;
  email: string;
  role: UserRole;
  tenantId?: string;
  tenantSlug?: string;
  name?: string;
}

export interface TenantContext {
  id: string;
  slug: string;
  name: string;
  databaseName: string;
  customUri?: string;
  status: TenantStatus;
}

export interface TenantModels {
  Invoice: Model<any>;
  Payment: Model<any>;
  LedgerEntry: Model<any>;
  Customer: Model<any>;
  TenantSetting: Model<any>;
  AuditLog: Model<any>;
  WebhookLog: Model<any>;
  Counter: Model<any>;
}

export interface CustomRequest extends Request {
  user?: AuthenticatedUser;
  tenant?: TenantContext;
  tenantDb?: Connection;
  tenantModels?: TenantModels;
  rawBody?: string;
  idempotencyKey?: string;
}

export interface PaginatedResult<T> {
  data: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface LineItem {
  id: string;
  description: string;
  quantity: number;
  unitPrice: number;
  taxRate: number; // percentage e.g. 18 for 18% GST
  taxAmount: number;
  discountRate: number; // percentage e.g. 10 for 10%
  discountAmount: number;
  total: number;
}
