import { z } from 'zod';

export const initiatePaymentSchema = z.object({
  body: z.object({
    orderId: z.string().min(1),
    method: z.enum(['card', 'upi', 'netbanking', 'cod', 'wallet']),
  }),
});

export const verifyPaymentSchema = z.object({
  body: z.object({
    transactionId: z.string().min(1),
    status: z.enum(['success', 'failure']).default('success'),
  }),
});

export const refundPaymentSchema = z.object({
  params: z.object({
    id: z.string().min(1),
  }),
  body: z.object({
    amount: z.number().positive().optional(),
    reason: z.string().optional(),
  }),
});
