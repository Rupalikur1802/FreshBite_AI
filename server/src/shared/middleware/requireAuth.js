import { verifyToken, COOKIE_NAME } from '../../modules/auth/token.js';
import { usersService } from '../../modules/users/index.js';
import { AppError } from '../utils/AppError.js';

/**
 * Protects a route: valid JWT cookie + user exists + token not revoked.
 * Sets req.user (the user document). req.user.id is the ONLY source of userId.
 */
export async function requireAuth(req, res, next) {
  try {
    const payload = verifyToken(req.cookies?.[COOKIE_NAME]);
    if (!payload?.sub) return next(AppError.unauthenticated());

    const user = await usersService.findById(payload.sub);
    // tokenVersion changes on logout-all / password reset / password change
    if (!user || user.tokenVersion !== payload.tv) return next(AppError.unauthenticated());

    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
}
