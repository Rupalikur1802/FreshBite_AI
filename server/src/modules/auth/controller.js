import * as authService from './service.js';
import { setAuthCookie, clearAuthCookie } from './token.js';
import { SECURITY_QUESTION } from './securityQuestion.js';
import { sendSuccess } from '../../shared/utils/response.js';

export function securityQuestion(req, res) {
  sendSuccess(res, { question: SECURITY_QUESTION });
}

export async function setSecurityAnswer(req, res) {
  const user = await authService.setSecurityAnswer(req.user.id, req.validated.body);
  sendSuccess(res, { user, message: 'Security answer saved' });
}

export async function signup(req, res) {
  const user = await authService.signup(req.validated.body);
  setAuthCookie(res, user);
  sendSuccess(res, { user }, { status: 201 });
}

export async function login(req, res) {
  const user = await authService.login(req.validated.body);
  setAuthCookie(res, user);
  sendSuccess(res, { user });
}

export function logout(req, res) {
  clearAuthCookie(res);
  sendSuccess(res, { message: 'Logged out' });
}

export async function logoutAll(req, res) {
  await authService.logoutAll(req.user.id);
  clearAuthCookie(res);
  sendSuccess(res, { message: 'Logged out from all devices' });
}

export function me(req, res) {
  sendSuccess(res, { user: req.user });
}

export async function forgotPassword(req, res) {
  await authService.forgotPassword(req.validated.body);
  clearAuthCookie(res);
  sendSuccess(res, { message: 'Password updated. Please log in.' });
}

export async function changePassword(req, res) {
  const user = await authService.changePassword(req.user.id, req.validated.body);
  setAuthCookie(res, user); // this device stays logged in; others are logged out
  sendSuccess(res, { message: 'Password changed' });
}
