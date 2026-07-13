import { z } from 'zod';

export const createOrderSchema = z.object({
  body: z.object({
    items: z
      .array(
        z.object({
          item: z.string().min(1),
          quantity: z.number().int().positive(),
        }),
      )
      .min(1),
    shippingAddress: z.object({
      line1: z.string().min(1),
      line2: z.string().optional(),
      city: z.string().min(1),
      state: z.string().min(1),
      postalCode: z.string().min(1),
      country: z.string().min(1),
      phone: z.string().optional(),
    }),
  }),
});

export const updateOrderStatusSchema = z.object({
  body: z.object({
    status: z.enum(['pending', 'processing', 'shipped', 'delivered', 'cancelled']),
    note: z.string().optional(),
  }),
  params: z.object({
    id: z.string().min(1),
  }),
});

export const cancelOrderSchema = z.object({
  body: z.object({
    reason: z.string().min(1).optional(),
  }),
  params: z.object({
    id: z.string().min(1),
  }),
});
