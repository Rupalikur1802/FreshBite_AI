import { api } from './client.js';

export const getSummary = () => api.get('/groceries/summary').then((r) => r.data.data);
export const syncNotifications = () => api.post('/notifications/sync').then((r) => r.data.data);
export const listNotifications = (params) => api.get('/notifications', { params }).then((r) => r.data.data);
export const markNotificationRead = (id) => api.patch(`/notifications/${id}/read`).then((r) => r.data.data.notification);
export const markAllNotificationsRead = () => api.patch('/notifications/read-all').then((r) => r.data.data);
