import { z } from 'zod';
import { isValidTimezone } from '../../shared/utils/timezone.js';

export const nameSchema = z
  .string({ required_error: 'Name is required' })
  .trim()
  .min(2, 'Name must be at least 2 characters')
  .max(50, 'Name must be at most 50 characters');

export const timezoneSchema = z.string().refine(isValidTimezone, 'Invalid timezone');

export const updateMeSchema = z
  .object({ name: nameSchema.optional(), timezone: timezoneSchema.optional() })
  .strict()
  .refine((v) => v.name !== undefined || v.timezone !== undefined, 'Nothing to update');
