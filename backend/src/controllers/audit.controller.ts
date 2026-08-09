import { Response, NextFunction } from 'express';
import { CustomRequest, UserRole } from '../types';
import { auditService } from '../services/audit.service';

export class AuditController {
  public async getAuditLogs(req: CustomRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      if (req.user?.role === UserRole.SUPER_ADMIN && req.query.scope === 'global') {
        const result = await auditService.getGlobalAuditLogs({
          tenantId: req.query.tenantId as string,
          action: req.query.action as string,
          severity: req.query.severity as string,
          page: Number(req.query.page) || 1,
          limit: Number(req.query.limit) || 25,
        });
        res.status(200).json({ success: true, ...result });
        return;
      }

      if (!req.tenantModels) {
        res.status(400).json({ success: false, message: 'Tenant context required.' });
        return;
      }

      const result = await auditService.getTenantAuditLogs(req.tenantModels, {
        action: req.query.action as string,
        severity: req.query.severity as string,
        page: Number(req.query.page) || 1,
        limit: Number(req.query.limit) || 25,
      });

      res.status(200).json({
        success: true,
        ...result,
      });
    } catch (err) {
      next(err);
    }
  }
}

export const auditController = new AuditController();
