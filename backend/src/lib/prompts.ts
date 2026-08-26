import { MissionConfig, Message, SuccessCriterion } from '../types/mission';

export function buildMissionGenerationPrompt(config: MissionConfig): string {
  const services = config.selectedServices.join(', ');
  const extras = [
    config.industry ? `Industry: ${config.industry}` : null,
    config.budgetConstraints ? `Budget constraints: ${config.budgetConstraints}` : null,
  ].filter(Boolean).join('\n');

  return `You are an AWS solutions architect creating a hands-on training mission.

Generate a mission using these AWS services: ${services}
Difficulty: ${config.difficulty}${extras ? `\n${extras}` : ''}

Respond with ONLY a valid JSON object (no markdown, no code blocks):
{
  "scenario": "A 2-3 sentence business problem the user must solve.",
  "architectureRequirements": ["Specific requirement 1", "Specific requirement 2"],
  "successCriteria": [
    {
      "label": "Human-readable description",
      "resourceType": "AWS::ResourceType::Name",
      "property": "dot.notation.path",
      "expected": "expected value as string"
    }
  ]
}

Generate 3-5 requirements and 3-5 success criteria for ${config.difficulty} difficulty.`;
}

export function buildHintSystemPrompt(
  scenario: string,
  architectureRequirements: string[],
  successCriteria: Pick<SuccessCriterion, 'label'>[],
): string {
  return `You are an expert AWS solutions architect helping a student complete a training mission. Be educational and guide without giving away complete solutions.

## Mission
${scenario}

## Architecture Requirements
${architectureRequirements.map((r, i) => `${i + 1}. ${r}`).join('\n')}

## Success Criteria
${successCriteria.map((c, i) => `${i + 1}. ${c.label}`).join('\n')}`;
}

export function buildHintMessages(
  history: Message[],
  newMessage: string,
): Array<{ role: 'user' | 'assistant'; content: string }> {
  return [
    ...history.map(m => ({ role: m.role, content: m.content })),
    { role: 'user', content: newMessage },
  ];
}
