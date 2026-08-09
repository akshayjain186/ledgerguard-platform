import { BaseRepository } from '../base.repository';
import { ITenant, TenantModel } from '../../models/master/Tenant.model';
import { TenantStatus } from '../../types';

export class TenantRepository extends BaseRepository<ITenant> {
  constructor() {
    super(TenantModel);
  }

  async findBySlug(slug: string): Promise<ITenant | null> {
    return this.findOne({ slug: slug.toLowerCase().trim() });
  }

  async findByTenantId(tenantId: string): Promise<ITenant | null> {
    return this.findOne({ tenantId });
  }

  async findActiveBySlug(slug: string): Promise<ITenant | null> {
    return this.findOne({ slug: slug.toLowerCase().trim(), status: TenantStatus.ACTIVE });
  }

  async updateStatus(tenantId: string, status: TenantStatus): Promise<ITenant | null> {
    return this.model.findOneAndUpdate({ tenantId }, { status }, { new: true }).exec();
  }
}

export const tenantRepository = new TenantRepository();
