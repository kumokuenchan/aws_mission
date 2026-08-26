import api from './client';
import type { Mission, MissionConfig, Message, GradeResult } from '../types/mission';

export const createMission = (config: MissionConfig) =>
  api.post<{ missionId: string; status: string }>('/missions', config).then(r => r.data);

export const getMission = (id: string) =>
  api.get<Mission>(`/missions/${id}`).then(r => r.data);

export const listMissions = (lastKey?: string) =>
  api.get<{ items: Mission[]; lastKey: string | null }>('/missions', { params: lastKey ? { lastKey } : {} }).then(r => r.data);

export const deleteMission = (id: string) =>
  api.delete(`/missions/${id}`);

export const getChatHistory = (id: string) =>
  api.get<Message[]>(`/missions/${id}/chat`).then(r => r.data);

export const gradeMission = (id: string, template: string) =>
  api.post<GradeResult>(`/missions/${id}/grade`, template, {
    headers: { 'Content-Type': 'text/plain' },
  }).then(r => r.data);
