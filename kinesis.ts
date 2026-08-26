import * as cdk from 'aws-cdk-lib';
import { Construct } from 'constructs';
import * as kinesis from 'aws-cdk-lib/aws-kinesis';
import * as cr from 'aws-cdk-lib/custom-resources';

export class HighFrequencyTradingStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

    // 1, 2 & 3. Create Kinesis Stream (4 shards, 168hr retention, AWS Managed KMS Encryption)
    const tradeEventsStream = new kinesis.Stream(this, 'TradeEventsStream', {
      streamName: 'trade-events-stream',
      shardCount: 4,
      retentionPeriod: cdk.Duration.hours(168),
      encryption: kinesis.StreamEncryption.KMS, // Defaults to the AWS managed key (alias/aws/kinesis)
    });

    // 4. Register Enhanced Fan-Out (EFO) Consumer
    const efoConsumer = new kinesis.CfnStreamConsumer(this, 'TradeEventsEFOConsumer', {
      consumerName: 'trade-events-efo-consumer',
      streamArn: tradeEventsStream.streamArn,
    });

    // 5. Configure Enhanced Shard-Level Metrics via Custom Resource
    const enableMetrics = new cr.AwsCustomResource(this, 'EnableEnhancedMetrics', {
      onCreate: {
        service: 'Kinesis',
        action: 'enableEnhancedMonitoring',
        parameters: {
          StreamName: tradeEventsStream.streamName,
          ShardLevelMetrics: ['IncomingBytes', 'OutgoingBytes', 'IteratorAgeMilliseconds'],
        },
        physicalResourceId: cr.PhysicalResourceId.of(`EnhancedMetrics-${tradeEventsStream.streamName}`),
      },
      onUpdate: {
        service: 'Kinesis',
        action: 'enableEnhancedMonitoring',
        parameters: {
          StreamName: tradeEventsStream.streamName,
          ShardLevelMetrics: ['IncomingBytes', 'OutgoingBytes', 'IteratorAgeMilliseconds'],
        },
        physicalResourceId: cr.PhysicalResourceId.of(`EnhancedMetrics-${tradeEventsStream.streamName}`),
      },
      policy: cr.AwsCustomResourcePolicy.fromSdkCalls({
        resources: [tradeEventsStream.streamArn],
      }),
    });

    // Enforce dependency to ensure the stream is fully provisioned before metrics are enabled
    enableMetrics.node.addDependency(tradeEventsStream);
    
    // Outputs for verification
    new cdk.CfnOutput(this, 'StreamNameOutput', { value: tradeEventsStream.streamName });
    new cdk.CfnOutput(this, 'StreamArnOutput', { value: tradeEventsStream.streamArn });
    new cdk.CfnOutput(this, 'ConsumerArnOutput', { value: efoConsumer.attrConsumerArn });
  }
}