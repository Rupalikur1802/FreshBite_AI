import { Router } from 'express';
import { requireAuth } from '../../shared/middleware/requireAuth.js';
import { validate } from '../../shared/middleware/validate.js';
import { asyncHandler } from '../../shared/utils/asyncHandler.js';
import { updateMeSchema } from './validation.js';
import * as controller from './controller.js';

export const usersRouter = Router();

usersRouter.patch('/me', requireAuth, validate({ body: updateMeSchema }), asyncHandler(controller.updateMe));
