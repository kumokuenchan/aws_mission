/**
 * pending: queued, not yet processing
 * generating: AI Worker is calling Bedrock
 * complete: scenario, requirements, and criteria are populated
 * error: generation failed; see errorMessage
 */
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
  /** 0-1 range. 1.0 = all criteria passed. Computed as passedCount / totalCount. */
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
  /** Populated by AI Worker when status reaches 'complete'. Required for grading. */
  successCriteria?: SuccessCriterion[];
  gradeStatus: GradeStatus;
  gradeResult?: GradeResult;
  /** ISO8601 string e.g. 2026-05-06T10:00:00.000Z */
  createdAt: string;
  /** ISO8601 string. Set when status transitions to 'complete'. */
  completedAt?: string;
  errorMessage?: string;
}

export interface Message {
  missionId: string;
  messageId: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
}

export interface User {
  userId: string;
  email: string;
  displayName: string;
  createdAt: string;
}
