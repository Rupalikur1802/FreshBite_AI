import { z } from 'zod';
import { CATEGORY_VALUES, UNITS, STATUSES, EXPIRY_STATUSES, SORT_FIELDS } from './constants.js';
import { parseDateOnly } from '../../shared/utils/dates.js';

// docs/API.md §5
export const itemBodySchema = z
  .object({
    name: z.string({ required_error: 'Name is required' }).trim().min(1, 'Name is required').max(60, 'Name must be at most 60 characters'),
    quantity: z.coerce
      .number({ required_error: 'Quantity is required', invalid_type_error: 'Quantity must be a number' })
      .positive('Quantity must be greater than 0')
      .max(100000, 'Quantity is too large'),
    unit: z.enum(UNITS, { errorMap: () => ({ message: `Unit must be one of: ${UNITS.join(', ')}` }) }),
    category: z.enum(CATEGORY_VALUES, { errorMap: () => ({ message: 'Choose a valid category' }) }),
    expiryDate: z
      .string({ required_error: 'Expiry date is required' })
      .refine((v) => parseDateOnly(v) !== null, 'Expiry date must be a valid date (YYYY-MM-DD)'),
    notes: z.string().trim().max(200, 'Notes must be at most 200 characters').optional().default(''),
  })
  .strict();

export const statusBodySchema = z.object({
  status: z.enum(STATUSES, { errorMap: () => ({ message: `Status must be one of: ${STATUSES.join(', ')}` }) }),
});

export const listQuerySchema = z.object({
  // 'inactive' = used + discarded (the Used/Discarded tab)
  status: z.enum([...STATUSES, 'inactive', 'all']).default('active'),
  expiryStatus: z.enum(EXPIRY_STATUSES).optional(),
  category: z.enum(CATEGORY_VALUES).optional(),
  q: z.string().trim().max(60).optional(),
  sort: z.enum(SORT_FIELDS).default('expiryDate'),
  order: z.enum(['asc', 'desc']).default('asc'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});
