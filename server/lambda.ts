/** AWS Lambda entry point for the WebSocket API's $connect, $disconnect and $default routes. */
import { ApiGatewayManagementApiClient, GoneException, PostToConnectionCommand } from '@aws-sdk/client-apigatewaymanagementapi';
import type { APIGatewayProxyWebsocketEventV2, APIGatewayProxyResultV2 } from 'aws-lambda';
import { DynamoStore } from './dynamoStore';
import { handleEvent, type Sender, type ServerEvent } from './logic';

const store = new DynamoStore(process.env.TABLE_NAME!);
const clients = new Map<string, ApiGatewayManagementApiClient>();

function senderFor(event: APIGatewayProxyWebsocketEventV2): Sender {
  const endpoint = `https://${event.requestContext.domainName}/${event.requestContext.stage}`;
  let client = clients.get(endpoint);
  if (!client) clients.set(endpoint, (client = new ApiGatewayManagementApiClient({ endpoint })));
  return async (connectionId, message) => {
    try {
      await client.send(new PostToConnectionCommand({ ConnectionId: connectionId, Data: JSON.stringify(message) }));
      return true;
    } catch (error) {
      if (error instanceof GoneException) return false;
      throw error;
    }
  };
}

function toServerEvent(event: APIGatewayProxyWebsocketEventV2): ServerEvent {
  const { connectionId, routeKey } = event.requestContext;
  if (routeKey === '$connect') return { type: 'connect', connectionId };
  if (routeKey === '$disconnect') return { type: 'disconnect', connectionId };
  return { type: 'message', connectionId, body: event.body ?? '' };
}

export async function handler(event: APIGatewayProxyWebsocketEventV2): Promise<APIGatewayProxyResultV2> {
  await handleEvent(toServerEvent(event), {
    store,
    send: senderFor(event),
    now: Date.now,
    rng: Math.random,
  });
  return { statusCode: 200 };
}
