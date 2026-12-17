import * as pantryService from './service.js';
import { sendSuccess } from '../../shared/utils/response.js';

export async function list(req, res) {
  const { items, meta } = await pantryService.listItems(req.user, req.validated.query);
  sendSuccess(res, { items }, { meta });
}

export async function get(req, res) {
  sendSuccess(res, { item: await pantryService.getItem(req.user, req.params.id) });
}

export async function create(req, res) {
  sendSuccess(res, { item: await pantryService.createItem(req.user, req.validated.body) }, { status: 201 });
}

export async function update(req, res) {
  sendSuccess(res, { item: await pantryService.updateItem(req.user, req.params.id, req.validated.body) });
}

export async function setStatus(req, res) {
  sendSuccess(res, { item: await pantryService.setStatus(req.user, req.params.id, req.validated.body.status) });
}

export async function remove(req, res) {
  await pantryService.deleteItem(req.user, req.params.id);
  res.status(204).end();
}

export function meta(req, res) {
  sendSuccess(res, pantryService.getMeta());
}
