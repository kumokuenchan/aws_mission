const AWS_SERVICES = [
  'S3', 'Lambda', 'DynamoDB', 'API Gateway', 'Cognito', 'SQS', 'SNS',
  'EC2', 'ECS', 'RDS', 'ElastiCache', 'CloudFront', 'Route 53', 'VPC',
  'IAM', 'Secrets Manager', 'Step Functions', 'EventBridge', 'Kinesis', 'Bedrock',
];

interface Props {
  selected: string[];
  onChange: (services: string[]) => void;
}

export function ServiceSelector({ selected, onChange }: Props) {
  const toggle = (s: string) =>
    onChange(selected.includes(s) ? selected.filter(x => x !== s) : [...selected, s]);

  return (
    <div>
      <label className="block text-sm font-medium text-gray-700 mb-2">AWS Services</label>
      <div className="flex flex-wrap gap-2">
        {AWS_SERVICES.map(s => (
          <button
            key={s}
            type="button"
            onClick={() => toggle(s)}
            className={`px-3 py-1 rounded-full text-sm border transition-colors ${
              selected.includes(s)
                ? 'bg-orange-500 text-white border-orange-500'
                : 'bg-white text-gray-700 border-gray-300 hover:border-orange-300'
            }`}
          >
            {s}
          </button>
        ))}
      </div>
    </div>
  );
}
