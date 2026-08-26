export interface MissionCompleteEvent {
  event: 'mission.complete';
  missionId: string;
}

export interface MissionErrorEvent {
  event: 'mission.error';
  missionId: string;
  message: string;
}

export interface HintTokenEvent {
  event: 'hint.token';
  token: string;
}

export interface HintCompleteEvent {
  event: 'hint.complete';
}

export interface HintErrorEvent {
  event: 'hint.error';
  message: string;
}

export type WsEvent =
  | MissionCompleteEvent
  | MissionErrorEvent
  | HintTokenEvent
  | HintCompleteEvent
  | HintErrorEvent;
