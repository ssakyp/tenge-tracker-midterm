import { api } from './client';

export const catalogService = {
  listCategories: (opts) => api.get('/categories', opts),
  createCategory: (payload) => api.post('/categories', payload),
  patchCategory: (id, payload) => api.patch(`/categories/${id}`, payload),
  deleteCategory: (id) => api.del(`/categories/${id}`),

  listTags: (opts) => api.get('/tags', opts),
  createTag: (payload) => api.post('/tags', payload),
  patchTag: (id, payload) => api.patch(`/tags/${id}`, payload),
  deleteTag: (id) => api.del(`/tags/${id}`),
};
