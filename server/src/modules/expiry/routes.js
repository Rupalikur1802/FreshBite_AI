import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../../shared/middleware/requireAuth.js';
import { validate } from '../../shared/middleware/validate.js';
import { asyncHandler } from '../../shared/utils/asyncHandler.js';
import * as c from './controller.js';

const listQuerySchema = z.object({
  read: z.enum(['true', 'false']).transform((v) => v === 'true').optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

// Mounted at /api/groceries BEFORE the pantry router, so "summary" isn't read as an item id.
export const summaryRouter = Router();
summaryRouter.get('/summary', requireAuth, asyncHandler(c.summary));

// Mounted at /api/notifications
export const notificationsRouter = Router();
notificationsRouter.use(requireAuth);
notificationsRouter.post('/sync', asyncHandler(c.sync));
notificationsRouter.get('/', validate({ query: listQuerySchema }), asyncHandler(c.list));
notificationsRouter.patch('/read-all', asyncHandler(c.markAllRead)); // before /:id
notificationsRouter.patch('/:id/read', asyncHandler(c.markRead));
