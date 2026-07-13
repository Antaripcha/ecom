import { z } from 'zod';

export const createItemSchema = z.object({
  body: z.object({
    name: z.string().min(2).max(200),
    description: z.string().min(1),
    price: z.number().nonnegative(),
    discountPrice: z.number().nonnegative().optional(),
    category: z.string().min(1),
    brand: z.string().optional(),
    sku: z.string().min(1),
    stock: z.number().int().nonnegative().default(0),
    images: z.array(z.string().url()).optional(),
    attributes: z.record(z.string()).optional(),
  }),
});

export const updateItemSchema = z.object({
  body: z.object({
    name: z.string().min(2).max(200).optional(),
    description: z.string().min(1).optional(),
    price: z.number().nonnegative().optional(),
    discountPrice: z.number().nonnegative().optional(),
    category: z.string().min(1).optional(),
    brand: z.string().optional(),
    stock: z.number().int().nonnegative().optional(),
    images: z.array(z.string().url()).optional(),
    attributes: z.record(z.string()).optional(),
    isActive: z.boolean().optional(),
  }),
  params: z.object({
    id: z.string().min(1),
  }),
});
