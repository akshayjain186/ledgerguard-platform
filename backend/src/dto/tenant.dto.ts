import { z } from 'zod';

export const CreateTenantDto = z.object({
  name: z.string().min(2, 'Organization name must be at least 2 characters'),
  slug: z.string().min(2).regex(/^[a-z0-9-]+$/, 'Slug must contain only lowercase letters, numbers, and hyphens').optional(),
  adminEmail: z.string().email('Valid admin email is required'),
  plan: z.enum(['STARTER', 'PROFESSIONAL', 'ENTERPRISE']).optional(),
  customUri: z.string().url().optional(),
});

export const IsolationAuditDto = z.object({
  tenantSlugA: z.string().min(1),
  tenantSlugB: z.string().min(1),
});
