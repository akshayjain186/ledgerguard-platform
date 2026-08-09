import { BaseRepository } from '../base.repository';
import { IMasterUser, MasterUserModel } from '../../models/master/MasterUser.model';

export class UserRepository extends BaseRepository<IMasterUser> {
  constructor() {
    super(MasterUserModel);
  }

  async findByEmail(email: string): Promise<IMasterUser | null> {
    return this.findOne({ email: email.toLowerCase().trim() });
  }

  async findByUserId(userId: string): Promise<IMasterUser | null> {
    return this.findOne({ userId });
  }

  async findByTenantId(tenantId: string): Promise<IMasterUser[]> {
    return this.find({ tenantId });
  }

  async updateLastLogin(userId: string): Promise<void> {
    await this.model.updateOne({ userId }, { lastLoginAt: new Date() }).exec();
  }

  async setRefreshToken(userId: string, tokenHash: string, newFamilyMember: string): Promise<void> {
    await this.model.updateOne(
      { userId },
      {
        refreshTokenHash: tokenHash,
        $push: { tokenFamily: { $each: [newFamilyMember], $slice: -20 } },
      }
    ).exec();
  }

  async clearTokenFamily(userId: string): Promise<void> {
    await this.model.updateOne({ userId }, { tokenFamily: [], refreshTokenHash: null }).exec();
  }
}

export const userRepository = new UserRepository();
