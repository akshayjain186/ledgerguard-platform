import { TenantModels } from '../types';
import { NotFoundError } from '../errors/AppError';

export interface CreateCustomerDto {
  name: string;
  email: string;
  companyName?: string;
  phone?: string;
  taxNumber?: string;
  address?: {
    street?: string;
    city?: string;
    state?: string;
    postalCode?: string;
    country?: string;
  };
  currency?: string;
}

export class CustomerService {
  public async createCustomer(tenantModels: TenantModels, dto: CreateCustomerDto) {
    const count = await tenantModels.Counter.findByIdAndUpdate(
      'customer',
      { $inc: { seq: 1 } },
      { new: true, upsert: true }
    );
    const customerId = `CUST-${String(count.seq).padStart(4, '0')}`;

    const customer = new tenantModels.Customer({
      customerId,
      ...dto,
    });

    return customer.save();
  }

  public async listCustomers(tenantModels: TenantModels, query: { page?: number; limit?: number; search?: string }) {
    const page = Number(query.page) || 1;
    const limit = Math.min(Number(query.limit) || 20, 100);
    const skip = (page - 1) * limit;

    const filter: any = {};
    if (query.search) {
      filter.$or = [
        { name: { $regex: query.search, $options: 'i' } },
        { email: { $regex: query.search, $options: 'i' } },
        { companyName: { $regex: query.search, $options: 'i' } },
      ];
    }

    const [customers, total] = await Promise.all([
      tenantModels.Customer.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).exec(),
      tenantModels.Customer.countDocuments(filter).exec(),
    ]);

    return {
      data: customers,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1,
      },
    };
  }

  public async getCustomer(tenantModels: TenantModels, id: string) {
    const customer = await tenantModels.Customer.findById(id);
    if (!customer) throw new NotFoundError('Customer not found');
    const invoices = await tenantModels.Invoice.find({ customerId: customer._id }).sort({ createdAt: -1 });
    const payments = await tenantModels.Payment.find({ customerId: customer._id }).sort({ createdAt: -1 });
    return { customer, invoices, payments };
  }

  public async updateSettings(tenantModels: TenantModels, updates: any) {
    let settings = await tenantModels.TenantSetting.findOne();
    if (!settings) {
      settings = new tenantModels.TenantSetting(updates);
    } else {
      Object.assign(settings, updates);
    }
    return settings.save();
  }

  public async getSettings(tenantModels: TenantModels) {
    let settings = await tenantModels.TenantSetting.findOne();
    if (!settings) {
      settings = await tenantModels.TenantSetting.create({
        companyName: 'My Enterprise',
        defaultCurrency: 'USD',
        defaultTaxRate: 18,
        taxName: 'GST',
      });
    }
    return settings;
  }
}

export const customerService = new CustomerService();
