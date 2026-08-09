import { Response, NextFunction } from 'express';
import { CustomRequest } from '../types';
import { tenantService } from '../services/tenant.service';
import { tenantConnectionManager } from '../database/tenant.connection';

export class TenantController {
  public async createTenant(req: CustomRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const tenant = await tenantService.createTenant(req.body, {
        id: req.user?.userId || 'SYSTEM',
        email: req.user?.email || req.body.adminEmail,
        role: req.user?.role || 'SUPER_ADMIN',
      });

      res.status(201).json({
        success: true,
        message: `Tenant '${tenant.name}' provisioned with dedicated database '${tenant.databaseName}'.`,
        data: tenant,
      });
    } catch (err) {
      next(err);
    }
  }

  public async listTenants(req: CustomRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const page = Number(req.query.page) || 1;
      const limit = Number(req.query.limit) || 20;
      const result = await tenantService.listTenants(page, limit);
      res.status(200).json({
        success: true,
        ...result,
      });
    } catch (err) {
      next(err);
    }
  }

  public async getTenant(req: CustomRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const idOrSlug = (req.params.idOrSlug as string) || '';
      const result = await tenantService.getTenant(idOrSlug);
      res.status(200).json({
        success: true,
        data: result,
      });
    } catch (err) {
      next(err);
    }
  }

  public async suspendTenant(req: CustomRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const tenantId = (req.params.id as string) || '';
      const result = await tenantService.suspendTenant(tenantId, {
        id: req.user!.userId,
        email: req.user!.email,
        role: req.user!.role,
      });
      res.status(200).json({
        success: true,
        message: 'Tenant has been suspended and database connection pool closed.',
        data: result,
      });
    } catch (err) {
      next(err);
    }
  }

  public async activateTenant(req: CustomRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const tenantId = (req.params.id as string) || '';
      const result = await tenantService.activateTenant(tenantId, {
        id: req.user!.userId,
        email: req.user!.email,
        role: req.user!.role,
      });
      res.status(200).json({
        success: true,
        message: 'Tenant has been activated.',
        data: result,
      });
    } catch (err) {
      next(err);
    }
  }

  public async deleteTenant(req: CustomRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const tenantId = (req.params.id as string) || '';
      const result = await tenantService.deleteTenant(tenantId, {
        id: req.user!.userId,
        email: req.user!.email,
        role: req.user!.role,
      });
      res.status(200).json({
        success: true,
        ...result,
      });
    } catch (err) {
      next(err);
    }
  }

  public async getPoolDiagnostics(req: CustomRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const diagnostics = await tenantConnectionManager.getPoolDiagnostics();
      res.status(200).json({
        success: true,
        data: diagnostics,
      });
    } catch (err) {
      next(err);
    }
  }

  public async runIsolationAudit(req: CustomRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await tenantService.runIsolationAudit(req.body.tenantSlugA, req.body.tenantSlugB);
      res.status(200).json({
        success: true,
        data: result,
      });
    } catch (err) {
      next(err);
    }
  }
}

export const tenantController = new TenantController();
