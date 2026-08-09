import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { v4 as uuidv4 } from 'uuid';
import { userRepository } from '../repositories/master/user.repository';
import { tenantRepository } from '../repositories/master/tenant.repository';
import { cryptoService } from './crypto.service';
import { auditService } from './audit.service';
import { tenantConnectionManager } from '../database/tenant.connection';
import { UserRole, TenantStatus, AuditAction, AuditSeverity } from '../types';
import {
  BadRequestError,
  UnauthorizedError,
  NotFoundError,
  ConflictError,
  ForbiddenError,
} from '../errors/AppError';

export interface SignupParams {
  name: string;
  email: string;
  password: string;
  companyName?: string;
  tenantSlug?: string;
  role?: UserRole;
}

export interface LoginParams {
  email: string;
  password: string;
  ipAddress?: string;
  userAgent?: string;
}

export class AuthService {
  /**
   * Registers a new MasterUser and optionally provisions a new isolated Tenant database
   */
  public async signup(params: SignupParams) {
    const existing = await userRepository.findByEmail(params.email);
    if (existing) {
      throw new ConflictError('A user with this email already exists.');
    }

    const salt = await bcrypt.genSalt(12);
    const passwordHash = await bcrypt.hash(params.password, salt);
    const userId = `usr_${uuidv4().replace(/-/g, '').substring(0, 12)}`;

    let assignedTenantId: string | undefined = undefined;
    let assignedTenantSlug: string | undefined = undefined;
    let role = params.role || UserRole.TENANT_ADMIN;

    // If company details provided, provision a dedicated tenant
    if (params.companyName) {
      const slug = (params.tenantSlug || params.companyName.toLowerCase().replace(/[^a-z0-9]/g, '-')).replace(/-+/g, '-');
      const existingTenant = await tenantRepository.findBySlug(slug);
      if (existingTenant) {
        throw new ConflictError(`Tenant slug '${slug}' is already taken. Please choose another.`);
      }

      const tenantId = `ten_${uuidv4().replace(/-/g, '').substring(0, 12)}`;
      const databaseName = `ledgerguard_tenant_${slug}`;

      const newTenant = await tenantRepository.create({
        tenantId,
        name: params.companyName,
        slug,
        databaseName,
        adminEmail: params.email.toLowerCase().trim(),
        status: TenantStatus.ACTIVE,
        plan: 'ENTERPRISE',
        features: {
          customDomain: true,
          auditRetentionDays: 365,
          advancedAnalytics: true,
          dedicatedDb: true,
          maxUsers: 50,
        },
      });

      assignedTenantId = newTenant.tenantId;
      assignedTenantSlug = newTenant.slug;

      // Seed initial tenant setting in the isolated DB
      try {
        const { models } = await tenantConnectionManager.getTenantConnection({
          id: newTenant.tenantId,
          slug: newTenant.slug,
          name: newTenant.name,
          databaseName: newTenant.databaseName,
          status: newTenant.status,
        });

        await models.TenantSetting.create({
          companyName: params.companyName,
          defaultCurrency: 'USD',
          defaultTaxRate: 18,
          taxName: 'GST',
          invoicePrefix: 'INV',
          webhookSecret: `whsec_${crypto.randomBytes(24).toString('hex')}`,
        });
      } catch (err) {
        // Log, tenant will still be accessible
      }

      await auditService.logEvent({
        tenantId: assignedTenantId,
        action: AuditAction.TENANT_CREATED,
        actorId: userId,
        actorEmail: params.email,
        actorRole: role,
        resourceType: 'TENANT',
        resourceId: tenantId,
        details: { companyName: params.companyName, databaseName },
      });
    }

    const user = await userRepository.create({
      userId,
      email: params.email.toLowerCase().trim(),
      passwordHash,
      name: params.name,
      role,
      tenantId: assignedTenantId,
      tenantSlug: assignedTenantSlug,
      isActive: true,
      isEmailVerified: true,
    });

    // Generate RS256 Tokens
    const tokenId = uuidv4();
    const accessToken = cryptoService.generateAccessToken({
      userId: user.userId,
      email: user.email,
      role: user.role,
      tenantId: user.tenantId,
      tenantSlug: user.tenantSlug,
      tokenId,
    });

    const refreshToken = cryptoService.generateRefreshToken({
      userId: user.userId,
      email: user.email,
      role: user.role,
      tenantId: user.tenantId,
      tenantSlug: user.tenantSlug,
      tokenId,
    });

    const refreshTokenHash = cryptoService.computeSha256(refreshToken);
    await userRepository.setRefreshToken(user.userId, refreshTokenHash, refreshTokenHash);

    await auditService.logEvent({
      tenantId: user.tenantId,
      action: AuditAction.USER_SIGNUP,
      actorId: user.userId,
      actorEmail: user.email,
      actorRole: user.role,
      resourceType: 'USER',
      resourceId: user.userId,
    });

    return {
      user: {
        userId: user.userId,
        email: user.email,
        name: user.name,
        role: user.role,
        tenantId: user.tenantId,
        tenantSlug: user.tenantSlug,
      },
      tokens: {
        accessToken,
        refreshToken,
      },
    };
  }

  /**
   * Authenticates user via bcrypt and generates asymmetric RS256 JWT tokens
   */
  public async login(params: LoginParams) {
    const user = await userRepository.findByEmail(params.email);
    if (!user || !user.isActive) {
      throw new UnauthorizedError('Invalid email or password.');
    }

    const isMatch = await user.comparePassword(params.password);
    if (!isMatch) {
      await auditService.logEvent({
        tenantId: user.tenantId,
        action: AuditAction.USER_LOGIN,
        actorId: user.userId,
        actorEmail: params.email,
        actorRole: user.role,
        severity: AuditSeverity.WARNING,
        resourceType: 'USER',
        resourceId: user.userId,
        ipAddress: params.ipAddress,
        userAgent: params.userAgent,
        details: { status: 'FAILED_BAD_PASSWORD' },
      });
      throw new UnauthorizedError('Invalid email or password.');
    }

    // Check tenant status if assigned
    if (user.tenantId && user.role !== UserRole.SUPER_ADMIN) {
      const tenant = await tenantRepository.findByTenantId(user.tenantId);
      if (tenant && tenant.status === TenantStatus.SUSPENDED) {
        throw new ForbiddenError('Your organization account has been suspended. Please contact support.');
      }
    }

    await userRepository.updateLastLogin(user.userId);

    const tokenId = uuidv4();
    const accessToken = cryptoService.generateAccessToken({
      userId: user.userId,
      email: user.email,
      role: user.role,
      tenantId: user.tenantId,
      tenantSlug: user.tenantSlug,
      tokenId,
    });

    const refreshToken = cryptoService.generateRefreshToken({
      userId: user.userId,
      email: user.email,
      role: user.role,
      tenantId: user.tenantId,
      tenantSlug: user.tenantSlug,
      tokenId,
    });

    const refreshTokenHash = cryptoService.computeSha256(refreshToken);
    await userRepository.setRefreshToken(user.userId, refreshTokenHash, refreshTokenHash);

    await auditService.logEvent({
      tenantId: user.tenantId,
      action: AuditAction.USER_LOGIN,
      actorId: user.userId,
      actorEmail: user.email,
      actorRole: user.role,
      resourceType: 'USER',
      resourceId: user.userId,
      ipAddress: params.ipAddress,
      userAgent: params.userAgent,
      details: { status: 'SUCCESS' },
    });

    return {
      user: {
        userId: user.userId,
        email: user.email,
        name: user.name,
        role: user.role,
        tenantId: user.tenantId,
        tenantSlug: user.tenantSlug,
      },
      tokens: {
        accessToken,
        refreshToken,
      },
    };
  }

  /**
   * Refresh Token Rotation with Token Family Reuse Detection
   */
  public async refreshToken(rawRefreshToken: string) {
    let decoded: any;
    try {
      decoded = cryptoService.verifyToken(rawRefreshToken);
    } catch (err: any) {
      throw new UnauthorizedError('Invalid or expired refresh token.');
    }

    const user = await userRepository.findByUserId(decoded.userId);
    if (!user || !user.isActive) {
      throw new UnauthorizedError('User session is invalid or disabled.');
    }

    const currentTokenHash = cryptoService.computeSha256(rawRefreshToken);

    // Reuse detection: If hash is in tokenFamily history but is NOT the active refreshTokenHash,
    // it means an attacker/stolen token is attempting reuse!
    if (user.tokenFamily && user.tokenFamily.includes(currentTokenHash) && user.refreshTokenHash !== currentTokenHash) {
      // Invalidate entire family immediately
      await userRepository.clearTokenFamily(user.userId);
      await auditService.logEvent({
        tenantId: user.tenantId,
        action: AuditAction.TOKEN_REFRESH,
        actorId: user.userId,
        actorEmail: user.email,
        actorRole: user.role,
        severity: AuditSeverity.CRITICAL,
        resourceType: 'SESSION',
        resourceId: user.userId,
        details: { reason: 'REFRESH_TOKEN_REUSE_DETECTED_ALL_SESSIONS_INVALIDATED' },
      });
      throw new UnauthorizedError('Security violation: Refresh token reuse detected. All sessions invalidated.');
    }

    if (user.refreshTokenHash !== currentTokenHash) {
      throw new UnauthorizedError('Refresh token mismatch.');
    }

    // Issue new pair
    const newTokenId = uuidv4();
    const newAccessToken = cryptoService.generateAccessToken({
      userId: user.userId,
      email: user.email,
      role: user.role,
      tenantId: user.tenantId,
      tenantSlug: user.tenantSlug,
      tokenId: newTokenId,
    });

    const newRefreshToken = cryptoService.generateRefreshToken({
      userId: user.userId,
      email: user.email,
      role: user.role,
      tenantId: user.tenantId,
      tenantSlug: user.tenantSlug,
      tokenId: newTokenId,
    });

    const newRefreshTokenHash = cryptoService.computeSha256(newRefreshToken);
    await userRepository.setRefreshToken(user.userId, newRefreshTokenHash, newRefreshTokenHash);

    return {
      tokens: {
        accessToken: newAccessToken,
        refreshToken: newRefreshToken,
      },
    };
  }

  /**
   * Switches the active tenant for a user with access (e.g. Super Admin or multi-organization user)
   */
  public async switchTenant(userId: string, targetTenantSlug: string) {
    const user = await userRepository.findByUserId(userId);
    if (!user) {
      throw new NotFoundError('User not found.');
    }

    const targetTenant = await tenantRepository.findBySlug(targetTenantSlug);
    if (!targetTenant) {
      throw new NotFoundError(`Tenant with slug '${targetTenantSlug}' not found.`);
    }

    if (targetTenant.status === TenantStatus.SUSPENDED) {
      throw new ForbiddenError(`Cannot switch to suspended tenant '${targetTenant.name}'.`);
    }

    // Ensure user has permission (Super Admin or assigned tenant)
    if (user.role !== UserRole.SUPER_ADMIN && user.tenantId !== targetTenant.tenantId) {
      throw new ForbiddenError('You do not have authorization to switch to this tenant organization.');
    }

    const tokenId = uuidv4();
    const accessToken = cryptoService.generateAccessToken({
      userId: user.userId,
      email: user.email,
      role: user.role,
      tenantId: targetTenant.tenantId,
      tenantSlug: targetTenant.slug,
      tokenId,
    });

    const refreshToken = cryptoService.generateRefreshToken({
      userId: user.userId,
      email: user.email,
      role: user.role,
      tenantId: targetTenant.tenantId,
      tenantSlug: targetTenant.slug,
      tokenId,
    });

    const refreshTokenHash = cryptoService.computeSha256(refreshToken);
    await userRepository.setRefreshToken(user.userId, refreshTokenHash, refreshTokenHash);

    await auditService.logEvent({
      tenantId: targetTenant.tenantId,
      action: AuditAction.TENANT_SWITCHED,
      actorId: user.userId,
      actorEmail: user.email,
      actorRole: user.role,
      resourceType: 'TENANT',
      resourceId: targetTenant.tenantId,
      details: { targetSlug: targetTenant.slug, targetDatabase: targetTenant.databaseName },
    });

    return {
      user: {
        userId: user.userId,
        email: user.email,
        name: user.name,
        role: user.role,
        tenantId: targetTenant.tenantId,
        tenantSlug: targetTenant.slug,
      },
      tenant: {
        id: targetTenant.tenantId,
        name: targetTenant.name,
        slug: targetTenant.slug,
        databaseName: targetTenant.databaseName,
        status: targetTenant.status,
      },
      tokens: {
        accessToken,
        refreshToken,
      },
    };
  }

  /**
   * Request password reset token
   */
  public async forgotPassword(email: string) {
    const user = await userRepository.findByEmail(email);
    if (!user) {
      return { message: 'If an account with that email exists, password reset instructions have been generated.' };
    }

    const resetToken = crypto.randomBytes(32).toString('hex');
    const resetTokenHash = cryptoService.computeSha256(resetToken);
    const expires = new Date(Date.now() + 3600000); // 1 hour

    await userRepository.updateById(user.id, {
      passwordResetToken: resetTokenHash,
      passwordResetExpires: expires,
    });

    await auditService.logEvent({
      tenantId: user.tenantId,
      action: AuditAction.PASSWORD_RESET_REQUEST,
      actorId: user.userId,
      actorEmail: user.email,
      actorRole: user.role,
      resourceType: 'USER',
      resourceId: user.userId,
    });

    return {
      message: 'Password reset token generated successfully.',
      simulatedResetToken: resetToken,
    };
  }

  /**
   * Execute password reset with verification token
   */
  public async resetPassword(token: string, newPassword: string) {
    const tokenHash = cryptoService.computeSha256(token);
    const user = await userRepository.findOne({
      passwordResetToken: tokenHash,
      passwordResetExpires: { $gt: new Date() },
    });

    if (!user) {
      throw new BadRequestError('Password reset token is invalid or has expired.');
    }

    const salt = await bcrypt.genSalt(12);
    const passwordHash = await bcrypt.hash(newPassword, salt);

    await userRepository.updateById(user.id, {
      passwordHash,
      passwordResetToken: undefined,
      passwordResetExpires: undefined,
      tokenFamily: [],
      refreshTokenHash: undefined,
    });

    await auditService.logEvent({
      tenantId: user.tenantId,
      action: AuditAction.PASSWORD_RESET_SUCCESS,
      actorId: user.userId,
      actorEmail: user.email,
      actorRole: user.role,
      severity: AuditSeverity.SECURITY,
      resourceType: 'USER',
      resourceId: user.userId,
    });

    return { message: 'Password has been reset successfully. Please log in with your new password.' };
  }
}

export const authService = new AuthService();
