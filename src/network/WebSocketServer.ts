/**
 * WebSocket server for real-time communication
 * 
 * Handles client connections, message serialization/deserialization,
 * and routing of game commands between clients and the game server.
 * 
 * Validates: Requirements 12.1, 12.2
 */

import { WebSocketServer as WSServer, WebSocket } from 'ws';
import { ClientMessage, ServerMessage } from '../types/commands.js';
import { PlayerId } from '../types/common.js';

/**
 * Server error codes
 */
export enum ServerErrorCode {
  MESSAGE_PARSE_ERROR = 'MESSAGE_PARSE_ERROR',
  INVALID_MESSAGE = 'INVALID_MESSAGE',
  PLAYER_NOT_FOUND = 'PLAYER_NOT_FOUND',
  SEND_FAILED = 'SEND_FAILED',
  SERVER_ERROR = 'SERVER_ERROR'
}

/**
 * Client connection information
 */
export interface ClientConnection {
  playerId: PlayerId;
  socket: WebSocket;
  isAlive: boolean;
  connectedAt: number;
  lastMessageAt: number;
}

/**
 * WebSocket server configuration
 */
export interface WebSocketServerConfig {
  port: number;
  heartbeatInterval?: number; // milliseconds
}

/**
 * Message handler callback type
 */
export type MessageHandler = (playerId: PlayerId, message: ClientMessage) => void;

/**
 * Connection handler callback type
 */
export type ConnectionHandler = (playerId: PlayerId) => void;

/**
 * WebSocket server for real-time game communication
 */
export class WebSocketServer {
  private wss: WSServer;
  private clients: Map<PlayerId, ClientConnection>;
  private messageHandler?: MessageHandler;
  private connectHandler?: ConnectionHandler;
  private disconnectHandler?: ConnectionHandler;
  private heartbeatInterval: NodeJS.Timeout | null;
  private config: WebSocketServerConfig;

  constructor(config: WebSocketServerConfig) {
    this.config = config;
    this.wss = new WSServer({ port: config.port });
    this.clients = new Map();
    this.heartbeatInterval = null;

    this.setupServer();
  }

  /**
   * Set up WebSocket server event handlers
   */
  private setupServer(): void {
    this.wss.on('connection', (socket: WebSocket) => {
      this.handleConnection(socket);
    });

    this.wss.on('error', (error: Error) => {
      console.error('WebSocket server error:', error);
    });
  }

  /**
   * Handle new client connection
   */
  private handleConnection(socket: WebSocket): void {
    // Generate temporary player ID until authentication
    const playerId = this.generatePlayerId();
    const now = Date.now();
    
    const connection: ClientConnection = {
      playerId,
      socket,
      isAlive: true,
      connectedAt: now,
      lastMessageAt: now
    };

    this.clients.set(playerId, connection);

    // Set up socket event handlers
    socket.on('message', (data: Buffer) => {
      this.handleMessage(playerId, data);
    });

    socket.on('close', () => {
      this.handleDisconnection(playerId);
    });

    socket.on('error', (error: Error) => {
      console.error(`Socket error for player ${playerId}:`, error);
      this.sendError(playerId, `Socket error: ${error.message}`, ServerErrorCode.SERVER_ERROR);
    });

    socket.on('pong', () => {
      connection.isAlive = true;
    });

    // Notify connection handler
    if (this.connectHandler) {
      this.connectHandler(playerId);
    }
  }

  /**
   * Handle incoming message from client
   */
  private handleMessage(playerId: PlayerId, data: Buffer): void {
    const connection = this.clients.get(playerId);
    if (connection) {
      connection.lastMessageAt = Date.now();
    }

    try {
      const message = this.deserializeMessage(data);
      
      if (this.messageHandler) {
        this.messageHandler(playerId, message);
      }
    } catch (error) {
      console.error(`Failed to process message from ${playerId}:`, error);
      const errorMessage = error instanceof Error ? error.message : 'Invalid message format';
      this.sendError(playerId, errorMessage, ServerErrorCode.MESSAGE_PARSE_ERROR);
    }
  }

  /**
   * Handle client disconnection
   */
  private handleDisconnection(playerId: PlayerId): void {
    this.clients.delete(playerId);
    
    if (this.disconnectHandler) {
      this.disconnectHandler(playerId);
    }
  }

  /**
   * Deserialize incoming message from client
   */
  private deserializeMessage(data: Buffer): ClientMessage {
    const text = data.toString('utf-8');
    const parsed = JSON.parse(text);
    
    // Validate message structure
    if (!parsed || typeof parsed.type !== 'string') {
      throw new Error('Invalid message structure');
    }

    return parsed as ClientMessage;
  }

  /**
   * Serialize outgoing message to client
   */
  private serializeMessage(message: ServerMessage): string {
    return JSON.stringify(message);
  }

  /**
   * Send message to specific client
   */
  public sendToClient(playerId: PlayerId, message: ServerMessage): boolean {
    const connection = this.clients.get(playerId);
    
    if (!connection) {
      console.warn(`Cannot send message: player ${playerId} not found`);
      return false;
    }

    if (connection.socket.readyState !== WebSocket.OPEN) {
      console.warn(`Cannot send message: socket for ${playerId} is not open (state: ${connection.socket.readyState})`);
      return false;
    }

    try {
      const serialized = this.serializeMessage(message);
      connection.socket.send(serialized);
      return true;
    } catch (error) {
      console.error(`Failed to send message to ${playerId}:`, error);
      return false;
    }
  }

  /**
   * Send error message to client
   */
  public sendError(playerId: PlayerId, errorMessage: string, errorCode?: ServerErrorCode): boolean {
    const fullMessage = errorCode ? `[${errorCode}] ${errorMessage}` : errorMessage;
    return this.sendToClient(playerId, {
      type: 'ERROR',
      message: fullMessage
    });
  }

  /**
   * Broadcast message to all connected clients
   */
  public broadcast(message: ServerMessage): void {
    const serialized = this.serializeMessage(message);
    
    this.clients.forEach((connection) => {
      if (connection.socket.readyState === WebSocket.OPEN) {
        connection.socket.send(serialized);
      }
    });
  }

  /**
   * Broadcast message to specific clients
   */
  public broadcastToPlayers(playerIds: PlayerId[], message: ServerMessage): void {
    const serialized = this.serializeMessage(message);
    const failedPlayers: PlayerId[] = [];
    
    playerIds.forEach((playerId) => {
      const connection = this.clients.get(playerId);
      if (connection && connection.socket.readyState === WebSocket.OPEN) {
        try {
          connection.socket.send(serialized);
        } catch (error) {
          console.error(`Failed to send to ${playerId}:`, error);
          failedPlayers.push(playerId);
        }
      } else {
        failedPlayers.push(playerId);
      }
    });

    if (failedPlayers.length > 0) {
      console.warn(`Failed to broadcast to ${failedPlayers.length} players:`, failedPlayers);
    }
  }

  /**
   * Set message handler callback
   */
  public onMessage(handler: MessageHandler): void {
    this.messageHandler = handler;
  }

  /**
   * Set connection handler callback
   */
  public onConnect(handler: ConnectionHandler): void {
    this.connectHandler = handler;
  }

  /**
   * Set disconnection handler callback
   */
  public onDisconnect(handler: ConnectionHandler): void {
    this.disconnectHandler = handler;
  }

  /**
   * Start heartbeat mechanism to detect dead connections
   */
  public startHeartbeat(): void {
    const interval = this.config.heartbeatInterval || 30000; // Default 30 seconds
    
    this.heartbeatInterval = setInterval(() => {
      this.clients.forEach((connection, playerId) => {
        if (!connection.isAlive) {
          // Connection is dead, terminate it
          connection.socket.terminate();
          this.clients.delete(playerId);
          
          if (this.disconnectHandler) {
            this.disconnectHandler(playerId);
          }
          return;
        }

        // Mark as not alive and send ping
        connection.isAlive = false;
        connection.socket.ping();
      });
    }, interval);
  }

  /**
   * Stop heartbeat mechanism
   */
  public stopHeartbeat(): void {
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval);
      this.heartbeatInterval = null;
    }
  }

  /**
   * Get connected client count
   */
  public getClientCount(): number {
    return this.clients.size;
  }

  /**
   * Check if client is connected
   */
  public isClientConnected(playerId: PlayerId): boolean {
    const connection = this.clients.get(playerId);
    return connection !== undefined && connection.socket.readyState === WebSocket.OPEN;
  }

  /**
   * Get all connected player IDs
   */
  public getConnectedPlayers(): PlayerId[] {
    return Array.from(this.clients.keys());
  }

  /**
   * Disconnect a specific client
   */
  public disconnectClient(playerId: PlayerId): void {
    const connection = this.clients.get(playerId);
    
    if (connection) {
      connection.socket.close();
      this.clients.delete(playerId);
    }
  }

  /**
   * Close the WebSocket server
   */
  public close(): Promise<void> {
    return new Promise((resolve, reject) => {
      this.stopHeartbeat();
      
      // Close all client connections
      this.clients.forEach((connection) => {
        connection.socket.close();
      });
      
      this.clients.clear();

      // Close the server
      this.wss.close((error) => {
        if (error) {
          reject(error);
        } else {
          resolve();
        }
      });
    });
  }

  /**
   * Generate unique player ID
   */
  private generatePlayerId(): PlayerId {
    return `player_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
  }
}
