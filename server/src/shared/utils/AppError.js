/**
 * Expected, operational error. Shape matches docs/API.md §1.2.
 * Example: throw new AppError(404, 'NOT_FOUND', 'Item not found');
 */
export class AppError extends Error {
  constructor(statusCode, code, message, details) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }

  static badRequest(message = 'Some fields are invalid', details) {
    return new AppError(400, 'VALIDATION_ERROR', message, details);
  }

  static unauthenticated(message = 'Please log in') {
    return new AppError(401, 'UNAUTHENTICATED', message);
  }

  static notFound(message = 'Resource not found') {
    return new AppError(404, 'NOT_FOUND', message);
  }
}
