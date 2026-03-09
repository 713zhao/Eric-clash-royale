/**
 * Network layer exports
 * 
 * Provides WebSocket server for real-time communication
 */

export { WebSocketServer } from './WebSocketServer.js';
export type {
  ClientConnection,
  WebSocketServerConfig,
  MessageHandler,
  ConnectionHandler
} from './WebSocketServer.js';
