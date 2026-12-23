/**
 * cPanel Phusion Passenger Application Entry Point
 *
 * cPanel "Setup Node.js App" executes this root file to bootstrap the Express REST API.
 * Phusion Passenger dynamically injects process.env.PORT or passenger socket path.
 */

import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load environment configuration from .env if present
dotenv.config({ path: path.join(__dirname, '.env') });

console.log('🚀 [cPanel Phusion Passenger] Initializing Shogun Express API...');
console.log(`📡 [cPanel Environment] Node Version: ${process.version}, NODE_ENV: ${process.env.NODE_ENV || 'production'}`);
console.log(`🔌 [cPanel Port/Socket] Assigned PORT: ${process.env.PORT || '5000'}`);

// Import the compiled Express application and lifecycle helpers from dist
import app from './dist/app.js';
import { disconnectDatabase } from './dist/config/db.js';
import { disconnectRedis } from './dist/config/redis.js';
import { closeQueues } from './dist/queues/index.js';
import { initSocketServer, closeSocketServer } from './dist/socket.js';
import { startWorkers, stopWorkers } from './dist/workers/index.js';

const PORT = process.env.PORT || 5000;
const SHUTDOWN_TIMEOUT_MS = 10_000;

const runWorkersInProcess =
  process.env.RUN_WORKERS_IN_PROCESS !== undefined
    ? ['true', '1', 'yes', 'on'].includes(process.env.RUN_WORKERS_IN_PROCESS.trim().toLowerCase())
    : process.env.ENABLE_WORKERS !== 'false';
const workerConcurrency = Math.max(1, Number(process.env.WORKER_CONCURRENCY || 2));

// Bind HTTP server listener dynamically
const server = app.listen(PORT, () => {
  console.log(`✅ [Shogun Server] Multi-Tenant Express REST API active on port/socket: ${PORT}`);
  try {
    initSocketServer(server);
  } catch (err) {
    console.warn('[Shogun Server] Socket.io gateway initialization notice:', err?.message || err);
  }

  if (runWorkersInProcess) {
    try {
      startWorkers({ concurrency: workerConcurrency });
    } catch (err) {
      console.warn('[Shogun Server] BullMQ workers not started (Redis may be offline):', err?.message || err);
    }
  }
});

let isShuttingDown = false;

// Bounded graceful shutdown matching unified HCode entrypoint (server/src/index.ts)
const handleShutdown = async (signal) => {
  if (isShuttingDown) return;
  isShuttingDown = true;

  console.log(`\n🛑 [Shogun Server] Received ${signal}. Starting graceful shutdown...`);
  const forceExitTimer = setTimeout(() => {
    console.error(`[Shogun Server] Graceful shutdown exceeded ${SHUTDOWN_TIMEOUT_MS}ms timeout. Forcing exit.`);
    process.exit(1);
  }, SHUTDOWN_TIMEOUT_MS);
  forceExitTimer.unref();

  try {
    const httpClosePromise = new Promise((resolve) => {
      server.close(() => resolve());
      if (typeof server.closeIdleConnections === 'function') {
        server.closeIdleConnections();
      }
    });

    await Promise.allSettled([closeSocketServer(), httpClosePromise]);
    await Promise.allSettled([stopWorkers(), closeQueues()]);
    await Promise.allSettled([disconnectDatabase(), disconnectRedis()]);

    clearTimeout(forceExitTimer);
    console.log('🏁 [Shogun Server] Clean shutdown complete. Process finished.');
    process.exit(0);
  } catch (err) {
    clearTimeout(forceExitTimer);
    console.error('[Shogun Server] Error during graceful shutdown:', err?.message || err);
    process.exit(1);
  }
};

process.on('SIGTERM', () => {
  void handleShutdown('SIGTERM');
});
process.on('SIGINT', () => {
  void handleShutdown('SIGINT');
});

export default app;
