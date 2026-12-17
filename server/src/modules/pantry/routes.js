import { Router } from 'express';
import { requireAuth } from '../../shared/middleware/requireAuth.js';
import { validate } from '../../shared/middleware/validate.js';
import { asyncHandler } from '../../shared/utils/asyncHandler.js';
import { itemBodySchema, statusBodySchema, listQuerySchema } from './validation.js';
import * as c from './controller.js';

export const pantryRouter = Router();

pantryRouter.use(requireAuth);

// Fixed paths BEFORE /:id
pantryRouter.get('/meta/categories', c.meta);

pantryRouter.get('/', validate({ query: listQuerySchema }), asyncHandler(c.list));
pantryRouter.post('/', validate({ body: itemBodySchema }), asyncHandler(c.create));
pantryRouter.get('/:id', asyncHandler(c.get));
pantryRouter.put('/:id', validate({ body: itemBodySchema }), asyncHandler(c.update));
pantryRouter.patch('/:id/status', validate({ body: statusBodySchema }), asyncHandler(c.setStatus));
pantryRouter.delete('/:id', asyncHandler(c.remove));
