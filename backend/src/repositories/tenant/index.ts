import { Model, ClientSession, FilterQuery } from 'mongoose';
import { InvoiceStatus, PaymentStatus, PaginatedResult } from '../../types';
import { APP_CONSTANTS } from '../../constants';

export class TenantInvoiceRepository {
  private model: Model<any>;

  constructor(invoiceModel: Model<any>) {
    this.model = invoiceModel;
  }

  async findById(id: string, session?: ClientSession) {
    return this.model.findById(id, null, { session }).exec();
  }

  async findByInvoiceNumber(invoiceNumber: string, session?: ClientSession) {
    return this.model.findOne({ invoiceNumber }, null, { session }).exec();
  }

  async findPaginated(
    filter: FilterQuery<any> = {},
    page = 1,
    limit = APP_CONSTANTS.DEFAULT_PAGINATION_LIMIT,
    sort: any = { createdAt: -1 }
  ): Promise<PaginatedResult<any>> {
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

  async create(data: any, session?: ClientSession) {
    if (session) {
      const [doc] = await this.model.create([data], { session });
      return doc;
    }
    return this.model.create(data);
  }

  async updateStatus(id: string, status: InvoiceStatus, updates: Record<string, any> = {}, session?: ClientSession) {
    return this.model.findByIdAndUpdate(
      id,
      { $set: { status, ...updates } },
      { new: true, session, runValidators: true }
    ).exec();
  }

  async updatePaymentBalance(id: string, amountPaid: number, balanceDue: number, status: InvoiceStatus, session?: ClientSession) {
    return this.model.findByIdAndUpdate(
      id,
      {
        $inc: { amountPaid },
        $set: { balanceDue, status, ...(status === InvoiceStatus.PAID ? { paidAt: new Date() } : {}) },
      },
      { new: true, session }
    ).exec();
  }
}

export class TenantPaymentRepository {
  private model: Model<any>;

  constructor(paymentModel: Model<any>) {
    this.model = paymentModel;
  }

  async findById(id: string, session?: ClientSession) {
    return this.model.findById(id, null, { session }).exec();
  }

  async findByPaymentId(paymentId: string, session?: ClientSession) {
    return this.model.findOne({ paymentId }, null, { session }).exec();
  }

  async findByIdempotencyKey(idempotencyKey: string, session?: ClientSession) {
    return this.model.findOne({ idempotencyKey }, null, { session }).exec();
  }

  async findPaginated(
    filter: FilterQuery<any> = {},
    page = 1,
    limit = APP_CONSTANTS.DEFAULT_PAGINATION_LIMIT,
    sort: any = { createdAt: -1 }
  ): Promise<PaginatedResult<any>> {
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

  async create(data: any, session?: ClientSession) {
    if (session) {
      const [doc] = await this.model.create([data], { session });
      return doc;
    }
    return this.model.create(data);
  }

  async updateStatus(id: string, status: PaymentStatus, updates: Record<string, any> = {}, session?: ClientSession) {
    return this.model.findByIdAndUpdate(
      id,
      { $set: { status, ...updates } },
      { new: true, session }
    ).exec();
  }

  async addRefund(id: string, refundItem: any, newStatus: PaymentStatus, session?: ClientSession) {
    return this.model.findByIdAndUpdate(
      id,
      {
        $push: { refunds: refundItem },
        $inc: { amountRefunded: refundItem.amount },
        $set: { status: newStatus },
      },
      { new: true, session }
    ).exec();
  }
}

export class TenantLedgerRepository {
  private model: Model<any>;

  constructor(ledgerModel: Model<any>) {
    this.model = ledgerModel;
  }

  async createEntries(entries: any[], session?: ClientSession) {
    return this.model.create(entries, { session });
  }

  async findLatestEntry(): Promise<any | null> {
    return this.model.findOne({}, null, { sort: { createdAt: -1, _id: -1 } }).exec();
  }

  async findByTransactionId(transactionId: string) {
    return this.model.find({ transactionId }).sort({ createdAt: 1 }).exec();
  }

  async findPaginated(
    filter: FilterQuery<any> = {},
    page = 1,
    limit = APP_CONSTANTS.DEFAULT_PAGINATION_LIMIT
  ): Promise<PaginatedResult<any>> {
    const safeLimit = Math.min(limit, APP_CONSTANTS.MAX_PAGINATION_LIMIT);
    const skip = (page - 1) * safeLimit;
    const [data, total] = await Promise.all([
      this.model.find(filter).sort({ createdAt: -1 }).skip(skip).limit(safeLimit).exec(),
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
}
