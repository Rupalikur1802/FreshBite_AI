import { z } from 'zod';
import { nameSchema, timezoneSchema } from '../users/validation.js';

// docs/API.md §3
const email = z
  .string({ required_error: 'Email is required' })
  .trim()
  .toLowerCase()
  .email('Invalid email');

const password = z
  .string({ required_error: 'Password is required' })
  .min(8, 'Password must be at least 8 characters')
  .max(72, 'Password must be at most 72 characters')
  .regex(/[A-Za-z]/, 'Password must contain a letter')
  .regex(/[0-9]/, 'Password must contain a number');

const matches = (field, confirm = 'confirmPassword') => (v, ctx) => {
  if (v[field] !== v[confirm]) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: [confirm], message: 'Passwords do not match' });
  }
};

export const signupSchema = z
  .object({
    name: nameSchema,
    email,
    password,
    confirmPassword: z.string({ required_error: 'Please confirm your password' }),
    timezone: timezoneSchema.optional(),
  })
  .superRefine(matches('password'));

export const loginSchema = z.object({
  email,
  password: z.string({ required_error: 'Password is required' }).min(1, 'Password is required'),
});

export const forgotPasswordSchema = z.object({ email });

export const resetPasswordSchema = z
  .object({
    token: z.string({ required_error: 'Token is required' }).min(1, 'Token is required'),
    password,
    confirmPassword: z.string({ required_error: 'Please confirm your password' }),
  })
  .superRefine(matches('password'));

export const changePasswordSchema = z
  .object({
    currentPassword: z.string({ required_error: 'Current password is required' }).min(1, 'Current password is required'),
    newPassword: password,
    confirmPassword: z.string({ required_error: 'Please confirm your password' }),
  })
  .superRefine(matches('newPassword'));
