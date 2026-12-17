import { api } from './client.js';

export const getHealth = () => api.get('/health').then((r) => r.data.data);
