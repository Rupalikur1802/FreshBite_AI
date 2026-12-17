import { Router } from 'express';
import { requireAuth } from '../../shared/middleware/requireAuth.js';
import { validate } from '../../shared/middleware/validate.js';
import { authLimiter, forgotPasswordLimiter } from '../../shared/middleware/rateLimit.js';
import { asyncHandler } from '../../shared/utils/asyncHandler.js';
import * as v from './validation.js';
import * as c from './controller.js';

export const authRouter = Router();

authRouter.post('/signup', authLimiter, validate({ body: v.signupSchema }), asyncHandler(c.signup));
authRouter.post('/login', authLimiter, validate({ body: v.loginSchema }), asyncHandler(c.login));
// No requireAuth: clearing the cookie must work even if the token already expired.
authRouter.post('/logout', c.logout);
authRouter.post('/logout-all', requireAuth, asyncHandler(c.logoutAll));
authRouter.get('/me', requireAuth, c.me);
authRouter.post('/forgot-password', forgotPasswordLimiter, validate({ body: v.forgotPasswordSchema }), asyncHandler(c.forgotPassword));
authRouter.post('/reset-password', validate({ body: v.resetPasswordSchema }), asyncHandler(c.resetPassword));
authRouter.post('/change-password', requireAuth, validate({ body: v.changePasswordSchema }), asyncHandler(c.changePassword));
