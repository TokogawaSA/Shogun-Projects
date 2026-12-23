import { Worker } from 'bullmq';
import { createWorkflowWorker } from './workflowWorker.js';
import { createHealthCheckWorker } from './healthCheckWorker.js';
import { createEmailWorker } from './emailWorker.js';
import { createSocialAnalysisWorker } from './socialWorker.js';
import { createPopiaRetentionWorker } from './popiaWorker.js';
import { createBbbeeExpiryWorker } from './bbbeeExpiryWorker.js';
import { createAccountingSyncWorker } from './accountingSyncWorker.js';
import {
  createEcommerceSyncWorker,
  createEcommerceReconcileWorker,
} from './ecommerceSyncWorker.js';
import { createEmailSyncWorker } from './emailSyncWorker.js';
import { createWhatsAppWorker } from './whatsappWorker.js';

export interface StartWorkersOptions {
  concurrency?: number;
}

export interface RunningWorkers {
  workflowWorker: Worker;
  healthCheckWorker: Worker;
  emailWorker: Worker;
  socialWorker: Worker;
  popiaRetentionWorker: Worker;
  bbbeeExpiryWorker: Worker;
  accountingSyncWorker: Worker;
  ecommerceSyncWorker: Worker;
  ecommerceReconcileWorker: Worker;
  emailSyncWorker: Worker;
  whatsappWorker: Worker;
}

let activeWorkers: RunningWorkers | null = null;

/**
 * Initialize and start all background BullMQ workers with bounded concurrency
 */
export function startWorkers(options: StartWorkersOptions = {}): RunningWorkers {
  if (activeWorkers) {
    return activeWorkers;
  }

  const maxConcurrency = Math.max(1, options.concurrency ?? 2);
  console.log(
    `🚀 [BullMQ Workers] Initializing background queue consumers (max concurrency=${maxConcurrency})...`
  );

  const workflowWorker = createWorkflowWorker(maxConcurrency);
  const healthCheckWorker = createHealthCheckWorker(Math.min(2, maxConcurrency));
  const emailWorker = createEmailWorker(maxConcurrency);
  const socialWorker = createSocialAnalysisWorker(maxConcurrency);
  const popiaRetentionWorker = createPopiaRetentionWorker(1);
  const bbbeeExpiryWorker = createBbbeeExpiryWorker(1);
  const accountingSyncWorker = createAccountingSyncWorker(Math.min(2, maxConcurrency));
  const ecommerceSyncWorker = createEcommerceSyncWorker(maxConcurrency);
  const ecommerceReconcileWorker = createEcommerceReconcileWorker(1);
  const emailSyncWorker = createEmailSyncWorker(maxConcurrency);
  const whatsappWorker = createWhatsAppWorker(maxConcurrency);

  activeWorkers = {
    workflowWorker,
    healthCheckWorker,
    emailWorker,
    socialWorker,
    popiaRetentionWorker,
    bbbeeExpiryWorker,
    accountingSyncWorker,
    ecommerceSyncWorker,
    ecommerceReconcileWorker,
    emailSyncWorker,
    whatsappWorker,
  };

  console.log('✅ [BullMQ Workers] All queue workers active and listening for jobs.');
  return activeWorkers;
}

/**
 * Pause and gracefully close all active BullMQ workers
 */
export async function stopWorkers(): Promise<void> {
  if (!activeWorkers) {
    return;
  }

  const workers = Object.values(activeWorkers);
  activeWorkers = null;

  console.log('🛑 [BullMQ Workers] Pausing and closing worker instances...');
  // Pause first so workers stop fetching new jobs while in-flight jobs drain
  await Promise.allSettled(workers.map((worker) => worker.pause(true)));
  await Promise.allSettled(workers.map((worker) => worker.close()));

  console.log('✅ [BullMQ Workers] Worker connections terminated cleanly.');
}

export default startWorkers;
