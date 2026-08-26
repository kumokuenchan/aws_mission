import { APIGatewayProxyHandler } from 'aws-lambda';
import { load as yamlLoad, DEFAULT_SCHEMA, Type } from 'js-yaml';
import { getMission, updateMissionFields } from '../lib/dynamo';
import { SuccessCriterion, CriterionResult } from '../types/mission';
import { ok, err as errResp } from '../lib/response';

type CfnResources = Record<string, { Type: string; Properties?: Record<string, unknown> }>;

const CFN_TAG_NAMES = [
  'Ref', 'GetAtt', 'Sub', 'Select', 'If', 'And', 'Or', 'Not', 'Join',
  'Split', 'FindInMap', 'Base64', 'Cidr', 'ImportValue', 'GetAZs', 'Transform',
];

const cfnTypes: Type[] = [];
for (const tag of CFN_TAG_NAMES) {
  for (const kind of ['scalar', 'sequence', 'mapping'] as const) {
    cfnTypes.push(new Type(`!${tag}`, { kind, construct: (d: unknown) => d }));
  }
}

const CFN_SCHEMA = DEFAULT_SCHEMA.extend(cfnTypes);

export function parseTemplate(body: string): { Resources: CfnResources } {
  try {
    return JSON.parse(body) as { Resources: CfnResources };
  } catch {
    const result = yamlLoad(body, { schema: CFN_SCHEMA });
    if (typeof result !== 'object' || result === null || !('Resources' in (result as object))) {
      throw new Error('Invalid template: missing Resources section');
    }
    return result as { Resources: CfnResources };
  }
}

function getNestedValue(obj: Record<string, unknown>, path: string): unknown {
  return path.split('.').reduce<unknown>((acc, key) => {
    if (acc == null || typeof acc !== 'object') return undefined;
    const arrMatch = key.match(/^(.+?)\[(\d+)\]$/);
    if (arrMatch) {
      const arr = (acc as Record<string, unknown>)[arrMatch[1]];
      return Array.isArray(arr) ? arr[Number(arrMatch[2])] : undefined;
    }
    return (acc as Record<string, unknown>)[key];
  }, obj);
}

function matchesValue(val: unknown, expected: string): boolean {
  const str = String(val);
  if (!expected.includes('*') && !expected.includes('?')) return str === expected;
  const pattern = expected
    .replace(/[.+^${}()|[\]\\]/g, '\\$&')
    .replace(/\*/g, '.*')
    .replace(/\?/g, '.');
  return new RegExp(`^${pattern}$`).test(str);
}

export function checkCriterion(
  resources: CfnResources,
  criterion: SuccessCriterion,
): CriterionResult {
  const matching = Object.values(resources).filter(r => r.Type === criterion.resourceType);
  if (matching.length === 0) {
    return { criterion, passed: false, feedback: `${criterion.resourceType} not found` };
  }
  const passes = matching.some(r => {
    const val = getNestedValue(r.Properties ?? {}, criterion.property);
    return val !== undefined && matchesValue(val, criterion.expected);
  });
  return {
    criterion,
    passed: passes,
    feedback: passes
      ? `${criterion.label}: PASS`
      : `${criterion.label}: expected ${criterion.property} = "${criterion.expected}"`,
  };
}

export const handler: APIGatewayProxyHandler = async (event) => {
  const userId = event.requestContext.authorizer?.claims?.sub as string | undefined;
  if (!userId) return errResp(401, 'Unauthorized');
  const missionId = event.pathParameters?.id;
  if (!missionId) return errResp(400, 'Missing id');

  const mission = await getMission(missionId);
  if (!mission || mission.userId !== userId) return errResp(404, 'Not found');
  if (mission.status !== 'complete' || !mission.successCriteria?.length)
    return errResp(400, 'Mission not complete');
  if (!event.body) return errResp(400, 'Empty body');

  let template: { Resources: CfnResources };
  try {
    template = parseTemplate(event.body);
  } catch (e) {
    const detail = e instanceof Error ? e.message : 'Unknown parse error';
    return { statusCode: 400, headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify({ message: 'Invalid template format', detail }) };
  }

  const resources = template.Resources ?? {};
  const criteriaResults = mission.successCriteria.map(c => checkCriterion(resources, c));
  const score = Math.round((criteriaResults.filter(r => r.passed).length / criteriaResults.length) * 100) / 100;
  const gradeResult = { score, criteriaResults };

  await updateMissionFields(missionId, { gradeStatus: 'graded', gradeResult });
  return ok(gradeResult);
};
