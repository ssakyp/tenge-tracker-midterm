import { api } from './client';

export const summaryService = {
  getSummary: (startDate, endDate, opts) => {
    const qs = new URLSearchParams({ startDate, endDate });
    return api.get(`/summary?${qs.toString()}`, opts);
  },
};
