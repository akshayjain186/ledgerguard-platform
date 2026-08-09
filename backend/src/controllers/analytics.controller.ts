import { Response, NextFunction } from 'express';
import { CustomRequest } from '../types';
import { analyticsService } from '../services/analytics.service';

export class AnalyticsController {
  public async getDashboardMetrics(req: CustomRequest, res: Response, next: NextFunction) {
    try {
      const data = await analyticsService.getDashboardMetrics(req.tenantModels!);
      res.status(200).json({
        success: true,
        data,
      });
    } catch (err) {
      next(err);
    }
  }

  public async getAgingReport(req: CustomRequest, res: Response, next: NextFunction) {
    try {
      const data = await analyticsService.getAgingReport(req.tenantModels!);
      res.status(200).json({
        success: true,
        data,
      });
    } catch (err) {
      next(err);
    }
  }
}

export const analyticsController = new AnalyticsController();
