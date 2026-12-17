import { AppError } from '../utils/AppError.js';

/**
 * Validate req.body / req.query / req.params with zod schemas.
 * Parsed (coerced, defaulted) values are stored on req.validated.
 *
 *   router.post('/', validate({ body: createItemSchema }), controller.create)
 */
export const validate = (schemas) => (req, res, next) => {
  const details = [];
  req.validated = {};

  for (const part of ['body', 'query', 'params']) {
    const schema = schemas[part];
    if (!schema) continue;
    const result = schema.safeParse(req[part] ?? {});
    if (result.success) {
      req.validated[part] = result.data;
    } else {
      for (const issue of result.error.issues) {
        details.push({ field: issue.path.join('.') || part, message: issue.message });
      }
    }
  }

  if (details.length) return next(AppError.badRequest('Some fields are invalid', details));
  next();
};
