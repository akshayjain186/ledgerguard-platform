import mongoose, { Schema, Document, Model } from 'mongoose';
import bcrypt from 'bcryptjs';
import { UserRole } from '../../types';

export interface IMasterUser extends Document {
  userId: string;
  email: string;
  passwordHash: string;
  name: string;
  role: UserRole;
  tenantId?: string;
  tenantSlug?: string;
  isActive: boolean;
  isEmailVerified: boolean;
  lastLoginAt?: Date;
  refreshTokenHash?: string;
  tokenFamily?: string[];
  passwordResetToken?: string;
  passwordResetExpires?: Date;
  emailVerificationToken?: string;
  comparePassword(candidatePassword: string): Promise<boolean>;
  createdAt: Date;
  updatedAt: Date;
}

const MasterUserSchema = new Schema<IMasterUser>(
  {
    userId: { type: String, required: true, unique: true, index: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    passwordHash: { type: String, required: true },
    name: { type: String, required: true, trim: true },
    role: {
      type: String,
      enum: Object.values(UserRole),
      default: UserRole.TENANT_ADMIN,
      index: true,
    },
    tenantId: { type: String, index: true },
    tenantSlug: { type: String, index: true },
    isActive: { type: Boolean, default: true },
    isEmailVerified: { type: Boolean, default: true },
    lastLoginAt: { type: Date },
    refreshTokenHash: { type: String },
    tokenFamily: { type: [String], default: [] },
    passwordResetToken: { type: String },
    passwordResetExpires: { type: Date },
    emailVerificationToken: { type: String },
  },
  { timestamps: true }
);

MasterUserSchema.methods.comparePassword = async function (candidatePassword: string): Promise<boolean> {
  return bcrypt.compare(candidatePassword, this.passwordHash);
};

export const MasterUserModel: Model<IMasterUser> =
  (mongoose.models.MasterUser as Model<IMasterUser>) ||
  mongoose.model<IMasterUser>('MasterUser', MasterUserSchema);
