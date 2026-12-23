import { env } from './config/env.js';
import app from './app.js';
import { prisma } from './config/db.js';
import { disconnectRedis } from './config/redis.js';
import { closeQueues } from './queues/index.js';
import { startWorkers, stopWorkers } from './workers/index.js';
import { initSocketServer, closeSocketServer } from './socket.js';
import { logError, logInfo, logWarn } from './infra/logger.js';

const PORT = env.PORT;
const SHUTDOWN_TIMEOUT_MS = 10_000;

const runWorkersInProcess =
  process.env.RUN_WORKERS_IN_PROCESS !== undefined
    ? env.RUN_WORKERS_IN_PROCESS
    : process.env.ENABLE_WORKERS !== 'false';

export const server = app.listen(PORT, () => {
  logInfo('ShogunServer', 'Unified HCode service started', {
    port: PORT,
    timezone: env.DEFAULT_TIMEZONE,
    workers: runWorkersInProcess ? 'in-process' : 'disabled',
    workerConcurrency: runWorkersInProcess ? env.WORKER_CONCURRENCY : 0,
    version: env.APP_VERSION || env.GIT_SHA || '1.0.0',
  });

  try {
    initSocketServer(server);
  } catch (err: any) {
    logWarn('ShogunServer', 'Socket.io gateway initialization warning', { error: err?.message });
  }

  if (runWorkersInProcess) {
    try {
      startWorkers({ concurrency: env.WORKER_CONCURRENCY });
    } catch (err: any) {
      logWarn('ShogunServer', 'BullMQ workers not started (Redis may be offline)', {
        error: err?.message,
      });
    }
  }
});

let isShuttingDown = false;

export async function gracefulShutdown(signal: string): Promise<void> {
  if (isShuttingDown) {
    return;
  }
  isShuttingDown = true;

  logInfo('ShogunServer', `Received ${signal}. Starting graceful shutdown.`);

  const forceExitTimer = setTimeout(() => {
    logError('ShogunServer', 'Graceful shutdown exceeded timeout. Forcing exit.', {
      timeoutMs: SHUTDOWN_TIMEOUT_MS,
    });
    process.exit(1);
  }, SHUTDOWN_TIMEOUT_MS);
  forceExitTimer.unref();

  try {
    // 1. Stop accepting new HTTP & Socket.io connections
    const httpClosePromise = new Promise<void>((resolve) => {
      server.close(() => resolve());
      if (typeof server.closeIdleConnections === 'function') {
        server.closeIdleConnections();
      }
    });

    await Promise.allSettled([closeSocketServer(), httpClosePromise]);

    // 2. Pause and close active BullMQ workers and queues
    await Promise.allSettled([stopWorkers(), closeQueues()]);

    // 3. Disconnect Prisma & Redis cleanly
    await Promise.allSettled([prisma.$disconnect(), disconnectRedis()]);

    clearTimeout(forceExitTimer);
    logInfo('ShogunServer', 'Clean shutdown complete. Process exiting.');
    process.exit(0);
  } catch (err: any) {
    clearTimeout(forceExitTimer);
    logError('ShogunServer', 'Error during graceful shutdown', { error: err?.message || String(err) });
    process.exit(1);
  }
}

process.on('SIGTERM', () => {
  void gracefulShutdown('SIGTERM');
});
process.on('SIGINT', () => {
  void gracefulShutdown('SIGINT');
});

export default app;
