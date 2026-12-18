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

const securityAnswer = z
  .string({ required_error: 'Please answer the security question' })
  .trim()
  .min(2, 'Answer must be at least 2 characters')
  .max(60, 'Answer must be at most 60 characters');

export const signupSchema = z
  .object({
    name: nameSchema,
    email,
    password,
    confirmPassword: z.string({ required_error: 'Please confirm your password' }),
    securityAnswer,
    timezone: timezoneSchema.optional(),
  })
  .superRefine(matches('password'));

export const loginSchema = z.object({
  email,
  password: z.string({ required_error: 'Password is required' }).min(1, 'Password is required'),
});

// Email + security answer + new password (see auth/service.js forgotPassword)
export const forgotPasswordSchema = z
  .object({
    email,
    securityAnswer: z.string({ required_error: 'Please answer the security question' }).trim().min(1, 'Please answer the security question').max(60),
    password,
    confirmPassword: z.string({ required_error: 'Please confirm your password' }),
  })
  .superRefine(matches('password'));

export const securityAnswerSchema = z.object({
  currentPassword: z.string({ required_error: 'Current password is required' }).min(1, 'Current password is required'),
  securityAnswer,
});

export const changePasswordSchema = z
  .object({
    currentPassword: z.string({ required_error: 'Current password is required' }).min(1, 'Current password is required'),
    newPassword: password,
    confirmPassword: z.string({ required_error: 'Please confirm your password' }),
  })
  .superRefine(matches('newPassword'));
