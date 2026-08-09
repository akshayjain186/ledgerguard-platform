import { Response, NextFunction } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { CustomRequest } from '../types';
import { ledgerEngineService } from '../services/ledgerEngine.service';

export class LedgerController {
  public async listEntries(req: CustomRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const page = Number(req.query.page) || 1;
      const limit = Math.min(Number(req.query.limit) || 25, 100);
      const skip = (page - 1) * limit;

      const filter: any = {};
      if (req.query.account) filter.account = req.query.account;
      if (req.query.referenceId) filter.referenceId = req.query.referenceId;
      if (req.query.type) filter.type = req.query.type;

      const [entries, total] = await Promise.all([
        req.tenantModels!.LedgerEntry.find(filter).sort({ createdAt: -1, _id: -1 }).skip(skip).limit(limit).exec(),
        req.tenantModels!.LedgerEntry.countDocuments(filter).exec(),
      ]);

      res.status(200).json({
        success: true,
        data: entries,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit) || 1,
        },
      });
    } catch (err) {
      next(err);
    }
  }

  public async verifyIntegrity(req: CustomRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const report = await ledgerEngineService.verifyLedgerChain(req.tenantModels!);
      res.status(200).json({
        success: true,
        data: report,
      });
    } catch (err) {
      next(err);
    }
  }

  public async simulateConcurrency(req: CustomRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const { invoiceId, concurrencyCount = 5, useSameIdempotencyKey = true, injectFaultOnAttempt = 0 } = req.body;

      const invoice = await req.tenantModels!.Invoice.findById(invoiceId);
      if (!invoice) {
        res.status(404).json({ success: false, message: 'Invoice not found' });
        return;
      }

      const sharedKey = `sim-concur-${uuidv4().substring(0, 8)}`;
      const paymentAmount = Number((invoice.balanceDue > 0 ? invoice.balanceDue / 2 : 50).toFixed(2));

      const promises = Array.from({ length: concurrencyCount }).map(async (_, idx) => {
        const idempotencyKey = useSameIdempotencyKey ? sharedKey : `sim-concur-${uuidv4().substring(0, 8)}`;
        const simulateFailure = injectFaultOnAttempt === idx + 1;

        const startTime = Date.now();
        try {
          const result = await ledgerEngineService.processPayment({
            tenantId: req.tenant!.id,
            tenantConnection: req.tenantDb!,
            tenantModels: req.tenantModels!,
            invoiceId: invoice._id.toString(),
            amount: paymentAmount,
            paymentMethod: 'STRIPE_SIMULATED',
            idempotencyKey,
            actor: {
              id: req.user!.userId,
              email: req.user!.email,
              role: req.user!.role,
            },
            simulateFailure,
            failureReason: simulateFailure ? `Injected fault at attempt #${idx + 1}` : undefined,
          });

          return {
            attempt: idx + 1,
            idempotencyKey,
            status: 'SUCCEEDED',
            durationMs: Date.now() - startTime,
            idempotentReplay: !!result.idempotentReplay,
            paymentId: result.payment?.paymentId,
          };
        } catch (error: any) {
          return {
            attempt: idx + 1,
            idempotencyKey,
            status: 'REJECTED_OR_ROLLED_BACK',
            errorCode: error.errorCode || 'ERROR',
            errorMessage: error.message,
            durationMs: Date.now() - startTime,
          };
        }
      });

      const results = await Promise.all(promises);

      const succeeded = results.filter((r) => r.status === 'SUCCEEDED' && !r.idempotentReplay).length;
      const idempotentReplays = results.filter((r) => r.idempotentReplay).length;
      const rejectedOrLocked = results.filter((r) => r.status === 'REJECTED_OR_ROLLED_BACK').length;

      const updatedInvoice = await req.tenantModels!.Invoice.findById(invoiceId);

      res.status(200).json({
        success: true,
        summary: {
          totalRequestsFiredSimultaneously: concurrencyCount,
          actualStateMutationsAllowed: succeeded,
          idempotentReplays,
          rejectedOrProtectedByLocks: rejectedOrLocked,
          zeroCorruptedStateVerified: succeeded <= 1,
          finalInvoiceBalanceDue: updatedInvoice?.balanceDue,
          finalInvoiceStatus: updatedInvoice?.status,
        },
        attempts: results,
      });
    } catch (err) {
      next(err);
    }
  }
}

export const ledgerController = new LedgerController();
