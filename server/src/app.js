import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import morgan from 'morgan';

import { env } from './shared/config/env.js';
import { dbStatus } from './shared/db/connect.js';
import { sendSuccess } from './shared/utils/response.js';
import { generalLimiter } from './shared/middleware/rateLimit.js';
import { notFound, errorHandler } from './shared/middleware/errorHandler.js';
import { authRouter, accountRouter } from './modules/auth/index.js';
import { usersRouter } from './modules/users/index.js';
import { pantryRouter } from './modules/pantry/index.js';
import { summaryRouter, notificationsRouter } from './modules/expiry/index.js';
import { recipesRouter } from './modules/recipes/index.js';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);
  app.use(helmet());
  app.use(cors({ origin: env.CLIENT_URL, credentials: true }));
  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());
  if (!env.isTest) app.use(morgan(env.isProd ? 'combined' : 'dev'));

  app.get('/api/health', (req, res) =>
    sendSuccess(res, {
      status: 'ok',
      db: dbStatus(),
      uptime: Math.round(process.uptime()),
    }),
  );

  app.use('/api', generalLimiter);

  // ── Module routers (mounted as each module is built) ──
  app.use('/api/auth', authRouter);
  app.use('/api/users', usersRouter);
  app.use('/api/users', accountRouter); // PUT /me/security-answer
  app.use('/api/groceries', summaryRouter); // before pantry: /summary is not an :id
  app.use('/api/groceries', pantryRouter);
  app.use('/api/notifications', notificationsRouter);
  app.use('/api/recipes', recipesRouter);

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
