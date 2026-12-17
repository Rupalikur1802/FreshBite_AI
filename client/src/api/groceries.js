import { api } from './client.js';

const data = (r) => r.data;

// list returns { items, meta }
export const listGroceries = (params) =>
  api.get('/groceries', { params }).then((r) => ({ items: r.data.data.items, meta: r.data.meta }));
export const getGrocery = (id) => api.get(`/groceries/${id}`).then((r) => data(r).data.item);
export const createGrocery = (body) => api.post('/groceries', body).then((r) => data(r).data.item);
export const updateGrocery = (id, body) => api.put(`/groceries/${id}`, body).then((r) => data(r).data.item);
export const setGroceryStatus = (id, status) =>
  api.patch(`/groceries/${id}/status`, { status }).then((r) => data(r).data.item);
export const deleteGrocery = (id) => api.delete(`/groceries/${id}`);

let metaCache = null;
// Categories + units never change at runtime, so fetch once.
export async function getGroceryMeta() {
  if (!metaCache) metaCache = api.get('/groceries/meta/categories').then((r) => data(r).data);
  try {
    return await metaCache;
  } catch (err) {
    metaCache = null;
    throw err;
  }
}
