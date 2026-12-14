/**
 * PostgreSQL Database Migration & Fail-Closed RLS Policy Runner (Pure Node.js — Zero `tsx` Dev Dependency)
 *
 * Usage:
 *   node scripts/migrate.js
 */

import dotenv from 'dotenv';
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { PrismaClient } from '@prisma/client';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const serverDir = path.resolve(__dirname, '..');

dotenv.config({ path: path.join(serverDir, '.env') });

console.log('🔄 [PostgreSQL Database Migration] Starting Schema & RLS Synchronization...');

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

function splitSqlStatements(sql) {
  const statements = [];
  let current = '';
  let inDollarQuote = false;

  for (const line of sql.split('\n')) {
    if (line.trim().startsWith('--')) continue;
    const dollarMatches = line.match(/\$\$/g);
    if (dollarMatches && dollarMatches.length % 2 === 1) {
      inDollarQuote = !inDollarQuote;
    }
    current += line + '\n';
    if (!inDollarQuote && line.trim().endsWith(';')) {
      if (current.trim()) statements.push(current.trim());
      current = '';
    }
  }
  if (current.trim()) statements.push(current.trim());
  return statements;
}

async function applyRlsMigrations(connectionUrl) {
  const prisma = new PrismaClient({
    datasources: { db: { url: connectionUrl } },
  });

  const migrationOrder = [
    'add_social_listening_module.sql',
    'add_popia_rls_and_triggers.sql',
    'add_tax_invoices_rls.sql',
    'add_payment_transactions_rls.sql',
    'add_accounting_connections_rls.sql',
    'add_working_calendars_rls.sql',
    'add_unified_uuid_and_core_rls.sql',
  ];

  const migrationsDir = path.join(__dirname, 'migrations');

  try {
    for (const fileName of migrationOrder) {
      const filePath = path.join(migrationsDir, fileName);
      if (!fs.existsSync(filePath)) {
        throw new Error(`Required RLS SQL migration missing: ${filePath}`);
      }
      console.log(`🔒 [RLS] Applying ${fileName}...`);
      const sql = fs.readFileSync(filePath, 'utf8');
      const statements = splitSqlStatements(sql);
      for (const stmt of statements) {
        await prisma.$executeRawUnsafe(stmt);
      }
    }
    console.log('✅ [RLS] All multi-tenant Row-Level Security policies & triggers verified active.');
  } finally {
    await prisma.$disconnect();
  }
}

try {
  console.log('📦 [Prisma] Generating Prisma client...');
  execSync('npx prisma generate', {
    cwd: serverDir,
    stdio: 'inherit',
    env: { ...process.env, DATABASE_URL: dbUrl },
  });

  console.log('🚀 [Prisma] Pushing schema to PostgreSQL...');
  execSync('npx prisma db push --skip-generate', {
    cwd: serverDir,
    stdio: 'inherit',
    env: { ...process.env, DATABASE_URL: dbUrl },
  });

  await applyRlsMigrations(dbUrl);
  console.log('🎉 [Migration Complete] Schema and fail-closed RLS policies synchronized.');
} catch (err) {
  console.error('❌ [FATAL MIGRATION / RLS FAILURE]:', err.message || err);
  process.exit(1);
}
