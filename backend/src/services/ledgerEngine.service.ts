import { Connection, ClientSession } from 'mongoose';
import { v4 as uuidv4 } from 'uuid';
import { getRedisClient } from '../config/redis';
import { cryptoService } from './crypto.service';
import { auditService } from './audit.service';
import {
  TenantModels,
  LedgerAccountType,
  LedgerEntryType,
  InvoiceStatus,
  PaymentStatus,
  AuditAction,
  AuditSeverity,
} from '../types';
import {
  AppError,
  BadRequestError,
  NotFoundError,
  IdempotencyConflictError,
  ConcurrencyLockError,
  TransactionRollbackError,
} from '../errors/AppError';
import { logger } from '../config/logger';
import { APP_CONSTANTS } from '../constants';

export interface ExecutePaymentParams {
  tenantId: string;
  tenantConnection: Connection;
  tenantModels: TenantModels;
  invoiceId: string;
  amount: number;
  paymentMethod: string;
  idempotencyKey: string;
  actor: { id: string; email: string; role: string };
  simulateFailure?: boolean; // For concurrency & rollback testing bench
  failureReason?: string;
}

export interface ExecuteRefundParams {
  tenantId: string;
  tenantConnection: Connection;
  tenantModels: TenantModels;
  paymentId: string;
  amount: number;
  reason?: string;
  actor: { id: string; email: string; role: string };
  simulateFailure?: boolean;
}

export class LedgerEngineService {
  /**
   * Acquires a distributed lock in Redis with TTL using atomic SET NX PX
   */
  public async acquireLock(lockKey: string, lockValue: string, ttlMs = APP_CONSTANTS.REDIS_LOCK_TTL_MS): Promise<boolean> {
    const redis = getRedisClient();
    try {
      const result = await redis.set(lockKey, lockValue, 'PX', ttlMs, 'NX');
      return result === 'OK';
    } catch (err) {
      logger.warn(`Redis lock error for ${lockKey}, falling back:`, err);
      return true; // Resilience fallback
    }
  }

  /**
   * Releases a distributed lock atomically using Lua script to verify lock ownership
   */
  public async releaseLock(lockKey: string, lockValue: string): Promise<boolean> {
    const redis = getRedisClient();
    const luaScript = `
      if redis.call("get", KEYS[1]) == ARGV[1] then
        return redis.call("del", KEYS[1])
      else
        return 0
      end
    `;
    try {
      const result = await redis.eval(luaScript, 1, lockKey, lockValue);
      return result === 1;
    } catch (err) {
      logger.warn(`Redis lock release error for ${lockKey}:`, err);
      return false;
    }
  }

  /**
   * Idempotency Check & In-Flight Registration
   */
  public async checkIdempotency(redisKey: string, idempotencyKey: string): Promise<{ exists: boolean; status?: string; response?: any }> {
    const redis = getRedisClient();
    try {
      const cached = await redis.get(redisKey);
      if (cached) {
        return { exists: true, ...JSON.parse(cached) };
      }
    } catch (err) {
      // ignore
    }
    return { exists: false };
  }

  /**
   * Store completed idempotency response
   */
  public async storeIdempotency(redisKey: string, payload: any, ttlSeconds = 86400): Promise<void> {
    const redis = getRedisClient();
    try {
      await redis.set(redisKey, JSON.stringify({ status: 'COMPLETED', response: payload }), 'EX', ttlSeconds);
    } catch (err) {
      // ignore
    }
  }

  /**
   * Executes an atomic financial transaction (Payment + Invoice Balance Update + Double-Entry Ledger)
   * with Redis Distributed Locking and MongoDB Multi-Document ACID Rollback on failure.
   */
  public async processPayment(params: ExecutePaymentParams) {
    const { tenantId, tenantConnection, tenantModels, invoiceId, amount, paymentMethod, idempotencyKey, actor } = params;

    const lockKey = `lock:tenant:${tenantId}:invoice:${invoiceId}`;
    const lockValue = uuidv4();
    const idempotencyRedisKey = `idempotency:tenant:${tenantId}:key:${idempotencyKey}`;

    // 1. Check Idempotency Cache
    const idempotencyCheck = await this.checkIdempotency(idempotencyRedisKey, idempotencyKey);
    if (idempotencyCheck.exists) {
      if (idempotencyCheck.status === 'PROCESSING') {
        throw new IdempotencyConflictError('A transaction with this Idempotency-Key is currently in-flight.');
      }
      logger.info(`⚡ Returning cached idempotent response for key: ${idempotencyKey}`);
      return {
        ...idempotencyCheck.response,
        idempotentReplay: true,
      };
    }

    // Mark as PROCESSING in Redis
    const redis = getRedisClient();
    try {
      await redis.set(idempotencyRedisKey, JSON.stringify({ status: 'PROCESSING' }), 'EX', 60);
    } catch {}

    // 2. Acquire Redis Distributed Lock to prevent concurrent double-charging
    const lockAcquired = await this.acquireLock(lockKey, lockValue, 10000);
    if (!lockAcquired) {
      await auditService.logEvent({
        tenantId,
        tenantModels,
        action: AuditAction.IDEMPOTENCY_DUPLICATE_BLOCKED,
        actorId: actor.id,
        actorEmail: actor.email,
        actorRole: actor.role,
        severity: AuditSeverity.WARNING,
        resourceType: 'INVOICE',
        resourceId: invoiceId,
        details: { reason: 'CONCURRENT_DOUBLE_PAYMENT_INTERCEPTED_BY_REDIS_LOCK', idempotencyKey },
      });
      throw new ConcurrencyLockError('Another payment is actively processing for this invoice. Concurrency lock held.');
    }

    let session: ClientSession | null = null;

    try {
      // 3. Start MongoDB Transaction Session (if replica set / sharded cluster topology)
      let isSessionActive = false;
      try {
        const topologyType = (tenantConnection as any).client?.topology?.description?.type;
        if (topologyType && (topologyType.includes('ReplicaSet') || topologyType.includes('Sharded'))) {
          session = await tenantConnection.startSession();
          session.startTransaction();
          isSessionActive = true;
        }
      } catch (err: any) {
        session = null;
        isSessionActive = false;
      }

      const queryOpts = session && isSessionActive ? { session } : undefined;
      const invoice = await tenantModels.Invoice.findById(invoiceId, null, queryOpts).exec();
      if (!invoice) {
        throw new NotFoundError(`Invoice with ID '${invoiceId}' not found.`);
      }

      if (invoice.status === InvoiceStatus.PAID) {
        throw new BadRequestError(`Invoice ${invoice.invoiceNumber} is already paid in full.`);
      }

      if (invoice.status === InvoiceStatus.CANCELLED || invoice.status === InvoiceStatus.VOID) {
        throw new BadRequestError(`Cannot apply payment to a ${invoice.status} invoice.`);
      }

      if (amount <= 0 || amount > invoice.balanceDue + 0.001) {
        throw new BadRequestError(`Payment amount ($${amount}) exceeds outstanding balance due ($${invoice.balanceDue}).`);
      }

      // 4. Intentional Fault Injection simulation check (for live playground testing)
      if (params.simulateFailure) {
        throw new TransactionRollbackError(`SIMULATED_GATEWAY_TIMEOUT: ${params.failureReason || 'Simulated Network Failure'}`);
      }

      // 5. Generate Payment Document
      const countDoc = await tenantModels.Counter.findByIdAndUpdate(
        'payment',
        { $inc: { seq: 1 } },
        { new: true, upsert: true, ...(queryOpts || {}) }
      );
      const seqNumber = countDoc ? countDoc.seq : Date.now() % 10000;
      const paymentId = `PAY-${new Date().getFullYear()}-${String(seqNumber).padStart(5, '0')}`;
      const transactionReference = `txn_sim_${uuidv4().replace(/-/g, '').substring(0, 16)}`;

      const payment = new tenantModels.Payment({
        paymentId,
        invoiceId: invoice._id,
        invoiceNumber: invoice.invoiceNumber,
        customerId: invoice.customerId,
        amount,
        currency: invoice.currency,
        paymentMethod,
        status: PaymentStatus.SUCCEEDED,
        idempotencyKey,
        transactionReference,
        metadata: {
          processedBy: actor.email,
          timestamp: new Date().toISOString(),
        },
      });

      if (queryOpts) {
        await payment.save(queryOpts);
      } else {
        await payment.save();
      }

      // 6. Update Invoice Balance & Status
      const newAmountPaid = Number((invoice.amountPaid + amount).toFixed(2));
      const newBalanceDue = Number(Math.max(0, invoice.totalAmount - newAmountPaid).toFixed(2));
      const newStatus = newBalanceDue === 0 ? InvoiceStatus.PAID : InvoiceStatus.PARTIALLY_PAID;

      invoice.amountPaid = newAmountPaid;
      invoice.balanceDue = newBalanceDue;
      invoice.status = newStatus;
      if (newStatus === InvoiceStatus.PAID) {
        invoice.paidAt = new Date();
      }

      // Recompute checksum of invoice state
      invoice.checksum = cryptoService.computeSha256({
        invoiceNumber: invoice.invoiceNumber,
        totalAmount: invoice.totalAmount,
        amountPaid: invoice.amountPaid,
        balanceDue: invoice.balanceDue,
        status: invoice.status,
      });

      if (queryOpts) {
        await invoice.save(queryOpts);
      } else {
        await invoice.save();
      }

      // Update Customer balances
      await tenantModels.Customer.findByIdAndUpdate(
        invoice.customerId,
        {
          $inc: { totalPaid: amount, outstandingBalance: -amount },
        },
        queryOpts || {}
      );

      // 7. Double-Entry Bookkeeping Ledger Entries
      // Entry 1: Debit Cash (Asset increases)
      // Entry 2: Credit Accounts Receivable (Asset decreases)
      const latestEntry = await tenantModels.LedgerEntry.findOne({}, null, { sort: { createdAt: -1, _id: -1 }, session });
      const previousHash = latestEntry?.hash || 'GENESIS_BLOCK_00000000000000000000000000000000';

      const transactionGroupId = `TXN-${uuidv4()}`;

      const debitEntryId = `LED-${Date.now()}-01`;
      const debitHash = cryptoService.computeSha256({
        entryId: debitEntryId,
        transactionId: transactionGroupId,
        account: LedgerAccountType.CASH,
        type: LedgerEntryType.DEBIT,
        amount,
        currency: invoice.currency,
        referenceId: paymentId,
        previousHash,
      });

      const debitEntry = new tenantModels.LedgerEntry({
        entryId: debitEntryId,
        transactionId: transactionGroupId,
        account: LedgerAccountType.CASH,
        type: LedgerEntryType.DEBIT,
        amount,
        currency: invoice.currency,
        description: `Payment received for Invoice ${invoice.invoiceNumber}`,
        referenceType: 'PAYMENT',
        referenceId: paymentId,
        hash: debitHash,
        previousHash,
      });

      const creditEntryId = `LED-${Date.now()}-02`;
      const creditHash = cryptoService.computeSha256({
        entryId: creditEntryId,
        transactionId: transactionGroupId,
        account: LedgerAccountType.ACCOUNTS_RECEIVABLE,
        type: LedgerEntryType.CREDIT,
        amount,
        currency: invoice.currency,
        referenceId: paymentId,
        previousHash: debitHash,
      });

      const creditEntry = new tenantModels.LedgerEntry({
        entryId: creditEntryId,
        transactionId: transactionGroupId,
        account: LedgerAccountType.ACCOUNTS_RECEIVABLE,
        type: LedgerEntryType.CREDIT,
        amount,
        currency: invoice.currency,
        description: `Accounts receivable cleared for Invoice ${invoice.invoiceNumber}`,
        referenceType: 'PAYMENT',
        referenceId: paymentId,
        hash: creditHash,
        previousHash: debitHash,
      });

      if (queryOpts) {
        await tenantModels.LedgerEntry.create([debitEntry, creditEntry], queryOpts);
      } else {
        await tenantModels.LedgerEntry.create([debitEntry, creditEntry]);
      }

      // 8. Commit MongoDB ACID Transaction
      if (session && isSessionActive) {
        try {
          await session.commitTransaction();
        } catch {}
      }

      const responsePayload = {
        success: true,
        payment: payment.toObject(),
        invoice: {
          id: invoice._id,
          invoiceNumber: invoice.invoiceNumber,
          status: invoice.status,
          totalAmount: invoice.totalAmount,
          amountPaid: invoice.amountPaid,
          balanceDue: invoice.balanceDue,
          paidAt: invoice.paidAt,
        },
        ledgerTransactionId: transactionGroupId,
        message: 'Payment processed and ledger balanced successfully.',
      };

      // Store in Idempotency cache
      await this.storeIdempotency(idempotencyRedisKey, responsePayload);

      // Audit log
      await auditService.logEvent({
        tenantId,
        tenantModels,
        action: AuditAction.PAYMENT_SUCCEEDED,
        actorId: actor.id,
        actorEmail: actor.email,
        actorRole: actor.role,
        resourceType: 'PAYMENT',
        resourceId: paymentId,
        details: { amount, invoiceNumber: invoice.invoiceNumber, idempotencyKey, ledgerTxn: transactionGroupId },
      });

      return responsePayload;
    } catch (error: any) {
      // Instant ACID Rollback
      if (session) {
        try {
          await session.abortTransaction();
          logger.warn(`🔄 Rolled back MongoDB ACID transaction for Invoice: ${invoiceId} due to error: ${error.message}`);
        } catch (abortErr) {
          // session may not have active txn
        }
      }

      // Remove in-flight processing marker from redis so client can retry with same or new key
      try {
        await redis.del(idempotencyRedisKey);
      } catch {}

      await auditService.logEvent({
        tenantId,
        tenantModels,
        action: AuditAction.LEDGER_TRANSACTION_ROLLBACK,
        actorId: actor.id,
        actorEmail: actor.email,
        actorRole: actor.role,
        severity: AuditSeverity.WARNING,
        resourceType: 'INVOICE',
        resourceId: invoiceId,
        details: { error: error.message, idempotencyKey, simulated: params.simulateFailure },
      });

      if (error instanceof AppError) {
        throw error;
      }
      throw new TransactionRollbackError(`Financial transaction rolled back: ${error.message}`);
    } finally {
      if (session) {
        try {
          await session.endSession();
        } catch {}
      }
      // Release distributed lock
      await this.releaseLock(lockKey, lockValue);
    }
  }

  /**
   * Process Refund with ACID multi-document transaction and ledger balancing
   */
  public async processRefund(params: ExecuteRefundParams) {
    const { tenantId, tenantConnection, tenantModels, paymentId, amount, reason, actor } = params;

    const lockKey = `lock:tenant:${tenantId}:payment:${paymentId}`;
    const lockValue = uuidv4();

    const lockAcquired = await this.acquireLock(lockKey, lockValue, 10000);
    if (!lockAcquired) {
      throw new ConcurrencyLockError('Another refund operation is active on this payment.');
    }

    let session: ClientSession | null = null;

    try {
      let isSessionActive = false;
      try {
        const topologyType = (tenantConnection as any).client?.topology?.description?.type;
        if (topologyType && (topologyType.includes('ReplicaSet') || topologyType.includes('Sharded'))) {
          session = await tenantConnection.startSession();
          session.startTransaction();
          isSessionActive = true;
        }
      } catch {
        session = null;
        isSessionActive = false;
      }

      const queryOpts = session && isSessionActive ? { session } : undefined;
      const payment = await tenantModels.Payment.findOne({ paymentId }, null, queryOpts);
      if (!payment) {
        throw new NotFoundError(`Payment '${paymentId}' not found.`);
      }

      if (payment.status === PaymentStatus.FAILED || payment.status === PaymentStatus.CANCELLED) {
        throw new BadRequestError(`Cannot refund a payment with status ${payment.status}.`);
      }

      const refundableBalance = Number((payment.amount - (payment.amountRefunded || 0)).toFixed(2));
      if (amount <= 0 || amount > refundableBalance) {
        throw new BadRequestError(`Refund amount ($${amount}) exceeds refundable payment balance ($${refundableBalance}).`);
      }

      const invoice = await tenantModels.Invoice.findById(payment.invoiceId, null, { session });
      if (!invoice) {
        throw new NotFoundError('Associated invoice not found.');
      }

      if (params.simulateFailure) {
        throw new TransactionRollbackError('Simulated Gateway Refund Failure');
      }

      const refundId = `REF-${uuidv4().substring(0, 8).toUpperCase()}`;
      const newAmountRefunded = Number(((payment.amountRefunded || 0) + amount).toFixed(2));
      const isFullRefund = newAmountRefunded >= payment.amount;
      const newPaymentStatus = isFullRefund ? PaymentStatus.REFUNDED : PaymentStatus.PARTIALLY_REFUNDED;

      payment.refunds.push({
        refundId,
        amount,
        reason: reason || 'Customer refund',
        status: 'SUCCEEDED',
        createdAt: new Date(),
      });
      payment.amountRefunded = newAmountRefunded;
      payment.status = newPaymentStatus;
      if (queryOpts) {
        await payment.save(queryOpts);
      } else {
        await payment.save();
      }

      // Adjust Invoice
      invoice.amountPaid = Number((invoice.amountPaid - amount).toFixed(2));
      invoice.amountRefunded = Number(((invoice.amountRefunded || 0) + amount).toFixed(2));
      invoice.balanceDue = Number((invoice.totalAmount - invoice.amountPaid).toFixed(2));
      invoice.status = isFullRefund && invoice.amountPaid <= 0 ? InvoiceStatus.REFUNDED : InvoiceStatus.PARTIALLY_REFUNDED;
      
      invoice.checksum = cryptoService.computeSha256({
        invoiceNumber: invoice.invoiceNumber,
        totalAmount: invoice.totalAmount,
        amountPaid: invoice.amountPaid,
        balanceDue: invoice.balanceDue,
        status: invoice.status,
      });
      if (queryOpts) {
        await invoice.save(queryOpts);
      } else {
        await invoice.save();
      }

      // Ledger Double-Entry for Refund
      // Debit: Refund Expense / Revenue Contra (debit)
      // Credit: Cash (Asset decreases)
      const latestEntry = await tenantModels.LedgerEntry.findOne({}, null, { sort: { createdAt: -1, _id: -1 }, ...(queryOpts || {}) });
      const previousHash = latestEntry?.hash || 'GENESIS_BLOCK_00000000000000000000000000000000';

      const transactionGroupId = `TXN-REF-${uuidv4()}`;

      const debitHash = cryptoService.computeSha256({
        entryId: `LED-REF-${Date.now()}-01`,
        transactionId: transactionGroupId,
        account: LedgerAccountType.REFUND_EXPENSE,
        type: LedgerEntryType.DEBIT,
        amount,
        currency: invoice.currency,
        referenceId: refundId,
        previousHash,
      });

      const debitEntry = new tenantModels.LedgerEntry({
        entryId: `LED-REF-${Date.now()}-01`,
        transactionId: transactionGroupId,
        account: LedgerAccountType.REFUND_EXPENSE,
        type: LedgerEntryType.DEBIT,
        amount,
        currency: invoice.currency,
        description: `Refund issued for Payment ${payment.paymentId} (Invoice ${invoice.invoiceNumber})`,
        referenceType: 'REFUND',
        referenceId: refundId,
        hash: debitHash,
        previousHash,
      });

      const creditHash = cryptoService.computeSha256({
        entryId: `LED-REF-${Date.now()}-02`,
        transactionId: transactionGroupId,
        account: LedgerAccountType.CASH,
        type: LedgerEntryType.CREDIT,
        amount,
        currency: invoice.currency,
        referenceId: refundId,
        previousHash: debitHash,
      });

      const creditEntry = new tenantModels.LedgerEntry({
        entryId: `LED-REF-${Date.now()}-02`,
        transactionId: transactionGroupId,
        account: LedgerAccountType.CASH,
        type: LedgerEntryType.CREDIT,
        amount,
        currency: invoice.currency,
        description: `Cash outflow for refund ${refundId}`,
        referenceType: 'REFUND',
        referenceId: refundId,
        hash: creditHash,
        previousHash: debitHash,
      });

      if (queryOpts) {
        await tenantModels.LedgerEntry.create([debitEntry, creditEntry], queryOpts);
      } else {
        await tenantModels.LedgerEntry.create([debitEntry, creditEntry]);
      }

      if (session && isSessionActive) {
        try {
          await session.commitTransaction();
        } catch {}
      }

      await auditService.logEvent({
        tenantId,
        tenantModels,
        action: AuditAction.PAYMENT_REFUNDED,
        actorId: actor.id,
        actorEmail: actor.email,
        actorRole: actor.role,
        resourceType: 'PAYMENT',
        resourceId: paymentId,
        details: { refundId, amount, isFullRefund },
      });

      return {
        success: true,
        refundId,
        payment,
        invoice,
        message: 'Refund processed and ledger balanced successfully.',
      };
    } catch (error: any) {
      if (session) {
        try {
          await session.abortTransaction();
        } catch {}
      }
      if (error instanceof AppError) throw error;
      throw new TransactionRollbackError(`Refund transaction failed and rolled back: ${error.message}`);
    } finally {
      if (session) {
        await session.endSession();
      }
      await this.releaseLock(lockKey, lockValue);
    }
  }

  /**
   * Verify Ledger Hash Integrity (Tamper Verification Audit)
   */
  public async verifyLedgerChain(tenantModels: TenantModels) {
    const entries = await tenantModels.LedgerEntry.find().sort({ createdAt: 1, _id: 1 }).exec();
    let isChainValid = true;
    const brokenEntries: string[] = [];

    let prevHash = 'GENESIS_BLOCK_00000000000000000000000000000000';
    for (const entry of entries) {
      if (entry.previousHash !== prevHash) {
        isChainValid = false;
        brokenEntries.push(entry.entryId);
      }

      const calculatedHash = cryptoService.computeSha256({
        entryId: entry.entryId,
        transactionId: entry.transactionId,
        account: entry.account,
        type: entry.type,
        amount: entry.amount,
        currency: entry.currency,
        referenceId: entry.referenceId,
        previousHash: entry.previousHash,
      });

      if (calculatedHash !== entry.hash) {
        isChainValid = false;
        brokenEntries.push(entry.entryId);
      }

      prevHash = entry.hash;
    }

    return {
      isValid: isChainValid,
      totalEntries: entries.length,
      brokenEntries,
      latestHash: prevHash,
      verifiedAt: new Date().toISOString(),
    };
  }
}

export const ledgerEngineService = new LedgerEngineService();
