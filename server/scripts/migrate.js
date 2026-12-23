/**
 * PostgreSQL Versioned Database Migration Runner (Pure Node.js — Zero `tsx` Dev Dependency)
 * Uses canonical `prisma migrate deploy` so all versioned schema & RLS migrations
 * (including crm_documents, WhatsApp, Email Exchange, Ecommerce, MCP, and dual CUID/UUID RLS)
 * stay identical across HOSTAFRICA HCode, Docker Compose, and cPanel deployments.
 *
 * Usage:
 *   node scripts/migrate.js
 */

import dotenv from 'dotenv';
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const serverDir = path.resolve(__dirname, '..');

dotenv.config({ path: path.join(serverDir, '.env') });

console.log('🔄 [PostgreSQL Database Migration] Starting Versioned Prisma Migration Deploy...');

let dbUrl = process.env.DIRECT_URL || process.env.DATABASE_URL;

if (!dbUrl && process.env.DB_USER && process.env.DB_NAME) {
  const host = process.env.DB_HOST || 'localhost';
  const port = process.env.DB_PORT || '5432';
  const user = encodeURIComponent(process.env.DB_USER);
  const pass = encodeURIComponent(process.env.DB_PASSWORD || '');
  const name = process.env.DB_NAME;
  const schema = process.env.DB_SCHEMA || 'public';
  dbUrl = `postgresql://${user}:${pass}@${host}:${port}/${name}?schema=${schema}&connection_limit=5`;
  process.env.DATABASE_URL = dbUrl;
}

if (!dbUrl) {
  console.error('❌ [Migration Error] DATABASE_URL or DB_USER/DB_NAME environment variables are not set.');
  process.exit(1);
}

const safeTarget = dbUrl.replace(/:([^:@]+)@/, ':****@');
console.log(`🔌 [Database Target] Connecting to: ${safeTarget}`);

const localPrismaBin = path.join(
  serverDir,
  'node_modules',
  '.bin',
  process.platform === 'win32' ? 'prisma.cmd' : 'prisma'
);
const prismaCmd = fs.existsSync(localPrismaBin) ? `"${localPrismaBin}"` : 'npx prisma';

try {
  console.log('📦 [Prisma] Generating Prisma client...');
  execSync(`${prismaCmd} generate`, {
    cwd: serverDir,
    stdio: 'inherit',
    env: { ...process.env, DATABASE_URL: dbUrl },
  });

  console.log('🚀 [Prisma] Deploying versioned migrations (prisma migrate deploy)...');
  execSync(`${prismaCmd} migrate deploy`, {
    cwd: serverDir,
    stdio: 'inherit',
    env: { ...process.env, DATABASE_URL: dbUrl },
  });

  console.log('🎉 [Migration Complete] Versioned schema and RLS migrations deployed successfully.');
} catch (err) {
  console.error('❌ [FATAL MIGRATION / RLS FAILURE]:', err.message || err);
  process.exit(1);
}
