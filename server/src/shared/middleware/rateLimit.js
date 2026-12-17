import rateLimit from 'express-rate-limit';
import { env } from '../config/env.js';

// Limits from docs/API.md §1.4
const make = ({ windowMs, limit, keyByUser = false }) =>
  rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    skip: () => env.isTest,
    ...(keyByUser && { keyGenerator: (req) => req.user?.id ?? req.ip }),
    handler: (req, res) =>
      res.status(429).json({
        success: false,
        error: { code: 'RATE_LIMITED', message: 'Too many requests, please try again later' },
      }),
  });

const MIN = 60 * 1000;

export const authLimiter = make({ windowMs: 15 * MIN, limit: 10 });
export const forgotPasswordLimiter = make({ windowMs: 60 * MIN, limit: 5 });
export const recipeSuggestLimiter = make({ windowMs: 60 * MIN, limit: 10, keyByUser: true });
export const generalLimiter = make({ windowMs: 15 * MIN, limit: 300 });
