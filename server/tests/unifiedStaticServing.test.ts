import { describe, it, expect, beforeAll, afterAll, afterEach, vi } from 'vitest';
import type { Server } from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createApp } from '../src/app.js';
import { prisma } from '../src/config/db.js';
import { ensureDatabaseConnectionLimit, parseEnv } from '../src/config/env.js';

describe('Unified Single-Service HCode Static & API Serving', () => {
  let tempDistDir: string;
  let server: Server;
  let baseUrl: string;

  beforeAll(async () => {
    tempDistDir = fs.mkdtempSync(path.join(os.tmpdir(), 'shogun-hcode-dist-'));
    fs.mkdirSync(path.join(tempDistDir, 'assets'), { recursive: true });

    fs.writeFileSync(
      path.join(tempDistDir, 'index.html'),
      '<!doctype html><html><body><div id="root">Shogun SPA</div></body></html>',
      'utf8'
    );
    fs.writeFileSync(
      path.join(tempDistDir, 'sw.js'),
      "self.addEventListener('fetch', () => {});",
      'utf8'
    );
    fs.writeFileSync(
      path.join(tempDistDir, 'manifest.webmanifest'),
      JSON.stringify({ name: 'Shogun Projects', short_name: 'Shogun' }),
      'utf8'
    );
    fs.writeFileSync(
      path.join(tempDistDir, 'assets', 'index-abc123.js'),
      "console.log('shogun');",
      'utf8'
    );

    const unifiedApp = createApp({ clientDistPath: tempDistDir });
    server = unifiedApp.listen(0);
    await new Promise<void>((resolve) => server.once('listening', () => resolve()));

    const address = server.address();
    const port = typeof address === 'object' && address ? address.port : 0;
    baseUrl = `http://127.0.0.1:${port}`;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    fs.rmSync(tempDistDir, { recursive: true, force: true });
  });

  it('serves GET /api/v1/health/residency as JSON 200 OK', async () => {
    vi.spyOn(prisma, '$queryRaw').mockResolvedValue([{ ssl: true }] as any);

    const res = await fetch(`${baseUrl}/api/v1/health/residency`);
    const body = (await res.json()) as any;

    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('application/json');
    expect(body.status).toBeDefined();
    expect(body.region).toBeDefined();
    expect(body.popiaCompliance).toBeDefined();
  });

  it('serves SPA index.html with no-cache headers for deep-link route GET /projects/PRJ-0001', async () => {
    const res = await fetch(`${baseUrl}/projects/PRJ-0001`);
    const html = await res.text();

    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('text/html');
    expect(html).toContain('Shogun SPA');
    expect(res.headers.get('cache-control')).toBe('no-cache, no-store, must-revalidate');
  });

  it('serves GET /sw.js and GET /manifest.webmanifest with Cache-Control: no-cache, no-store, must-revalidate', async () => {
    const swRes = await fetch(`${baseUrl}/sw.js`);
    expect(swRes.status).toBe(200);
    expect(swRes.headers.get('cache-control')).toBe('no-cache, no-store, must-revalidate');

    const manifestRes = await fetch(`${baseUrl}/manifest.webmanifest`);
    expect(manifestRes.status).toBe(200);
    expect(manifestRes.headers.get('cache-control')).toBe('no-cache, no-store, must-revalidate');
  });

  it('serves hashed /assets/* files with 1y immutable caching', async () => {
    const res = await fetch(`${baseUrl}/assets/index-abc123.js`);
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toContain('max-age=31536000');
    expect(res.headers.get('cache-control')).toContain('immutable');
  });

  it('returns 404 JSON (not HTML) for missing static assets and unknown /api/* routes', async () => {
    for (const missingPath of [
      '/assets/missing.js',
      '/missing.css',
      '/bundle.js.map',
      '/api/v1/nonexistent-route',
    ]) {
      const res = await fetch(`${baseUrl}${missingPath}`);
      expect(res.status).toBe(404);
      expect(res.headers.get('content-type')).toContain('application/json');
      const body = (await res.json()) as any;
      expect(body.error).toBe('Endpoint not found.');
    }
  });

  it('allows same-origin and configured APP_URL origins while rejecting unknown origins in production', async () => {
    vi.spyOn(prisma, '$queryRaw').mockResolvedValue([{ ssl: true }] as any);
    vi.spyOn(console, 'error').mockImplementation(() => {});

    const prodApp = createApp({
      clientDistPath: tempDistDir,
      env: {
        ...process.env,
        NODE_ENV: 'production',
        APP_URL: 'https://app.shogun.co.za',
        CORS_ORIGIN: '',
        CLIENT_ORIGIN: '',
      },
    });

    const prodServer = prodApp.listen(0);
    await new Promise<void>((resolve) => prodServer.once('listening', () => resolve()));
    const address = prodServer.address();
    const prodPort = typeof address === 'object' && address ? address.port : 0;
    const prodUrl = `http://127.0.0.1:${prodPort}`;

    try {
      // Same-origin request matches Host header
      const sameOriginRes = await fetch(`${prodUrl}/api/v1/health/residency`, {
        headers: { Origin: prodUrl },
      });
      expect(sameOriginRes.status).toBe(200);
      expect(sameOriginRes.headers.get('access-control-allow-origin')).toBe(prodUrl);

      // Configured APP_URL custom domain
      const appUrlRes = await fetch(`${prodUrl}/api/v1/health/residency`, {
        headers: { Origin: 'https://app.shogun.co.za' },
      });
      expect(appUrlRes.status).toBe(200);
      expect(appUrlRes.headers.get('access-control-allow-origin')).toBe(
        'https://app.shogun.co.za'
      );

      // Unauthorized cross-origin request rejected
      const badOriginRes = await fetch(`${prodUrl}/api/v1/health/residency`, {
        headers: { Origin: 'https://evil.example.com' },
      });
      expect(badOriginRes.status).toBe(500);
    } finally {
      await new Promise<void>((resolve) => prodServer.close(() => resolve()));
    }
  });

  it('appends connection_limit=10 to DATABASE_URL when missing and preserves explicit limits', () => {
    expect(
      ensureDatabaseConnectionLimit('postgresql://user:pass@pg.hcode.co.za:5432/shogun')
    ).toBe('postgresql://user:pass@pg.hcode.co.za:5432/shogun?connection_limit=10');

    expect(
      ensureDatabaseConnectionLimit(
        'postgresql://user:pass@pg.hcode.co.za:5432/shogun?schema=public'
      )
    ).toBe(
      'postgresql://user:pass@pg.hcode.co.za:5432/shogun?schema=public&connection_limit=10'
    );

    const parsedDefault = parseEnv({
      DATABASE_URL: 'postgresql://user:pass@pg.hcode.co.za:5432/shogun?sslmode=require',
    });
    expect(parsedDefault.DATABASE_URL).toBe(
      'postgresql://user:pass@pg.hcode.co.za:5432/shogun?sslmode=require&connection_limit=10'
    );
    expect(parsedDefault.RUN_WORKERS_IN_PROCESS).toBe(true);
    expect(parsedDefault.WORKER_CONCURRENCY).toBe(2);

    const parsedExplicit = parseEnv({
      DATABASE_URL:
        'postgresql://user:pass@pg.hcode.co.za:5432/shogun?connection_limit=25&sslmode=require',
      RUN_WORKERS_IN_PROCESS: 'false',
    });
    expect(parsedExplicit.DATABASE_URL).toBe(
      'postgresql://user:pass@pg.hcode.co.za:5432/shogun?connection_limit=25&sslmode=require'
    );
    expect(parsedExplicit.RUN_WORKERS_IN_PROCESS).toBe(false);
  });
});
