import { describe, it, expect } from 'vitest';
import { buildMissionGenerationPrompt, buildHintSystemPrompt, buildHintMessages } from '../../src/lib/prompts';

describe('buildMissionGenerationPrompt', () => {
  it('includes selected services and difficulty', () => {
    const prompt = buildMissionGenerationPrompt({
      selectedServices: ['S3', 'Lambda'],
      difficulty: 'Intermediate',
    });
    expect(prompt).toContain('S3, Lambda');
    expect(prompt).toContain('Intermediate');
  });

  it('includes optional industry when provided', () => {
    const prompt = buildMissionGenerationPrompt({
      selectedServices: ['DynamoDB'],
      difficulty: 'Beginner',
      industry: 'Healthcare',
    });
    expect(prompt).toContain('Healthcare');
  });

  it('instructs response to be JSON only', () => {
    const prompt = buildMissionGenerationPrompt({
      selectedServices: ['EC2'],
      difficulty: 'Advanced',
    });
    expect(prompt).toContain('JSON');
  });

  it('omits Industry and Budget constraints lines when optional fields are absent', () => {
    const prompt = buildMissionGenerationPrompt({
      selectedServices: ['S3'],
      difficulty: 'Beginner',
    });
    expect(prompt).not.toContain('Industry:');
    expect(prompt).not.toContain('Budget constraints:');
  });
});

describe('buildHintMessages', () => {
  it('appends new user message after history', () => {
    const history = [
      { missionId: 'm1', messageId: '1', role: 'user' as const, content: 'first', createdAt: '' },
      { missionId: 'm1', messageId: '2', role: 'assistant' as const, content: 'reply', createdAt: '' },
    ];
    const messages = buildHintMessages(history, 'new question');
    expect(messages).toHaveLength(3);
    expect(messages[2]).toEqual({ role: 'user', content: 'new question' });
  });

  it('returns a single user message when history is empty', () => {
    const messages = buildHintMessages([], 'first message');
    expect(messages).toEqual([{ role: 'user', content: 'first message' }]);
  });
});

describe('buildHintSystemPrompt', () => {
  it('includes scenario and criteria labels', () => {
    const prompt = buildHintSystemPrompt(
      'Deploy a data lake',
      ['Use S3 for storage', 'Design for high availability'],
      [{ label: 'S3 bucket created', resourceType: 'AWS::S3::Bucket', property: '', expected: '' }],
    );
    expect(prompt).toContain('Deploy a data lake');
    expect(prompt).toContain('S3 bucket created');
    expect(prompt).toContain('Design for high availability');
  });
});
