import { Response, NextFunction } from 'express';
import { CustomRequest } from '../types';
import { customerService } from '../services/customer.service';

export class CustomerController {
  public async createCustomer(req: CustomRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const customer = await customerService.createCustomer(req.tenantModels!, req.body);
      res.status(201).json({
        success: true,
        message: 'Customer profile created successfully.',
        data: customer,
      });
    } catch (err) {
      next(err);
    }
  }

  public async listCustomers(req: CustomRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await customerService.listCustomers(req.tenantModels!, {
        page: Number(req.query.page) || 1,
        limit: Number(req.query.limit) || 20,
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

  public async getCustomer(req: CustomRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const customerId = (req.params.id as string) || '';
      const result = await customerService.getCustomer(req.tenantModels!, customerId);
      res.status(200).json({
        success: true,
        data: result,
      });
    } catch (err) {
      next(err);
    }
  }

  public async getSettings(req: CustomRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const settings = await customerService.getSettings(req.tenantModels!);
      res.status(200).json({
        success: true,
        data: settings,
      });
    } catch (err) {
      next(err);
    }
  }

  public async updateSettings(req: CustomRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const updated = await customerService.updateSettings(req.tenantModels!, req.body);
      res.status(200).json({
        success: true,
        message: 'Tenant settings updated.',
        data: updated,
      });
    } catch (err) {
      next(err);
    }
  }
}

export const customerController = new CustomerController();
