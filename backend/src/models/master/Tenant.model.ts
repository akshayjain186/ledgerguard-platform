import mongoose, { Schema, Document, Model } from 'mongoose';
import { TenantStatus } from '../../types';

export interface ITenant extends Document {
  tenantId: string;
  name: string;
  slug: string;
  databaseName: string;
  customUri?: string;
  status: TenantStatus;
  adminEmail: string;
  plan: 'STARTER' | 'PROFESSIONAL' | 'ENTERPRISE';
  monthlyQuota: number;
  currentMonthUsage: number;
  features: {
    customDomain: boolean;
    auditRetentionDays: number;
    advancedAnalytics: boolean;
    dedicatedDb: boolean;
    maxUsers: number;
  };
  metadata: Record<string, any>;
  createdAt: Date;
  updatedAt: Date;
}

const TenantSchema = new Schema<ITenant>(
  {
    tenantId: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    databaseName: { type: String, required: true, unique: true },
    customUri: { type: String },
    status: {
      type: String,
      enum: Object.values(TenantStatus),
      default: TenantStatus.ACTIVE,
      index: true,
    },
    adminEmail: { type: String, required: true, lowercase: true, trim: true },
    plan: {
      type: String,
      enum: ['STARTER', 'PROFESSIONAL', 'ENTERPRISE'],
      default: 'ENTERPRISE',
    },
    monthlyQuota: { type: Number, default: 100000 },
    currentMonthUsage: { type: Number, default: 0 },
    features: {
      customDomain: { type: Boolean, default: true },
      auditRetentionDays: { type: Number, default: 365 },
      advancedAnalytics: { type: Boolean, default: true },
      dedicatedDb: { type: Boolean, default: true },
      maxUsers: { type: Number, default: 50 },
    },
    metadata: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

export const TenantModel: Model<ITenant> =
  (mongoose.models.Tenant as Model<ITenant>) || mongoose.model<ITenant>('Tenant', TenantSchema);
