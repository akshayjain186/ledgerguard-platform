import mongoose, { Schema, Document, Model } from 'mongoose';
import { AuditAction, AuditSeverity } from '../../types';

export interface IGlobalAuditLog extends Document {
  tenantId?: string;
  action: AuditAction;
  actorId: string;
  actorEmail: string;
  actorRole: string;
  ipAddress: string;
  userAgent: string;
  severity: AuditSeverity;
  resourceType: string;
  resourceId: string;
  details: Record<string, any>;
  timestamp: Date;
}

const GlobalAuditLogSchema = new Schema<IGlobalAuditLog>(
  {
    tenantId: { type: String, index: true },
    action: {
      type: String,
      enum: Object.values(AuditAction),
      required: true,
      index: true,
    },
    actorId: { type: String, required: true, index: true },
    actorEmail: { type: String, required: true },
    actorRole: { type: String, required: true },
    ipAddress: { type: String, default: '127.0.0.1' },
    userAgent: { type: String, default: 'System' },
    severity: {
      type: String,
      enum: Object.values(AuditSeverity),
      default: AuditSeverity.INFO,
      index: true,
    },
    resourceType: { type: String, required: true },
    resourceId: { type: String, required: true },
    details: { type: Schema.Types.Mixed, default: {} },
    timestamp: { type: Date, default: Date.now, index: true },
  },
  { timestamps: true }
);

GlobalAuditLogSchema.index({ timestamp: -1 });

export const GlobalAuditLogModel: Model<IGlobalAuditLog> =
  (mongoose.models.GlobalAuditLog as Model<IGlobalAuditLog>) ||
  mongoose.model<IGlobalAuditLog>('GlobalAuditLog', GlobalAuditLogSchema);
