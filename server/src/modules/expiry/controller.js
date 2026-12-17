import * as expiryService from './service.js';
import { sendSuccess } from '../../shared/utils/response.js';

export async function summary(req, res) {
  sendSuccess(res, await expiryService.getSummary(req.user));
}

export async function sync(req, res) {
  sendSuccess(res, await expiryService.sync(req.user));
}

export async function list(req, res) {
  const { notifications, unreadCount, meta } = await expiryService.list(req.user, req.validated.query);
  sendSuccess(res, { notifications, unreadCount }, { meta });
}

export async function markRead(req, res) {
  sendSuccess(res, { notification: await expiryService.markRead(req.user, req.params.id) });
}

export async function markAllRead(req, res) {
  sendSuccess(res, await expiryService.markAllRead(req.user));
}
