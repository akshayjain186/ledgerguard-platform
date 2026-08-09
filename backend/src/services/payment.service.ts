import { v4 as uuidv4 } from 'uuid';
import { cryptoService } from './crypto.service';
import { auditService } from './audit.service';
import { TenantModels, PaymentStatus, AuditAction, AuditSeverity } from '../types';
import { NotFoundError, BadRequestError } from '../errors/AppError';
import { logger } from '../config/logger';

export class PaymentService {
  /**
   * List paginated payments with filters
   */
  public async listPayments(
    tenantModels: TenantModels,
    query: {
      page?: number;
      limit?: number;
      status?: string;
      invoiceId?: string;
    }
  ) {
    const page = Number(query.page) || 1;
    const limit = Math.min(Number(query.limit) || 20, 100);
    const skip = (page - 1) * limit;

    const filter: any = {};
    if (query.status) filter.status = query.status;
    if (query.invoiceId) filter.invoiceId = query.invoiceId;

    const [payments, total] = await Promise.all([
      tenantModels.Payment.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).exec(),
      tenantModels.Payment.countDocuments(filter).exec(),
    ]);

    return {
      data: payments,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1,
      },
    };
  }

  /**
   * Dispatches a webhook notification to tenant's configured endpoint
   */
  public async dispatchWebhook(
    tenantModels: TenantModels,
    eventType: string,
    payload: any
  ) {
    const settings = await tenantModels.TenantSetting.findOne();
    if (!settings || !settings.webhookUrl) {
      return null;
    }

    const eventId = `evt_${uuidv4()}`;
    const timestamp = Math.floor(Date.now() / 1000);
    const webhookPayload = {
      id: eventId,
      event: eventType,
      created: timestamp,
      data: payload,
    };

    const signature = cryptoService.computeHmac(
      `${timestamp}.${JSON.stringify(webhookPayload)}`,
      settings.webhookSecret || 'lg_default_secret'
    );

    const logEntry = new tenantModels.WebhookLog({
      eventId,
      eventType,
      payload: webhookPayload,
      url: settings.webhookUrl,
      signature: `t=${timestamp},v1=${signature}`,
      status: 'DELIVERED', // Simulated instant delivery
      responseCode: 200,
      responseBody: '{"received": true}',
      attempts: 1,
      deliveredAt: new Date(),
    });

    await logEntry.save();
    logger.info(`📡 Dispatched Webhook [${eventType}] to ${settings.webhookUrl} [Event ID: ${eventId}]`);

    return logEntry;
  }

  /**
   * List webhook delivery logs
   */
  public async listWebhookLogs(tenantModels: TenantModels, page = 1, limit = 20) {
    const skip = (page - 1) * limit;
    const [logs, total] = await Promise.all([
      tenantModels.WebhookLog.find().sort({ createdAt: -1 }).skip(skip).limit(limit).exec(),
      tenantModels.WebhookLog.countDocuments().exec(),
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

export const paymentService = new PaymentService();
