import * as cdk from 'aws-cdk-lib';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as sqs from 'aws-cdk-lib/aws-sqs';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import * as cognito from 'aws-cdk-lib/aws-cognito';
import * as iam from 'aws-cdk-lib/aws-iam';
import * as apigw from 'aws-cdk-lib/aws-apigateway';
import * as apigwv2 from 'aws-cdk-lib/aws-apigatewayv2';
import * as integrations from 'aws-cdk-lib/aws-apigatewayv2-integrations';
import * as lambdaEventSources from 'aws-cdk-lib/aws-lambda-event-sources';
import * as cloudwatch from 'aws-cdk-lib/aws-cloudwatch';
import * as logs from 'aws-cdk-lib/aws-logs';
import { Construct } from 'constructs';

interface BackendProps extends cdk.StackProps {
  usersTable: dynamodb.Table;
  missionsTable: dynamodb.Table;
  conversationsTable: dynamodb.Table;
  wsConnectionsTable: dynamodb.Table;
  wsTicketsTable: dynamodb.Table;
  userPool: cognito.UserPool;
  userPoolClient: cognito.UserPoolClient;
}

export class BackendStack extends cdk.Stack {
  readonly restApiUrl: string;
  readonly wsApiUrl: string;

  constructor(scope: Construct, id: string, props: BackendProps) {
    super(scope, id, props);

    const dlq = new sqs.Queue(this, 'Dlq', { retentionPeriod: cdk.Duration.days(14) });
    new cloudwatch.Alarm(this, 'DlqDepthAlarm', {
      metric: dlq.metricApproximateNumberOfMessagesVisible(),
      threshold: 1,
      evaluationPeriods: 1,
      comparisonOperator: cloudwatch.ComparisonOperator.GREATER_THAN_OR_EQUAL_TO_THRESHOLD,
      alarmDescription: 'Mission generation DLQ has messages — check for stuck missions',
      treatMissingData: cloudwatch.TreatMissingData.NOT_BREACHING,
    });
    const missionQueue = new sqs.Queue(this, 'MissionQueue', {
      visibilityTimeout: cdk.Duration.seconds(1800),
      deadLetterQueue: { queue: dlq, maxReceiveCount: 3 },
    });

    // WebSocket API created first so its endpoint URL is available as env var for Lambda functions
    const wsApi = new apigwv2.WebSocketApi(this, 'WsApi');
    const wsStage = new apigwv2.WebSocketStage(this, 'WsStage', {
      webSocketApi: wsApi, stageName: 'prod', autoDeploy: true,
    });
    const wsEndpoint = wsStage.callbackUrl;

    const sharedEnv = {
      USERS_TABLE: props.usersTable.tableName,
      MISSIONS_TABLE: props.missionsTable.tableName,
      CONVERSATIONS_TABLE: props.conversationsTable.tableName,
      WS_CONNECTIONS_TABLE: props.wsConnectionsTable.tableName,
      WS_TICKETS_TABLE: props.wsTicketsTable.tableName,
      USER_POOL_ID: props.userPool.userPoolId,
      USER_POOL_CLIENT_ID: props.userPoolClient.userPoolClientId,
      WS_ENDPOINT: wsEndpoint,
      MISSION_QUEUE_URL: missionQueue.queueUrl,
      // Claude Sonnet 4.6 requires cross-region inference profile in ap-southeast-1
      BEDROCK_MODEL_ID: 'global.anthropic.claude-sonnet-4-6',
    };

    const mkFn = (id: string, handler: string, extra?: Partial<lambda.FunctionProps>) => new lambda.Function(this, id, {
      runtime: lambda.Runtime.NODEJS_22_X,
      handler,
      code: lambda.Code.fromAsset('../backend/dist'),
      timeout: cdk.Duration.minutes(5),
      environment: sharedEnv,
      logGroup: new logs.LogGroup(this, `${id}Logs`, {
        retention: logs.RetentionDays.ONE_MONTH,
        removalPolicy: cdk.RemovalPolicy.DESTROY,
      }),
      ...extra,
    });

    const wsConnectionFn = mkFn('WsConnection', 'handlers/ws-connection.handler');
    const wsTicketFn = mkFn('WsTicket', 'handlers/ws-ticket.handler');
    const historyProfileFn = mkFn('HistoryProfile', 'handlers/history-profile.handler');
    const missionGeneratorFn = mkFn('MissionGenerator', 'handlers/mission-generator.handler');
    const aiWorkerFn = mkFn('AiWorker', 'handlers/ai-worker.handler', { reservedConcurrentExecutions: 10 });
    const chatHintsFn = mkFn('ChatHints', 'handlers/chat-hints.handler');
    const autoGraderFn = mkFn('AutoGrader', 'handlers/auto-grader.handler');

    // Least-privilege DynamoDB grants — per function, per table
    props.wsConnectionsTable.grantReadWriteData(wsConnectionFn);
    props.wsTicketsTable.grantWriteData(wsTicketFn);
    props.wsTicketsTable.grantReadWriteData(wsConnectionFn);

    props.usersTable.grantReadWriteData(historyProfileFn);
    props.missionsTable.grantReadWriteData(historyProfileFn);
    props.conversationsTable.grantReadData(historyProfileFn);

    props.missionsTable.grantWriteData(missionGeneratorFn);

    props.missionsTable.grantReadWriteData(aiWorkerFn);
    props.wsConnectionsTable.grantReadData(aiWorkerFn);

    props.missionsTable.grantReadData(chatHintsFn);
    props.conversationsTable.grantReadWriteData(chatHintsFn);
    props.wsConnectionsTable.grantReadData(chatHintsFn);

    props.missionsTable.grantReadWriteData(autoGraderFn);
    missionQueue.grantSendMessages(missionGeneratorFn);
    missionQueue.grantConsumeMessages(aiWorkerFn);
    aiWorkerFn.addEventSource(new lambdaEventSources.SqsEventSource(missionQueue, { batchSize: 1 }));

    const bedrockPolicy = new iam.PolicyStatement({ actions: ['bedrock:InvokeModel', 'bedrock:InvokeModelWithResponseStream'], resources: ['*'] });
    const wsManagePolicy = new iam.PolicyStatement({
      actions: ['execute-api:ManageConnections'],
      resources: [`arn:aws:execute-api:${this.region}:${this.account}:${wsApi.apiId}/*`],
    });
    [aiWorkerFn, chatHintsFn].forEach(f => { f.addToRolePolicy(bedrockPolicy); f.addToRolePolicy(wsManagePolicy); });

    // Wire WebSocket routes
    const wsi = (fn: lambda.Function, id: string) => new integrations.WebSocketLambdaIntegration(id, fn);
    wsApi.addRoute('$connect', { integration: wsi(wsConnectionFn, 'Connect') });
    wsApi.addRoute('$disconnect', { integration: wsi(wsConnectionFn, 'Disconnect') });
    wsApi.addRoute('sendHint', { integration: wsi(chatHintsFn, 'SendHint') });

    // REST API
    const rest = new apigw.RestApi(this, 'RestApi', {
      deployOptions: { stageName: 'prod' },
      defaultCorsPreflightOptions: {
        allowOrigins: apigw.Cors.ALL_ORIGINS,
        allowHeaders: apigw.Cors.DEFAULT_HEADERS,
        allowMethods: apigw.Cors.ALL_METHODS,
      },
    });
    const cogAuth = new apigw.CognitoUserPoolsAuthorizer(this, 'CogAuth', { cognitoUserPools: [props.userPool] });
    const opts = { authorizer: cogAuth, authorizationType: apigw.AuthorizationType.COGNITO };
    const li = (fn: lambda.Function) => new apigw.LambdaIntegration(fn);

    rest.root.addResource('profile').addMethod('GET', li(historyProfileFn), opts);
    rest.root.addResource('ws-ticket').addMethod('POST', li(wsTicketFn), opts);
    const missionsRes = rest.root.addResource('missions');
    missionsRes.addMethod('GET', li(historyProfileFn), opts);
    missionsRes.addMethod('POST', li(missionGeneratorFn), opts);
    const missionRes = missionsRes.addResource('{id}');
    missionRes.addMethod('GET', li(historyProfileFn), opts);
    missionRes.addMethod('DELETE', li(historyProfileFn), opts);
    missionRes.addResource('grade').addMethod('POST', li(autoGraderFn), opts);
    missionRes.addResource('chat').addMethod('GET', li(historyProfileFn), opts);

    // Add CORS headers to authorizer 4xx/5xx error responses (API GW strips CORS on auth failures)
    rest.addGatewayResponse('GwResponse4XX', {
      type: apigw.ResponseType.DEFAULT_4XX,
      responseHeaders: { 'Access-Control-Allow-Origin': "'*'" },
    });
    rest.addGatewayResponse('GwResponse5XX', {
      type: apigw.ResponseType.DEFAULT_5XX,
      responseHeaders: { 'Access-Control-Allow-Origin': "'*'" },
    });

    this.restApiUrl = rest.url;
    this.wsApiUrl = wsStage.url;
    new cdk.CfnOutput(this, 'RestApiUrl', { value: rest.url });
    new cdk.CfnOutput(this, 'WsApiUrl', { value: wsStage.url });
  }
}
