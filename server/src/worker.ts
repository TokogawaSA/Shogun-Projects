import { env, bootResidencyAudit } from './config/env.js';
import { disconnectDatabase } from './config/db.js';
import { disconnectRedis } from './config/redis.js';
import { closeQueues } from './queues/index.js';
import { startWorkers, stopWorkers } from './workers/index.js';

console.log(
  `[Shogun SA Worker] Booting BullMQ background workers in region "${env.DATA_RESIDENCY_REGION}" (TZ=${env.DEFAULT_TIMEZONE}, POPIA Compliant=${bootResidencyAudit.compliant})`
);

startWorkers();

const handleShutdown = async (signal: string) => {
  console.log(`[Shogun SA Worker] Received ${signal}. Draining BullMQ workers and closing connections...`);
  await Promise.allSettled([stopWorkers(), closeQueues()]);
  await Promise.allSettled([disconnectRedis(), disconnectDatabase()]);

  console.log('[Shogun SA Worker] Clean shutdown complete.');
  process.exit(0);
};

process.on('SIGTERM', () => void handleShutdown('SIGTERM'));
process.on('SIGINT', () => void handleShutdown('SIGINT'));
