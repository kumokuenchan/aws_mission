import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../../src/lib/dynamo', () => ({
  getMission: vi.fn(),
  updateMissionFields: vi.fn(),
}));

import { parseTemplate, checkCriterion, handler } from '../../src/handlers/auto-grader';
import { getMission, updateMissionFields } from '../../src/lib/dynamo';
import type { SuccessCriterion } from '../../src/types/mission';

describe('parseTemplate', () => {
  it('parses valid JSON template', () => {
    const tmpl = JSON.stringify({ Resources: { MyBucket: { Type: 'AWS::S3::Bucket' } } });
    expect(parseTemplate(tmpl).Resources).toBeDefined();
  });

  it('parses valid YAML template', () => {
    const yaml = 'Resources:\n  MyBucket:\n    Type: AWS::S3::Bucket\n';
    expect(parseTemplate(yaml).Resources).toBeDefined();
  });

  it('throws on invalid input', () => {
    expect(() => parseTemplate('not json or yaml {')).toThrow();
  });

  it('throws on valid YAML that has no Resources section', () => {
    expect(() => parseTemplate('foo: bar')).toThrow('Invalid template: missing Resources section');
  });
});

describe('checkCriterion', () => {
  const resources = {
    MyBucket: {
      Type: 'AWS::S3::Bucket',
      Properties: { VersioningConfiguration: { Status: 'Enabled' } },
    },
  };

  const criterion: SuccessCriterion = {
    label: 'S3 versioning enabled',
    resourceType: 'AWS::S3::Bucket',
    property: 'VersioningConfiguration.Status',
    expected: 'Enabled',
  };

  it('returns passed=true when property matches', () => {
    expect(checkCriterion(resources, criterion).passed).toBe(true);
  });

  it('returns passed=false when resource type missing', () => {
    const r = checkCriterion({}, criterion);
    expect(r.passed).toBe(false);
    expect(r.feedback).toContain('not found');
  });

  it('returns passed=false when property value wrong', () => {
    const wrong = {
      MyBucket: {
        Type: 'AWS::S3::Bucket',
        Properties: { VersioningConfiguration: { Status: 'Suspended' } },
      },
    };
    expect(checkCriterion(wrong, criterion).passed).toBe(false);
  });

  it('returns passed=false when property is absent (does not coerce undefined to "undefined")', () => {
    const noProps = { MyBucket: { Type: 'AWS::S3::Bucket', Properties: {} } };
    const undefinedCriterion: SuccessCriterion = { ...criterion, expected: 'undefined' };
    expect(checkCriterion(noProps, undefinedCriterion).passed).toBe(false);
  });
});

describe('handler', () => {
  const baseMission = {
    missionId: 'mission-1',
    userId: 'user-1',
    status: 'complete',
    successCriteria: [
      { label: 'S3 versioning', resourceType: 'AWS::S3::Bucket', property: 'VersioningConfiguration.Status', expected: 'Enabled' }
    ],
  };

  const baseEvent = {
    pathParameters: { id: 'mission-1' },
    requestContext: { authorizer: { claims: { sub: 'user-1' } } },
    body: JSON.stringify({ Resources: { B: { Type: 'AWS::S3::Bucket', Properties: { VersioningConfiguration: { Status: 'Enabled' } } } } }),
  };

  beforeEach(() => {
    vi.resetAllMocks();
    (updateMissionFields as ReturnType<typeof vi.fn>).mockResolvedValue(undefined);
  });

  it('returns 404 when mission not found', async () => {
    (getMission as ReturnType<typeof vi.fn>).mockResolvedValue(null);
    const res = await handler(baseEvent as any, {} as any, () => {});
    expect((res as any).statusCode).toBe(404);
  });

  it('returns 404 when mission belongs to different user', async () => {
    (getMission as ReturnType<typeof vi.fn>).mockResolvedValue({ ...baseMission, userId: 'other-user' });
    const res = await handler(baseEvent as any, {} as any, () => {});
    expect((res as any).statusCode).toBe(404);
  });

  it('returns 400 for invalid template body', async () => {
    (getMission as ReturnType<typeof vi.fn>).mockResolvedValue(baseMission);
    const badEvent = { ...baseEvent, body: '{invalid json{' };
    const res = await handler(badEvent as any, {} as any, () => {});
    expect((res as any).statusCode).toBe(400);
    const body = JSON.parse((res as any).body);
    expect(body.detail).toBeDefined(); // spec requires parse error detail
  });

  it('returns 200 with score and criteriaResults for valid template', async () => {
    (getMission as ReturnType<typeof vi.fn>).mockResolvedValue(baseMission);
    const res = await handler(baseEvent as any, {} as any, () => {});
    expect((res as any).statusCode).toBe(200);
    const body = JSON.parse((res as any).body);
    expect(body.score).toBe(1);
    expect(body.criteriaResults).toHaveLength(1);
    expect(body.criteriaResults[0].passed).toBe(true);
  });

  it('returns 401 when authorizer claims are missing', async () => {
    const noAuthEvent = { ...baseEvent, requestContext: { authorizer: null } };
    const res = await handler(noAuthEvent as any, {} as any, () => {});
    expect((res as any).statusCode).toBe(401);
    const body = JSON.parse((res as any).body);
    expect(body.message).toBe('Unauthorized');
  });

  it('returns 400 when mission is complete but successCriteria is empty array', async () => {
    (getMission as ReturnType<typeof vi.fn>).mockResolvedValue({ ...baseMission, successCriteria: [] });
    const res = await handler(baseEvent as any, {} as any, () => {});
    expect((res as any).statusCode).toBe(400);
    const body = JSON.parse((res as any).body);
    expect(body.message).toBe('Mission not complete');
  });
});
