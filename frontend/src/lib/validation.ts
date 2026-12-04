import { z } from 'zod';

export const indianPhone = z.string().trim()
  .transform((v) => v.replace(/[\s()-]/g, ''))
  .refine((v) => /^(\+91|91|0)?[6-9]\d{9}$/.test(v), 'Enter a valid 10-digit Indian mobile number');

/** Normalise to E.164 (+91XXXXXXXXXX). */
export function toE164(v: string): string {
  const d = v.replace(/\D/g, '');
  return '+91' + d.slice(-10);
}

export const emailSchema = z.string().trim().toLowerCase().email('Enter a valid email address');
export const passwordSchema = z.string()
  .min(8, 'At least 8 characters')
  .max(72, 'At most 72 characters')
  .refine((v) => /[A-Za-z]/.test(v) && /\d/.test(v), 'Use at least one letter and one number');

export const registerSchema = z.object({
  full_name: z.string().trim().min(2, 'Please enter your name').max(80),
  email: emailSchema,
  phone: indianPhone.transform(toE164),
  password: passwordSchema,
});

export const loginSchema = z.object({
  identifier: z.string().trim().min(3, 'Enter your email or mobile number'),
  password: z.string().min(1, 'Enter your password'),
});

export const profileSchema = z.object({
  full_name: z.string().trim().min(2, 'Please enter your name').max(80),
  phone: indianPhone,
});

export const addressSchema = z.object({
  label: z.string().trim().min(1, 'Give this address a name').max(30),
  line: z.string().trim().min(10, 'Enter house / flat no., building and street').max(300),
  landmark: z.string().trim().max(100).optional().or(z.literal('')),
});

export const couponSchema = z.object({
  code: z.string().trim().toUpperCase().regex(/^[A-Z0-9_-]{3,20}$/, '3–20 letters/numbers, no spaces'),
  description: z.string().max(200),
  type: z.enum(['percent', 'flat']),
  value: z.coerce.number().positive('Must be more than 0'),
  min_order: z.coerce.number().min(0),
  max_discount: z.coerce.number().positive().nullable(),
  usage_limit: z.coerce.number().int().positive().nullable(),
  per_user_limit: z.coerce.number().int().positive().nullable(),
}).refine((c) => c.type !== 'percent' || c.value <= 100, { message: 'Percent must be ≤ 100', path: ['value'] });

export const menuItemSchema = z.object({
  name: z.string().trim().min(2, 'Name is required').max(80),
  description: z.string().trim().max(300),
  price: z.coerce.number().min(0, 'Price must be ≥ 0').max(100000),
  category_id: z.string().min(1, 'Choose a category'),
  spice_level: z.coerce.number().int().min(0).max(3),
  prep_minutes: z.coerce.number().int().min(0).max(240),
});

export const riderSchema = z.object({
  full_name: z.string().trim().min(2, 'Name is required'),
  phone: indianPhone,
  email: emailSchema,
  password: passwordSchema,
});

/** Flatten zod errors into { field: message } */
export function fieldErrors(err: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const i of err.issues) {
    const k = String(i.path[0] ?? '_');
    if (!out[k]) out[k] = i.message;
  }
  return out;
}
