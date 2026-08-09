import { z } from 'zod';

const LineItemDto = z.object({
  description: z.string().min(1, 'Description is required'),
  quantity: z.number().min(1, 'Quantity must be at least 1'),
  unitPrice: z.number().min(0, 'Unit price must be non-negative'),
  taxRate: z.number().min(0).max(100).optional(),
  discountRate: z.number().min(0).max(100).optional(),
});

export const CreateInvoiceDto = z.object({
  customerId: z.string().min(1, 'Customer ID is required'),
  dueDate: z.string().or(z.date()),
  currency: z.string().length(3).optional(),
  lineItems: z.array(LineItemDto).min(1, 'At least one line item is required'),
  notes: z.string().optional(),
  terms: z.string().optional(),
  metadata: z.record(z.any()).optional(),
});

export const CreateCustomerDto = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  email: z.string().email('Invalid email address'),
  companyName: z.string().optional(),
  phone: z.string().optional(),
  taxNumber: z.string().optional(),
  address: z
    .object({
      street: z.string().optional(),
      city: z.string().optional(),
      state: z.string().optional(),
      postalCode: z.string().optional(),
      country: z.string().optional(),
    })
    .optional(),
  currency: z.string().length(3).optional(),
});
