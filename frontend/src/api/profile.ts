import api from './client';

export interface UserProfile { userId: string; email: string; displayName: string; }

export const getProfile = () =>
  api.get<UserProfile>('/profile').then(r => r.data);
