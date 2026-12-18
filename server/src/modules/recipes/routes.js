import { Router } from 'express';
import { requireAuth } from '../../shared/middleware/requireAuth.js';
import { validate } from '../../shared/middleware/validate.js';
import { recipeSuggestLimiter } from '../../shared/middleware/rateLimit.js';
import { asyncHandler } from '../../shared/utils/asyncHandler.js';
import { suggestBodySchema, listQuerySchema, saveBodySchema } from './validation.js';
import * as c from './controller.js';

export const recipesRouter = Router();

recipesRouter.use(requireAuth); // before the limiter: it is keyed by req.user

recipesRouter.post('/suggest', recipeSuggestLimiter, validate({ body: suggestBodySchema }), asyncHandler(c.suggest));
recipesRouter.get('/', validate({ query: listQuerySchema }), asyncHandler(c.list));
// GET /search arrives in Phase 6 (register it before /:id)
recipesRouter.get('/:id', asyncHandler(c.get));
recipesRouter.patch('/:id/save', validate({ body: saveBodySchema }), asyncHandler(c.save));
recipesRouter.delete('/:id', asyncHandler(c.remove));
