/**
 * Unit tests for WebSocket server
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { WebSocket } from 'ws';
import { WebSocketServer } from './WebSocketServer.js';
import { ClientMessage, ServerMessage } from '../types/commands.js';

describe('WebSocketServer', () => {
  let server: WebSocketServer;
  const TEST_PORT = 8080;

  beforeEach(() => {
    server = new WebSocketServer({ port: TEST_PORT });
  });

  afterEach(async () => {
    await server.close();
  });

  describe('Server Initialization', () => {
    it('should create server with specified port', () => {
      expect(server).toBeDefined();
      expect(server.getClientCount()).toBe(0);
    });

    it('should start with no connected clients', () => {
      expect(server.getConnectedPlayers()).toEqual([]);
    });
  });

  describe('Client Connection', () => {
    it('should handle client connection', async () => {
      const connectPromise = new Promise<string>((resolve) => {
        server.onConnect((playerId) => {
          resolve(playerId);
        });
      });

      const client = new WebSocket(`ws://localhost:${TEST_PORT}`);
      
      await new Promise<void>((resolve) => {
        client.on('open', () => resolve());
      });

      const playerId = await connectPromise;
      
      expect(playerId).toBeDefined();
      expect(server.getClientCount()).toBe(1);
      expect(server.isClientConnected(playerId)).toBe(true);

      client.close();
    });

    it('should handle multiple client connections', async () => {
      const client1 = new WebSocket(`ws://localhost:${TEST_PORT}`);
      const client2 = new WebSocket(`ws://localhost:${TEST_PORT}`);

      await Promise.all([
        new Promise<void>((resolve) => client1.on('open', () => resolve())),
        new Promise<void>((resolve) => client2.on('open', () => resolve()))
      ]);

      // Wait a bit for server to process connections
      await new Promise(resolve => setTimeout(resolve, 100));

      expect(server.getClientCount()).toBe(2);

      client1.close();
      client2.close();
    });
  });

  describe('Message Serialization/Deserialization', () => {
    it('should deserialize valid client message', async () => {
      const messagePromise = new Promise<ClientMessage>((resolve) => {
        server.onMessage((playerId, message) => {
          resolve(message);
        });
      });

      const client = new WebSocket(`ws://localhost:${TEST_PORT}`);
      
      await new Promise<void>((resolve) => {
        client.on('open', () => resolve());
      });

      const testMessage: ClientMessage = { type: 'JOIN_MATCHMAKING' };
      client.send(JSON.stringify(testMessage));

      const receivedMessage = await messagePromise;
      expect(receivedMessage).toEqual(testMessage);

      client.close();
    });

    it('should serialize and send server message', async () => {
      const client = new WebSocket(`ws://localhost:${TEST_PORT}`);
      
      const connectPromise = new Promise<string>((resolve) => {
        server.onConnect((playerId) => {
          resolve(playerId);
        });
      });

      await new Promise<void>((resolve) => {
        client.on('open', () => resolve());
      });

      const playerId = await connectPromise;

      const messagePromise = new Promise<ServerMessage>((resolve) => {
        client.on('message', (data) => {
          resolve(JSON.parse(data.toString()));
        });
      });

      const testMessage: ServerMessage = {
        type: 'MATCHMAKING_STATUS',
        status: 'SEARCHING'
      };

      server.sendToClient(playerId, testMessage);

      const receivedMessage = await messagePromise;
      expect(receivedMessage).toEqual(testMessage);

      client.close();
    });

    it('should handle game command message', async () => {
      const messagePromise = new Promise<ClientMessage>((resolve) => {
        server.onMessage((playerId, message) => {
          resolve(message);
        });
      });

      const client = new WebSocket(`ws://localhost:${TEST_PORT}`);
      
      await new Promise<void>((resolve) => {
        client.on('open', () => resolve());
      });

      const testMessage: ClientMessage = {
        type: 'GAME_COMMAND',
        battleId: 'battle_123',
        command: {
          type: 'DEPLOY_CARD',
          cardId: 'card_1',
          position: { x: 5, y: 10 }
        }
      };

      client.send(JSON.stringify(testMessage));

      const receivedMessage = await messagePromise;
      expect(receivedMessage).toEqual(testMessage);

      client.close();
    });
  });

  describe('Message Broadcasting', () => {
    it('should broadcast message to all clients', async () => {
      const client1 = new WebSocket(`ws://localhost:${TEST_PORT}`);
      const client2 = new WebSocket(`ws://localhost:${TEST_PORT}`);

      await Promise.all([
        new Promise<void>((resolve) => client1.on('open', () => resolve())),
        new Promise<void>((resolve) => client2.on('open', () => resolve()))
      ]);

      const message1Promise = new Promise<ServerMessage>((resolve) => {
        client1.on('message', (data) => {
          resolve(JSON.parse(data.toString()));
        });
      });

      const message2Promise = new Promise<ServerMessage>((resolve) => {
        client2.on('message', (data) => {
          resolve(JSON.parse(data.toString()));
        });
      });

      const testMessage: ServerMessage = {
        type: 'ERROR',
        message: 'Test broadcast'
      };

      server.broadcast(testMessage);

      const [received1, received2] = await Promise.all([message1Promise, message2Promise]);
      
      expect(received1).toEqual(testMessage);
      expect(received2).toEqual(testMessage);

      client1.close();
      client2.close();
    });

    it('should broadcast to specific players', async () => {
      const connectPromises: Promise<string>[] = [];
      const playerIds: string[] = [];

      server.onConnect((playerId) => {
        playerIds.push(playerId);
      });

      const client1 = new WebSocket(`ws://localhost:${TEST_PORT}`);
      const client2 = new WebSocket(`ws://localhost:${TEST_PORT}`);
      const client3 = new WebSocket(`ws://localhost:${TEST_PORT}`);

      await Promise.all([
        new Promise<void>((resolve) => client1.on('open', () => resolve())),
        new Promise<void>((resolve) => client2.on('open', () => resolve())),
        new Promise<void>((resolve) => client3.on('open', () => resolve()))
      ]);

      // Wait for connections to be processed
      await new Promise(resolve => setTimeout(resolve, 100));

      const message1Promise = new Promise<ServerMessage>((resolve) => {
        client1.on('message', (data) => {
          resolve(JSON.parse(data.toString()));
        });
      });

      const message2Promise = new Promise<ServerMessage>((resolve) => {
        client2.on('message', (data) => {
          resolve(JSON.parse(data.toString()));
        });
      });

      let client3ReceivedMessage = false;
      client3.on('message', () => {
        client3ReceivedMessage = true;
      });

      const testMessage: ServerMessage = {
        type: 'MATCHMAKING_STATUS',
        status: 'FOUND'
      };

      // Broadcast to first two players only
      server.broadcastToPlayers([playerIds[0], playerIds[1]], testMessage);

      const [received1, received2] = await Promise.all([message1Promise, message2Promise]);
      
      // Wait a bit to ensure client3 doesn't receive message
      await new Promise(resolve => setTimeout(resolve, 100));

      expect(received1).toEqual(testMessage);
      expect(received2).toEqual(testMessage);
      expect(client3ReceivedMessage).toBe(false);

      client1.close();
      client2.close();
      client3.close();
    });
  });

  describe('Client Disconnection', () => {
    it('should handle client disconnection', async () => {
      const disconnectPromise = new Promise<string>((resolve) => {
        server.onDisconnect((playerId) => {
          resolve(playerId);
        });
      });

      const client = new WebSocket(`ws://localhost:${TEST_PORT}`);
      
      await new Promise<void>((resolve) => {
        client.on('open', () => resolve());
      });

      // Wait for connection to be processed
      await new Promise(resolve => setTimeout(resolve, 100));

      const initialCount = server.getClientCount();
      expect(initialCount).toBe(1);

      client.close();

      const playerId = await disconnectPromise;
      
      expect(playerId).toBeDefined();
      expect(server.getClientCount()).toBe(0);
      expect(server.isClientConnected(playerId)).toBe(false);
    });

    it('should handle server-initiated disconnection', async () => {
      const connectPromise = new Promise<string>((resolve) => {
        server.onConnect((playerId) => {
          resolve(playerId);
        });
      });

      const client = new WebSocket(`ws://localhost:${TEST_PORT}`);
      
      await new Promise<void>((resolve) => {
        client.on('open', () => resolve());
      });

      const playerId = await connectPromise;

      const closePromise = new Promise<void>((resolve) => {
        client.on('close', () => resolve());
      });

      server.disconnectClient(playerId);

      await closePromise;

      expect(server.isClientConnected(playerId)).toBe(false);
      expect(server.getClientCount()).toBe(0);
    });
  });

  describe('Error Handling', () => {
    it('should send error message to client', async () => {
      const connectPromise = new Promise<string>((resolve) => {
        server.onConnect((playerId) => {
          resolve(playerId);
        });
      });

      const client = new WebSocket(`ws://localhost:${TEST_PORT}`);
      
      await new Promise<void>((resolve) => {
        client.on('open', () => resolve());
      });

      const playerId = await connectPromise;

      const messagePromise = new Promise<ServerMessage>((resolve) => {
        client.on('message', (data) => {
          resolve(JSON.parse(data.toString()));
        });
      });

      server.sendError(playerId, 'Test error message');

      const receivedMessage = await messagePromise;
      
      expect(receivedMessage.type).toBe('ERROR');
      expect((receivedMessage as any).message).toBe('Test error message');

      client.close();
    });

    it('should handle invalid message format', async () => {
      const client = new WebSocket(`ws://localhost:${TEST_PORT}`);
      
      await new Promise<void>((resolve) => {
        client.on('open', () => resolve());
      });

      // Wait for connection
      await new Promise(resolve => setTimeout(resolve, 100));

      const messagePromise = new Promise<ServerMessage>((resolve) => {
        client.on('message', (data) => {
          resolve(JSON.parse(data.toString()));
        });
      });

      // Send invalid JSON
      client.send('invalid json {');

      const errorMessage = await messagePromise;
      
      expect(errorMessage.type).toBe('ERROR');
      // The error message should contain information about the parse error
      expect((errorMessage as any).message).toContain('Unexpected token');

      client.close();
    });

    it('should return false when sending to disconnected client', async () => {
      const connectPromise = new Promise<string>((resolve) => {
        server.onConnect((playerId) => {
          resolve(playerId);
        });
      });

      const client = new WebSocket(`ws://localhost:${TEST_PORT}`);
      
      await new Promise<void>((resolve) => {
        client.on('open', () => resolve());
      });

      const playerId = await connectPromise;

      client.close();

      // Wait for disconnection to be processed
      await new Promise(resolve => setTimeout(resolve, 100));

      const testMessage: ServerMessage = {
        type: 'ERROR',
        message: 'Test'
      };

      const result = server.sendToClient(playerId, testMessage);
      expect(result).toBe(false);
    });
  });

  describe('Heartbeat Mechanism', () => {
    it('should start and stop heartbeat', () => {
      server.startHeartbeat();
      // Heartbeat is running (no error thrown)
      
      server.stopHeartbeat();
      // Heartbeat is stopped (no error thrown)
      
      expect(true).toBe(true);
    });
  });

  describe('Server Lifecycle', () => {
    it('should close server gracefully', async () => {
      const client = new WebSocket(`ws://localhost:${TEST_PORT}`);
      
      await new Promise<void>((resolve) => {
        client.on('open', () => resolve());
      });

      // Wait for connection to be processed
      await new Promise(resolve => setTimeout(resolve, 100));

      expect(server.getClientCount()).toBe(1);

      await server.close();

      expect(server.getClientCount()).toBe(0);
      
      // Create a new server for afterEach to close
      server = new WebSocketServer({ port: TEST_PORT });
    });
  });
});
