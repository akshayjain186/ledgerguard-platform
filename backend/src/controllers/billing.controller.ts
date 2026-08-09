import { Response, NextFunction } from 'express';
import { CustomRequest } from '../types';
import { billingService } from '../services/billing.service';

export class BillingController {
  public async createInvoice(req: CustomRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const invoice = await billingService.createInvoice(
        req.tenant!.id,
        req.tenantDb!,
        req.tenantModels!,
        req.body,
        {
          id: req.user!.userId,
          email: req.user!.email,
          role: req.user!.role,
        }
      );

      res.status(201).json({
        success: true,
        message: `Invoice ${invoice.invoiceNumber} created successfully.`,
        data: invoice,
      });
    } catch (err) {
      next(err);
    }
  }

  public async listInvoices(req: CustomRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await billingService.listInvoices(req.tenantModels!, {
        page: Number(req.query.page) || 1,
        limit: Number(req.query.limit) || 20,
        status: req.query.status as string,
        customerId: req.query.customerId as string,
        search: req.query.search as string,
      });

      res.status(200).json({
        success: true,
        ...result,
      });
    } catch (err) {
      next(err);
    }
  }

  public async getInvoice(req: CustomRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const invoiceId = (req.params.id as string) || '';
      const result = await billingService.getInvoiceDetails(req.tenantModels!, invoiceId);
      res.status(200).json({
        success: true,
        data: result,
      });
    } catch (err) {
      next(err);
    }
  }

  public async cancelInvoice(req: CustomRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const invoiceId = (req.params.id as string) || '';
      const result = await billingService.cancelInvoice(
        req.tenant!.id,
        req.tenantModels!,
        invoiceId,
        {
          id: req.user!.userId,
          email: req.user!.email,
          role: req.user!.role,
        }
      );

      res.status(200).json({
        success: true,
        message: 'Invoice has been cancelled.',
        data: result,
      });
    } catch (err) {
      next(err);
    }
  }
}

export const billingController = new BillingController();
