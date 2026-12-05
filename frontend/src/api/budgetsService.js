import { api } from './client';

export const budgetsService = {
  list: ({ month, year } = {}, opts) => {
    const qs = new URLSearchParams();
    if (month !== undefined && month !== null && month !== '') qs.set('month', String(month));
    if (year !== undefined && year !== null && year !== '') qs.set('year', String(year));
    const query = qs.toString();
    return api.get(`/budgets${query ? `?${query}` : ''}`, opts);
  },
  get: (id, opts) => api.get(`/budgets/${id}`, opts),
  create: (payload) => api.post('/budgets', payload),
  update: (id, payload) => api.put(`/budgets/${id}`, payload),
  patch: (id, payload) => api.patch(`/budgets/${id}`, payload),
  remove: (id) => api.del(`/budgets/${id}`),
  getStatus: (id, opts) => api.get(`/budgets/${id}/status`, opts),
};
