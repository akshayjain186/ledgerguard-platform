import { Model, Document, FilterQuery, UpdateQuery, QueryOptions, ClientSession } from 'mongoose';
import { PaginatedResult } from '../types';
import { APP_CONSTANTS } from '../constants';

export class BaseRepository<T extends Document> {
  protected model: Model<T>;

  constructor(model: Model<T>) {
    this.model = model;
  }

  async findById(id: string, projection?: any, session?: ClientSession): Promise<T | null> {
    return this.model.findById(id, projection, { session }).exec();
  }

  async findOne(filter: FilterQuery<T>, projection?: any, session?: ClientSession): Promise<T | null> {
    return this.model.findOne(filter, projection, { session }).exec();
  }

  async find(filter: FilterQuery<T> = {}, projection?: any, options?: QueryOptions, session?: ClientSession): Promise<T[]> {
    return this.model.find(filter, projection, { ...options, session }).exec();
  }

  async findPaginated(
    filter: FilterQuery<T> = {},
    page = 1,
    limit = APP_CONSTANTS.DEFAULT_PAGINATION_LIMIT,
    sort: any = { createdAt: -1 }
  ): Promise<PaginatedResult<T>> {
    const safeLimit = Math.min(limit, APP_CONSTANTS.MAX_PAGINATION_LIMIT);
    const skip = (page - 1) * safeLimit;

    const [data, total] = await Promise.all([
      this.model.find(filter).sort(sort).skip(skip).limit(safeLimit).exec(),
      this.model.countDocuments(filter).exec(),
    ]);

    return {
      data,
      pagination: {
        page,
        limit: safeLimit,
        total,
        totalPages: Math.ceil(total / safeLimit) || 1,
      },
    };
  }

  async create(data: Partial<T>, session?: ClientSession): Promise<T> {
    if (session) {
      const [doc] = await this.model.create([data], { session });
      return doc as T;
    }
    return this.model.create(data);
  }

  async updateById(id: string, update: UpdateQuery<T>, session?: ClientSession): Promise<T | null> {
    return this.model.findByIdAndUpdate(id, update, { new: true, session, runValidators: true }).exec();
  }

  async deleteById(id: string, session?: ClientSession): Promise<T | null> {
    return this.model.findByIdAndDelete(id, { session }).exec();
  }

  async count(filter: FilterQuery<T> = {}): Promise<number> {
    return this.model.countDocuments(filter).exec();
  }
}
