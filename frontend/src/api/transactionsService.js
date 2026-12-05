import { api } from './client';

function buildQuery(params = {}) {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      qs.set(key, String(value));
    }
  });
  const str = qs.toString();
  return str ? `?${str}` : '';
}

export const transactionsService = {
  list: (params, opts) => api.get(`/transactions${buildQuery(params)}`, opts),
  get: (id, opts) => api.get(`/transactions/${id}`, opts),
  create: (payload) => api.post('/transactions', payload),
  update: (id, payload) => api.put(`/transactions/${id}`, payload),
  patch: (id, payload) => api.patch(`/transactions/${id}`, payload),
  remove: (id) => api.del(`/transactions/${id}`),
};
