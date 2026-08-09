import { GlobalAuditLogModel } from '../models/master/GlobalAuditLog.model';
import { AuditAction, AuditSeverity, TenantModels } from '../types';
import { logger } from '../config/logger';

export interface LogAuditParams {
  tenantId?: string;
  tenantModels?: TenantModels;
  action: AuditAction;
  actorId: string;
  actorEmail: string;
  actorRole: string;
  ipAddress?: string;
  userAgent?: string;
  severity?: AuditSeverity;
  resourceType: string;
  resourceId: string;
  details?: Record<string, any>;
}

export class AuditService {
  /**
   * Logs a tamper-evident audit entry into the Master database and the Tenant database if available
   */
  public async logEvent(params: LogAuditParams): Promise<void> {
    try {
      const payload = {
        tenantId: params.tenantId,
        action: params.action,
        actorId: params.actorId,
        actorEmail: params.actorEmail,
        actorRole: params.actorRole,
        ipAddress: params.ipAddress || '127.0.0.1',
        userAgent: params.userAgent || 'LedgerGuard-Core',
        severity: params.severity || AuditSeverity.INFO,
        resourceType: params.resourceType,
        resourceId: params.resourceId,
        details: params.details || {},
        timestamp: new Date(),
      };

      // 1. Always record into Master Global Audit Log
      await GlobalAuditLogModel.create(payload);

      // 2. If tenant models are available, record into isolated Tenant DB as well
      if (params.tenantModels && params.tenantModels.AuditLog) {
        await params.tenantModels.AuditLog.create(payload);
      }

      logger.info(`📝 [Audit] ${params.action} by ${params.actorEmail} on ${params.resourceType}:${params.resourceId} (Severity: ${payload.severity})`);
    } catch (err) {
      logger.error('Failed to record audit log event:', err);
    }
  }

  /**
   * Fetch global audit logs with pagination and filters
   */
  public async getGlobalAuditLogs(query: {
    tenantId?: string;
    action?: string;
    severity?: string;
    page?: number;
    limit?: number;
  }) {
    const page = Number(query.page) || 1;
    const limit = Math.min(Number(query.limit) || 20, 100);
    const skip = (page - 1) * limit;

    const filter: any = {};
    if (query.tenantId) filter.tenantId = query.tenantId;
    if (query.action) filter.action = query.action;
    if (query.severity) filter.severity = query.severity;

    const [logs, total] = await Promise.all([
      GlobalAuditLogModel.find(filter).sort({ timestamp: -1 }).skip(skip).limit(limit).exec(),
      GlobalAuditLogModel.countDocuments(filter).exec(),
    ]);

    return {
      data: logs,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1,
      },
    };
  }

  /**
   * Fetch tenant-specific audit logs
   */
  public async getTenantAuditLogs(
    tenantModels: TenantModels,
    query: {
      action?: string;
      severity?: string;
      page?: number;
      limit?: number;
    }
  ) {
    const page = Number(query.page) || 1;
    const limit = Math.min(Number(query.limit) || 20, 100);
    const skip = (page - 1) * limit;

    const filter: any = {};
    if (query.action) filter.action = query.action;
    if (query.severity) filter.severity = query.severity;

    const [logs, total] = await Promise.all([
      tenantModels.AuditLog.find(filter).sort({ timestamp: -1 }).skip(skip).limit(limit).exec(),
      tenantModels.AuditLog.countDocuments(filter).exec(),
    ]);

    return {
      data: logs,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1,
      },
    };
  }
}

export const auditService = new AuditService();
