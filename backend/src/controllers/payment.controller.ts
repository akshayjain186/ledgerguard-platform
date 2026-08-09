import { Response, NextFunction } from 'express';
import { CustomRequest } from '../types';
import { ledgerEngineService } from '../services/ledgerEngine.service';
import { paymentService } from '../services/payment.service';
import { APP_CONSTANTS } from '../constants';

export class PaymentController {
  public async processPayment(req: CustomRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const idempotencyKey =
        (req.headers[APP_CONSTANTS.IDEMPOTENCY_HEADER] as string) ||
        req.body.idempotencyKey;

      const result = await ledgerEngineService.processPayment({
        tenantId: req.tenant!.id,
        tenantConnection: req.tenantDb!,
        tenantModels: req.tenantModels!,
        invoiceId: req.body.invoiceId,
        amount: req.body.amount,
        paymentMethod: req.body.paymentMethod,
        idempotencyKey,
        actor: {
          id: req.user!.userId,
          email: req.user!.email,
          role: req.user!.role,
        },
        simulateFailure: req.body.simulateFailure,
        failureReason: req.body.failureReason,
      });

      if (result.success && !result.idempotentReplay) {
        paymentService.dispatchWebhook(req.tenantModels!, 'payment.succeeded', result.payment).catch(() => {});
      }

      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  }

  public async processRefund(req: CustomRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await ledgerEngineService.processRefund({
        tenantId: req.tenant!.id,
        tenantConnection: req.tenantDb!,
        tenantModels: req.tenantModels!,
        paymentId: req.body.paymentId,
        amount: req.body.amount,
        reason: req.body.reason,
        actor: {
          id: req.user!.userId,
          email: req.user!.email,
          role: req.user!.role,
        },
        simulateFailure: req.body.simulateFailure,
      });

      if (result.success) {
        paymentService.dispatchWebhook(req.tenantModels!, 'payment.refunded', result.payment).catch(() => {});
      }

      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  }

  public async listPayments(req: CustomRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await paymentService.listPayments(req.tenantModels!, {
        page: Number(req.query.page) || 1,
        limit: Number(req.query.limit) || 20,
        status: req.query.status as string,
        invoiceId: req.query.invoiceId as string,
      });

      res.status(200).json({
        success: true,
        ...result,
      });
    } catch (err) {
      next(err);
    }
  }

  public async listWebhooks(req: CustomRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await paymentService.listWebhookLogs(
        req.tenantModels!,
        Number(req.query.page) || 1,
        Number(req.query.limit) || 20
      );

      res.status(200).json({
        success: true,
        ...result,
      });
    } catch (err) {
      next(err);
    }
  }
}

export const paymentController = new PaymentController();
