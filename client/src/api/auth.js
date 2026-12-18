import { api } from './client.js';

const data = (r) => r.data.data;

export const signup = (body) => api.post('/auth/signup', body).then(data);
export const login = (body) => api.post('/auth/login', body).then(data);
export const logout = () => api.post('/auth/logout').then(data);
export const logoutAll = () => api.post('/auth/logout-all').then(data);
export const me = () => api.get('/auth/me').then(data);
export const forgotPassword = (body) => api.post('/auth/forgot-password', body).then(data);
export const changePassword = (body) => api.post('/auth/change-password', body).then(data);
export const updateMe = (body) => api.patch('/users/me', body).then(data);
export const getSecurityQuestion = () => api.get('/auth/security-question').then((r) => r.data.data.question);
export const setSecurityAnswer = (body) => api.put('/users/me/security-answer', body).then(data);
