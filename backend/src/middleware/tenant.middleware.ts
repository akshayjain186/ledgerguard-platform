import { Response, NextFunction } from 'express';
import { CustomRequest, TenantStatus, UserRole } from '../types';
import { tenantRepository } from '../repositories/master/tenant.repository';
import { tenantConnectionManager } from '../database/tenant.connection';
import { NotFoundError, ForbiddenError, BadRequestError } from '../errors/AppError';
import { APP_CONSTANTS } from '../constants';

export async function resolveTenant(req: CustomRequest, res: Response, next: NextFunction) {
  try {
    // Determine tenant from header, user token, or query
    let tenantIdentifier =
      (req.headers[APP_CONSTANTS.TENANT_HEADER] as string) ||
      req.user?.tenantSlug ||
      req.user?.tenantId ||
      (req.query.tenant as string);

    if (!tenantIdentifier) {
      return next(
        new BadRequestError(
          `Tenant context is required. Please provide '${APP_CONSTANTS.TENANT_HEADER}' header or authenticate with a tenant session.`
        )
      );
    }

    tenantIdentifier = tenantIdentifier.toLowerCase().trim();

    // Lookup tenant in Master database
    let tenant = await tenantRepository.findBySlug(tenantIdentifier);
    if (!tenant) {
      tenant = await tenantRepository.findByTenantId(tenantIdentifier);
    }

    if (!tenant) {
      return next(new NotFoundError(`Tenant organization '${tenantIdentifier}' was not found.`));
    }

    if (tenant.status === TenantStatus.SUSPENDED) {
      return next(new ForbiddenError(`Tenant organization '${tenant.name}' is currently suspended.`));
    }

    if (tenant.status === TenantStatus.DELETED) {
      return next(new NotFoundError(`Tenant organization '${tenant.name}' has been deleted.`));
    }

    // Security check: If authenticated user is not SUPER_ADMIN, enforce they belong to this tenant
    if (req.user && req.user.role !== UserRole.SUPER_ADMIN) {
      if (req.user.tenantId !== tenant.tenantId && req.user.tenantSlug !== tenant.slug) {
        return next(new ForbiddenError('You do not have access permissions for this tenant database.'));
      }
    }

    // Provision/retrieve isolated database connection and tenant models
    const { connection, models } = await tenantConnectionManager.getTenantConnection({
      id: tenant.tenantId,
      slug: tenant.slug,
      name: tenant.name,
      databaseName: tenant.databaseName,
      customUri: tenant.customUri,
      status: tenant.status,
    });

    req.tenant = {
      id: tenant.tenantId,
      slug: tenant.slug,
      name: tenant.name,
      databaseName: tenant.databaseName,
      customUri: tenant.customUri,
      status: tenant.status,
    };
    req.tenantDb = connection;
    req.tenantModels = models;

    next();
  } catch (error) {
    next(error);
  }
}
