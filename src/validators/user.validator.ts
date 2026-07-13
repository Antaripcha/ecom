import { z } from 'zod';

export const updateProfileSchema = z.object({
  body: z.object({
    name: z.string().min(2).max(100).optional(),
    phone: z.string().min(7).max(20).optional(),
    avatar: z.string().url().optional(),
  }),
});

export const addAddressSchema = z.object({
  body: z.object({
    label: z.string().max(50).optional(),
    line1: z.string().min(1),
    line2: z.string().optional(),
    city: z.string().min(1),
    state: z.string().min(1),
    postalCode: z.string().min(1),
    country: z.string().min(1),
    isDefault: z.boolean().optional(),
  }),
});

export const updateUserRoleSchema = z.object({
  body: z.object({
    role: z.enum(['admin', 'user']),
  }),
  params: z.object({
    id: z.string().min(1),
  }),
});
