import { api } from './client.js';

// AI calls can take a while; allow more time than the default.
export const suggestRecipes = (body) => api.post('/recipes/suggest', body, { timeout: 60_000 }).then((r) => r.data.data);
export const listRecipes = (params) =>
  api.get('/recipes', { params }).then((r) => ({ recipes: r.data.data.recipes, meta: r.data.meta }));
// mode: 'hybrid' | 'keyword' | 'semantic'
export const searchRecipes = ({ q, mode, dietTags = [], limit = 10 }) =>
  api
    .get('/recipes/search', { params: { q, mode, limit, ...(dietTags.length && { dietTags: dietTags.join(',') }) } })
    .then((r) => r.data.data.recipes);
export const getRecipe = (id) => api.get(`/recipes/${id}`).then((r) => r.data.data.recipe);
export const saveRecipe = (id, isSaved) => api.patch(`/recipes/${id}/save`, { isSaved }).then((r) => r.data.data.recipe);
export const deleteRecipe = (id) => api.delete(`/recipes/${id}`);
