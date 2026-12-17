// Response helpers. Format defined in docs/API.md §1.

export function sendSuccess(res, data, { status = 200, meta } = {}) {
  const body = { success: true, data };
  if (meta) body.meta = meta;
  return res.status(status).json(body);
}

export function sendError(res, { status = 500, code = 'INTERNAL_ERROR', message, details }) {
  const error = { code, message };
  if (details) error.details = details;
  return res.status(status).json({ success: false, error });
}

export function paginationMeta({ page, limit, total }) {
  return { page, limit, total, totalPages: Math.ceil(total / limit) || 0 };
}
