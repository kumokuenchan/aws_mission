import * as cdk from 'aws-cdk-lib';
import { DatabaseStack } from '../lib/database-stack';
import { AuthStack } from '../lib/auth-stack';
import { StorageStack } from '../lib/storage-stack';
import { BackendStack } from '../lib/backend-stack';

const app = new cdk.App();
const env = { account: process.env.CDK_DEFAULT_ACCOUNT, region: 'ap-southeast-1' };

const db = new DatabaseStack(app, 'MissionDb', { env });
const auth = new AuthStack(app, 'MissionAuth', { env });
new StorageStack(app, 'MissionStorage', { env });
new BackendStack(app, 'MissionBackend', {
  env,
  usersTable: db.usersTable,
  missionsTable: db.missionsTable,
  conversationsTable: db.conversationsTable,
  wsConnectionsTable: db.wsConnectionsTable,
  wsTicketsTable: db.wsTicketsTable,
  userPool: auth.userPool,
  userPoolClient: auth.userPoolClient,
});
