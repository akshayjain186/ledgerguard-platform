import { z } from 'zod';
import { PaymentMethod } from '../types';

export const ProcessPaymentDto = z.object({
  invoiceId: z.string().min(1, 'Invoice ID is required'),
  amount: z.number().positive('Payment amount must be greater than zero'),
  paymentMethod: z.nativeEnum(PaymentMethod).default(PaymentMethod.STRIPE_SIMULATED),
  idempotencyKey: z.string().min(1, 'Idempotency-Key is required'),
  simulateFailure: z.boolean().optional(),
  failureReason: z.string().optional(),
});

export const ProcessRefundDto = z.object({
  paymentId: z.string().min(1, 'Payment ID is required'),
  amount: z.number().positive('Refund amount must be positive'),
  reason: z.string().optional(),
  simulateFailure: z.boolean().optional(),
});
