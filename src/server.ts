/**
 * Game server entry point
 * Run with: npx tsx src/server.ts
 */
import { GameServer } from './network/ServerExample.js';

const PORT = parseInt(process.env.PORT ?? '8080', 10);
const server = new GameServer(PORT);
server.start();

process.on('SIGINT',  async () => { await server.stop(); process.exit(0); });
process.on('SIGTERM', async () => { await server.stop(); process.exit(0); });
