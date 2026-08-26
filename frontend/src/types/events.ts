export type WsEvent =
  | { event: 'mission.complete'; missionId: string }
  | { event: 'mission.error'; missionId: string; message: string }
  | { event: 'hint.token'; token: string }
  | { event: 'hint.complete' }
  | { event: 'hint.error'; message: string };
