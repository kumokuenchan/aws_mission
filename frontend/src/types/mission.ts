export type MissionStatus = 'pending' | 'generating' | 'complete' | 'error';
export type GradeStatus = 'not_started' | 'pending' | 'graded';
export type Difficulty = 'Beginner' | 'Intermediate' | 'Advanced';

export interface MissionConfig {
  selectedServices: string[];
  difficulty: Difficulty;
  industry?: string;
  budgetConstraints?: string;
}

export interface SuccessCriterion {
  label: string;
  resourceType: string;
  property: string;
  expected: string;
}

export interface CriterionResult {
  criterion: SuccessCriterion;
  passed: boolean;
  feedback: string;
}

export interface GradeResult {
  score: number;
  criteriaResults: CriterionResult[];
}

export interface Mission {
  missionId: string;
  userId: string;
  status: MissionStatus;
  config: MissionConfig;
  scenario?: string;
  architectureRequirements?: string[];
  successCriteria?: SuccessCriterion[];
  gradeStatus: GradeStatus;
  gradeResult?: GradeResult;
  createdAt: string;
  completedAt?: string;
  errorMessage?: string;
}

export interface MissionSummary {
  missionId: string;
  userId: string;
  status: MissionStatus;
  config: MissionConfig;
  createdAt: string;
  gradeStatus: GradeStatus;
}

export interface Message {
  missionId: string;
  messageId: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
}

export type Conversation = Message[];
