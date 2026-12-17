import mongoose from 'mongoose';
import { AppError } from '../utils/AppError.js';
import { sendError } from '../utils/response.js';
import { env } from '../config/env.js';

export function notFound(req, res, next) {
  next(new AppError(404, 'NOT_FOUND', `Route not found: ${req.method} ${req.originalUrl}`));
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  if (err instanceof AppError) {
    return sendError(res, {
      status: err.statusCode,
      code: err.code,
      message: err.message,
      details: err.details,
    });
  }

  // Invalid ObjectId → treat as not found (never leak whether it exists)
  if (err instanceof mongoose.Error.CastError) {
    return sendError(res, { status: 404, code: 'NOT_FOUND', message: 'Resource not found' });
  }

  if (err instanceof mongoose.Error.ValidationError) {
    const details = Object.values(err.errors).map((e) => ({ field: e.path, message: e.message }));
    return sendError(res, { status: 400, code: 'VALIDATION_ERROR', message: 'Some fields are invalid', details });
  }

  // Malformed JSON body
  if (err.type === 'entity.parse.failed') {
    return sendError(res, { status: 400, code: 'VALIDATION_ERROR', message: 'Invalid JSON body' });
  }

  if (!env.isTest) console.error(err);
  return sendError(res, {
    status: 500,
    code: 'INTERNAL_ERROR',
    message: env.isProd ? 'Something went wrong' : err.message,
  });
}
