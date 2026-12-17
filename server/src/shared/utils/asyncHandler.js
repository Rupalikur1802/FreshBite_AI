// Express 5 already forwards rejected promises to the error handler.
// This wrapper keeps controllers explicit and portable.
export const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);
