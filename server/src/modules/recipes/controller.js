import * as recipesService from './service.js';
import { sendSuccess } from '../../shared/utils/response.js';

export async function suggest(req, res) {
  sendSuccess(res, await recipesService.suggest(req.user, req.validated.body));
}

export async function search(req, res) {
  sendSuccess(res, await recipesService.search(req.user, req.validated.query));
}

export async function list(req, res) {
  const { recipes, meta } = await recipesService.list(req.user, req.validated.query);
  sendSuccess(res, { recipes }, { meta });
}

export async function get(req, res) {
  sendSuccess(res, { recipe: await recipesService.get(req.user, req.params.id) });
}

export async function save(req, res) {
  sendSuccess(res, { recipe: await recipesService.setSaved(req.user, req.params.id, req.validated.body.isSaved) });
}

export async function remove(req, res) {
  await recipesService.remove(req.user, req.params.id);
  res.status(204).end();
}
