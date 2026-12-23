import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const serverDir = path.resolve(__dirname, '..');
const rootDir = path.resolve(serverDir, '..');

function parseEnvTemplate(filePath: string): Record<string, string> {
  const map: Record<string, string> = {};
  const content = fs.readFileSync(filePath, 'utf8');
  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIndex = trimmed.indexOf('=');
    if (eqIndex === -1) continue;
    const key = trimmed.slice(0, eqIndex).trim();
    const val = trimmed.slice(eqIndex + 1).trim();
    map[key] = val;
  }
  return map;
}

describe('Stage 2 – Deployment Scope Alignment (HCode, Docker Compose, cPanel)', () => {
  it('structures Dockerfile so migrator retains pinned Prisma CLI before pruner strips devDependencies', () => {
    const dockerfile = fs.readFileSync(path.join(rootDir, 'Dockerfile'), 'utf8');
    const builderIdx = dockerfile.indexOf('AS builder');
    const migratorIdx = dockerfile.indexOf('AS migrator');
    const prunerIdx = dockerfile.indexOf('AS pruner');
    const runnerIdx = dockerfile.indexOf('AS runner');

    expect(builderIdx).toBeGreaterThan(-1);
    expect(migratorIdx).toBeGreaterThan(builderIdx);
    expect(prunerIdx).toBeGreaterThan(migratorIdx);
    expect(runnerIdx).toBeGreaterThan(prunerIdx);

    const builderSection = dockerfile.slice(builderIdx, migratorIdx);
    expect(builderSection).not.toContain('npm prune');

    const migratorSection = dockerfile.slice(migratorIdx, prunerIdx);
    expect(migratorSection).toContain('./node_modules/.bin/prisma');
    expect(migratorSection).toContain('migrate');
    expect(migratorSection).toContain('deploy');

    const runnerSection = dockerfile.slice(runnerIdx);
    expect(runnerSection).toContain('--from=pruner');
    expect(runnerSection).toContain('USER node');
    expect(runnerSection).toContain('HEALTHCHECK');
    expect(runnerSection).toContain('APP_VERSION');
    expect(runnerSection).toContain('GIT_SHA');
  });

  it('aligns docker-compose.sa.yml with migrator profile and explicit VPC TLS guardrail', () => {
    const compose = fs.readFileSync(path.join(rootDir, 'docker-compose.sa.yml'), 'utf8');
    expect(compose).toContain('profiles: ["migrate"]');
    expect(compose).toContain('target: migrator');
    expect(compose).toContain('ALLOW_INSECURE_INTERNAL_VPC');
    expect(compose).toContain('MASTER_ENCRYPTION_KEY');
    expect(compose).toContain('APP_VERSION');
  });

  it('hardens legacy cPanel entrypoint (server/server.js) with safe worker startup and bounded shutdown', () => {
    const serverJs = fs.readFileSync(path.join(serverDir, 'server.js'), 'utf8');
    expect(serverJs).not.toContain('startWorkers().catch');
    expect(serverJs).toContain('closeSocketServer');
    expect(serverJs).toContain('stopWorkers');
    expect(serverJs).toContain('closeQueues');
    expect(serverJs).toContain('disconnectDatabase');
    expect(serverJs).toContain('disconnectRedis');
    expect(serverJs).toContain('RUN_WORKERS_IN_PROCESS');
  });

  it('modernizes server/scripts/migrate.js to use versioned prisma migrate deploy (not db push)', () => {
    const migrateJs = fs.readFileSync(path.join(serverDir, 'scripts', 'migrate.js'), 'utf8');
    expect(migrateJs).toContain('migrate deploy');
    expect(migrateJs).not.toContain('db push');
  });

  it('maintains parity and >= 32-char secret placeholders across HCode and cPanel env templates', () => {
    const requiredKeys = [
      'APP_URL',
      'MASTER_ENCRYPTION_KEY',
      'JWT_SECRET',
      'CRON_SECRET',
      'ALLOW_INSECURE_INTERNAL_VPC',
      'ALLOW_R2_S3_ENDPOINT',
      'SMTP_HOST',
    ];

    for (const file of ['.env.example', '.env.cpanel.example']) {
      const envMap = parseEnvTemplate(path.join(serverDir, file));
      for (const key of requiredKeys) {
        expect(key in envMap, `${file} missing ${key}`).toBe(true);
      }
      expect(envMap.JWT_SECRET.length).toBeGreaterThanOrEqual(32);
      expect(envMap.CRON_SECRET.length).toBeGreaterThanOrEqual(32);
    }
  });

  it('hardens Apache .htaccess with secret blocking, HTTPS/HSTS, SPA fallback, and sw.js no-cache', () => {
    const htaccess = fs.readFileSync(path.join(rootDir, 'public', '.htaccess'), 'utf8');
    expect(htaccess).toContain('Strict-Transport-Security');
    expect(htaccess).toContain('\\.env');
    expect(htaccess).toContain('\\.map$');
    expect(htaccess).toContain('\\.git');
    expect(htaccess).toContain('RewriteRule . /index.html [L]');
    expect(htaccess).toContain('sw\\.js|manifest\\.webmanifest');
    expect(htaccess).toContain('no-cache, no-store, must-revalidate');
  });
});
