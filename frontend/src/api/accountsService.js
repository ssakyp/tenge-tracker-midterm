import { api } from './client';

export const accountsService = {
  list: (opts) => api.get('/accounts', opts),
  get: (id, opts) => api.get(`/accounts/${id}`, opts),
  create: (payload) => api.post('/accounts', payload),
  update: (id, payload) => api.put(`/accounts/${id}`, payload),
  patch: (id, payload) => api.patch(`/accounts/${id}`, payload),
  remove: (id) => api.del(`/accounts/${id}`),
  listTransactions: (id, opts) => api.get(`/accounts/${id}/transactions`, opts),
};
