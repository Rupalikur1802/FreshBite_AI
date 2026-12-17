import * as usersService from './service.js';
import { sendSuccess } from '../../shared/utils/response.js';

export async function updateMe(req, res) {
  const user = await usersService.updateProfile(req.user.id, req.validated.body);
  sendSuccess(res, { user });
}
