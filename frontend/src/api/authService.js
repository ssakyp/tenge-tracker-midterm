import { api } from './client';

export const authService = {
  login: (username, password) =>
    api.post('/auth/login', { username, password }, { auth: false }),

  signup: (payload) =>
    api.post('/auth/signup', payload, { auth: false }),

  getMe: (opts) =>
    api.get('/users/me', opts),

  updateUsername: (username) =>
    api.patch('/users/me', { username }),

  changePassword: (currentPassword, newPassword) =>
    api.put('/users/me/password', { currentPassword, newPassword }),

  updateProfile: (payload) =>
    api.put('/users/me/profile', payload),
};
