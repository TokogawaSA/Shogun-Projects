import crypto from 'node:crypto';
import type { Server } from 'node:http';
import express from 'express';
import jwt from 'jsonwebtoken';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import app from '../src/app.js';
import { prisma } from '../src/config/db.js';
import { disconnectRedis } from '../src/config/redis.js';
import { JWT_SECRET } from '../src/middleware/auth.js';
import {
  createIdempotencyMiddleware,
  clearLocalIdempotencyStore,
  type IdempotencyRedisStore,
} from '../src/middleware/idempotencyMiddleware.js';

describe('Phase 2 – Redis Idempotency Middleware & Replay Protection', () => {
  const suffix = crypto.randomUUID().slice(0, 8);
  const tenantId = `tenant-idem-za-${suffix}`;
  const userEmail = `engineer-${suffix}@shogun-field.co.za`;

  let server: Server;
  let baseUrl = '';
  let authToken = '';
  let projectId = '';
  let taskId = '';

  beforeAll(async () => {
    clearLocalIdempotencyStore();

    await prisma.tenant.create({
      data: {
        id: tenantId,
        name: 'Johannesburg Field Engineering (Pty) Ltd',
      },
    });

    const user = await prisma.user.create({
      data: {
        tenantId,
        email: userEmail,
        passwordHash: 'hashed_unused_for_idem_test',
        displayName: 'Field Engineer',
        role: 'developer',
        isTenantAdmin: false,
      },
    });

    const project = await prisma.project.create({
      data: {
        tenantId,
        title: 'Sandton Substation Upgrade',
        code: 'SSU-09',
        ownerId: user.id,
      },
    });
    projectId = project.id;

    const task = await prisma.task.create({
      data: {
        tenantId,
        projectId,
        creatorId: user.id,
        title: 'Inspect 132kV Switchgear Trench',
        status: 'in_progress',
        priority: 'high',
      },
    });
    taskId = task.id;

    authToken = jwt.sign(
      {
        userId: user.id,
        tenantId,
        email: user.email,
        role: user.role,
        isTenantAdmin: false,
      },
      JWT_SECRET,
      { expiresIn: '1h' }
    );

    server = app.listen(0);
    const addr = server.address();
    const port = typeof addr === 'object' && addr ? addr.port : 0;
    baseUrl = `http://127.0.0.1:${port}`;
  }, 60000);

  afterAll(async () => {
    try {
      if (server) {
        await new Promise<void>((resolve) => server.close(() => resolve()));
      }
      await prisma.timeLog.deleteMany({ where: { taskId } });
      await prisma.task.deleteMany({ where: { tenantId } });
      await prisma.project.deleteMany({ where: { tenantId } });
      await prisma.user.deleteMany({ where: { tenantId } });
      await prisma.tenant.deleteMany({ where: { id: tenantId } });
    } finally {
      await disconnectRedis();
      await prisma.$disconnect();
    }
  }, 30000);

  it('replaying POST /api/v1/timelogs twice with the same Idempotency-Key creates only 1 TimeLog database record and returns the cached response', async () => {
    const idempotencyKey = crypto.randomUUID();
    const clientTimestamp = new Date().toISOString();
    const payload = {
      taskId,
      projectId,
      hoursLogged: 3.5,
      description: 'Offline site inspection hours logged during mobile hotspot reconnect',
      isBillable: true,
      hourlyRate: 950,
    };

    const headers = {
      Authorization: `Bearer ${authToken}`,
      'Content-Type': 'application/json',
      'Idempotency-Key': idempotencyKey,
      'X-Client-Timestamp': clientTimestamp,
    };

    // 1. First request creates the TimeLog record
    const firstRes = await fetch(`${baseUrl}/api/v1/timelogs`, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    });

    expect(firstRes.status).toBe(201);
    const firstBody = (await firstRes.json()) as any;
    expect(firstBody.timeLog?.id).toBeTruthy();
    expect(Number(firstBody.timeLog?.hoursLogged)).toBe(3.5);

    // 2. Second identical replay with the SAME Idempotency-Key returns cached response without creating a duplicate
    const secondRes = await fetch(`${baseUrl}/api/v1/timelogs`, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    });

    expect(secondRes.status).toBe(201);
    expect(secondRes.headers.get('x-idempotency-replayed')).toBe('true');
    const secondBody = (await secondRes.json()) as any;
    expect(secondBody.timeLog?.id).toBe(firstBody.timeLog.id);

    // 3. Assert PostgreSQL contains strictly 1 TimeLog record for this task
    const count = await prisma.timeLog.count({ where: { taskId } });
    expect(count).toBe(1);
  });

  it('returns HTTP 409 Conflict with Retry-After: 2 when an in-flight SETNX lock is already held for the same Idempotency-Key', async () => {
    const storeMap = new Map<string, string>();
    const mockRedis: IdempotencyRedisStore = {
      get: async (key: string) => storeMap.get(key) ?? null,
      set: async (key: string, value: string, ...args: any[]) => {
        const isNx = args.includes('NX');
        if (isNx && storeMap.has(key)) {
          return null; // Lock already held
        }
        storeMap.set(key, value);
        return 'OK';
      },
      del: async (key: string) => {
        storeMap.delete(key);
        return 1;
      },
    };

    const miniApp = express();
    miniApp.use(express.json());
    miniApp.use((req, _res, next) => {
      req.tenantId = 'tenant-lock-test';
      next();
    });
    miniApp.use(createIdempotencyMiddleware({ redisStore: mockRedis }));

    let releaseFirstRequest: () => void = () => {};
    const firstRequestGate = new Promise<void>((resolve) => {
      releaseFirstRequest = resolve;
    });

    miniApp.post('/slow-mutation', async (_req, res) => {
      await firstRequestGate;
      res.status(201).json({ ok: true });
    });

    const miniServer = miniApp.listen(0);
    const addr = miniServer.address();
    const port = typeof addr === 'object' && addr ? addr.port : 0;
    const miniUrl = `http://127.0.0.1:${port}/slow-mutation`;
    const key = crypto.randomUUID();

    try {
      // Launch first request (holds SETNX lock until gate opens)
      const firstPromise = fetch(miniUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': key,
        },
        body: JSON.stringify({ step: 1 }),
      });

      // Give event loop a moment so first request acquires the lock
      await new Promise((r) => setTimeout(r, 50));

      // Concurrent second request with same Idempotency-Key must receive 409 Conflict + Retry-After: 2
      const secondRes = await fetch(miniUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': key,
        },
        body: JSON.stringify({ step: 1 }),
      });

      expect(secondRes.status).toBe(409);
      expect(secondRes.headers.get('retry-after')).toBe('2');

      // Release first request so it completes cleanly
      releaseFirstRequest();
      const firstRes = await firstPromise;
      expect(firstRes.status).toBe(201);
    } finally {
      releaseFirstRequest();
      await new Promise<void>((resolve) => miniServer.close(() => resolve()));
    }
  });
});
