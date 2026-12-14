import { env } from './config/env.js';
import app from './app.js';
import { disconnectDatabase } from './config/db.js';
import { disconnectRedis } from './config/redis.js';
import { closeQueues } from './queues/index.js';
import { startWorkers, stopWorkers } from './workers/index.js';
import { initSocketServer, closeSocketServer } from './socket.js';

const PORT = env.PORT;

export const server = app.listen(PORT, () => {
  console.log(`[Shogun Server] Multi-Tenant Express REST API running on port ${PORT}`);

  try {
    initSocketServer(server);
  } catch (err: any) {
    console.warn('[Shogun Server] Socket.io gateway initialization warning:', err.message);
  }

  if (process.env.ENABLE_WORKERS !== 'false') {
    try {
      startWorkers();
    } catch (err: any) {
      console.warn('[Shogun Server] BullMQ workers not started (Redis may be offline):', err.message);
    }
  }
});

const handleShutdown = async (signal: string) => {
  console.log(`[Shogun Server] Received ${signal}. Gracefully closing server connections...`);
  await Promise.allSettled([stopWorkers(), closeQueues(), closeSocketServer()]);
  await disconnectRedis();

  server.close(async () => {
    await disconnectDatabase();
    console.log('[Shogun Server] Database & Redis pools disconnected. Process exiting.');
    process.exit(0);
  });
};

process.on('SIGTERM', () => void handleShutdown('SIGTERM'));
process.on('SIGINT', () => void handleShutdown('SIGINT'));

export default app;
