import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

console.log('🚀 [HOSTAFRICA / cPanel Packager] Starting POPIA-Hardened Full-Stack Packaging...');

/**
 * Recursively remove any accidental .env* or *.map artifacts from a public web bundle directory.
 */
function purgeSensitiveFrontendArtifacts(dirPath) {
  if (!fs.existsSync(dirPath)) return;
  for (const entry of fs.readdirSync(dirPath, { withFileTypes: true })) {
    const fullPath = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      purgeSensitiveFrontendArtifacts(fullPath);
    } else if (
      entry.name === '.env' ||
      entry.name.startsWith('.env.') ||
      entry.name.endsWith('.map')
    ) {
      fs.unlinkSync(fullPath);
      console.log(`🔒 Removed sensitive artifact from frontend bundle: ${entry.name}`);
    }
  }
}

/**
 * Verify that the packaged .htaccess enforces HTTPS/HSTS, Brotli/Gzip compression,
 * SPA /index.html fallback routing, and blocks direct access to .env and source maps.
 */
function assertHardenedHtaccess(htaccessFilePath) {
  if (!fs.existsSync(htaccessFilePath)) {
    throw new Error(`Missing required .htaccess at ${htaccessFilePath}`);
  }
  const content = fs.readFileSync(htaccessFilePath, 'utf8');
  const checks = [
    { name: 'HTTPS Redirect', pattern: /https:\/\/%\{HTTP_HOST\}%\{REQUEST_URI\}/ },
    { name: 'Strict-Transport-Security (HSTS)', pattern: /Strict-Transport-Security/ },
    { name: 'Brotli Compression', pattern: /BROTLI_COMPRESS/ },
    { name: 'Gzip/Deflate Compression', pattern: /DEFLATE/ },
    { name: 'SPA /index.html Fallback Routing', pattern: /RewriteRule\s+\.\s+\/index\.html\s+\[L\]/ },
    { name: '.env Web Access Block', pattern: /\\\.env/ },
    { name: 'Source Map (.map) Web Access Block', pattern: /\\\.map\$/ },
    { name: 'Service Worker / Manifest No-Cache', pattern: /sw\\\.js\|manifest\\\.webmanifest/ },
  ];

  for (const check of checks) {
    if (!check.pattern.test(content)) {
      throw new Error(`[POPIA Packaging Gate Failed] .htaccess is missing required guardrail: ${check.name}`);
    }
  }
}

/**
 * Verify compiled frontend assets do not bake local development API URLs (`localhost:5000`).
 */
function assertNoLocalhostApiInBundle(distDir) {
  const assetsDir = path.join(distDir, 'assets');
  if (!fs.existsSync(assetsDir)) return;
  for (const entry of fs.readdirSync(assetsDir)) {
    if (!entry.endsWith('.js')) continue;
    const content = fs.readFileSync(path.join(assetsDir, entry), 'utf8');
    if (content.includes('localhost:5000')) {
      throw new Error(
        `[Packaging Gate Failed] Built frontend asset "${entry}" contains hardcoded localhost:5000 API URL. Ensure VITE_API_BASE_URL=/api/v1.`
      );
    }
  }
}

// 1. Ensure dist directories exist
const clientDist = path.join(rootDir, 'dist');
const serverDist = path.join(rootDir, 'server', 'dist');

if (!fs.existsSync(clientDist)) {
  console.log('📦 Client dist not found. Running npm run build...');
  execSync('npm run build', { cwd: rootDir, stdio: 'inherit' });
}

if (!fs.existsSync(serverDist)) {
  console.log('📦 Server dist not found. Running npm run build in server/ ...');
  execSync('npm run build', { cwd: path.join(rootDir, 'server'), stdio: 'inherit' });
}

// Strip any stray source maps or .env files from dist/ and reject localhost:5000 API URLs
purgeSensitiveFrontendArtifacts(clientDist);
assertNoLocalhostApiInBundle(clientDist);

// Always synchronize hardened public/.htaccess into client dist/.htaccess and verify guardrails
const publicHtaccess = path.join(rootDir, 'public', '.htaccess');
const htaccessPath = path.join(clientDist, '.htaccess');
if (!fs.existsSync(publicHtaccess)) {
  throw new Error('public/.htaccess template is missing.');
}
fs.copyFileSync(publicHtaccess, htaccessPath);
assertHardenedHtaccess(htaccessPath);
console.log('✅ Synced and verified POPIA-hardened .htaccess in dist/');

// 2. Prepare Backend Staging Directory
const backendStaging = path.join(rootDir, 'temp_backend_cpanel');
if (fs.existsSync(backendStaging)) {
  fs.rmSync(backendStaging, { recursive: true, force: true });
}
fs.mkdirSync(backendStaging, { recursive: true });

// Copy server/dist -> staging/dist
fs.cpSync(serverDist, path.join(backendStaging, 'dist'), { recursive: true });

// Copy server/package.json -> staging/package.json
const serverPkg = path.join(rootDir, 'server', 'package.json');
if (fs.existsSync(serverPkg)) {
  fs.copyFileSync(serverPkg, path.join(backendStaging, 'package.json'));
}

// Copy server/package-lock.json if exists
const serverPkgLock = path.join(rootDir, 'server', 'package-lock.json');
if (fs.existsSync(serverPkgLock)) {
  fs.copyFileSync(serverPkgLock, path.join(backendStaging, 'package-lock.json'));
}

// Copy server/server.js (Phusion Passenger entry)
const serverJs = path.join(rootDir, 'server', 'server.js');
if (fs.existsSync(serverJs)) {
  fs.copyFileSync(serverJs, path.join(backendStaging, 'server.js'));
}

// Copy server/.env.example and server/.env.cpanel.example -> staging
const serverEnv = path.join(rootDir, 'server', '.env.example');
if (fs.existsSync(serverEnv)) {
  fs.copyFileSync(serverEnv, path.join(backendStaging, '.env.example'));
}
const serverCpanelEnv = path.join(rootDir, 'server', '.env.cpanel.example');
if (fs.existsSync(serverCpanelEnv)) {
  fs.copyFileSync(serverCpanelEnv, path.join(backendStaging, '.env.cpanel.example'));
}

// Copy server/prisma -> staging/prisma
const serverPrisma = path.join(rootDir, 'server', 'prisma');
if (fs.existsSync(serverPrisma)) {
  fs.cpSync(serverPrisma, path.join(backendStaging, 'prisma'), { recursive: true });
}

// Copy production-only server/scripts -> staging/scripts (required for `npm run migrate` & cPanel cron)
const serverScripts = path.join(rootDir, 'server', 'scripts');
const stagingScripts = path.join(backendStaging, 'scripts');
if (fs.existsSync(serverScripts)) {
  fs.mkdirSync(stagingScripts, { recursive: true });
  for (const allowedEntry of ['migrate.js', 'cron-trigger.sh', 'migrations']) {
    const srcEntry = path.join(serverScripts, allowedEntry);
    if (fs.existsSync(srcEntry)) {
      fs.cpSync(srcEntry, path.join(stagingScripts, allowedEntry), { recursive: true });
    }
  }
}

// Write defense-in-depth deny-all .htaccess in backend staging directory (protects .env if placed near webroot)
fs.writeFileSync(
  path.join(backendStaging, '.htaccess'),
  [
    '# Block all direct web traffic to Node.js backend directory & .env files',
    'Options -Indexes',
    '<IfModule mod_authz_core.c>',
    '  Require all denied',
    '</IfModule>',
    '<IfModule !mod_authz_core.c>',
    '  Order allow,deny',
    '  Deny from all',
    '</IfModule>',
    '',
  ].join('\n'),
  'utf8'
);

// 3. Zip Archives
const frontendZip = path.join(rootDir, 'frontend_cpanel.zip');
const backendZip = path.join(rootDir, 'backend_cpanel.zip');

if (fs.existsSync(frontendZip)) fs.unlinkSync(frontendZip);
if (fs.existsSync(backendZip)) fs.unlinkSync(backendZip);

const isWindows = process.platform === 'win32';

try {
  if (isWindows) {
    // Compress Frontend (ensuring hidden files like .htaccess are included with Get-ChildItem -Force)
    console.log('📦 Compressing frontend_cpanel.zip (including hardened .htaccess)...');
    execSync(
      `powershell -NoProfile -Command "Get-ChildItem -Path '${clientDist}' -Force | Compress-Archive -DestinationPath '${frontendZip}' -Force"`,
      { stdio: 'inherit' }
    );

    // Compress Backend
    console.log('📦 Compressing backend_cpanel.zip...');
    execSync(
      `powershell -NoProfile -Command "Get-ChildItem -Path '${backendStaging}' -Force | Compress-Archive -DestinationPath '${backendZip}' -Force"`,
      { stdio: 'inherit' }
    );
  } else {
    console.log('📦 Compressing frontend_cpanel.zip...');
    execSync(`cd "${clientDist}" && zip -r "${frontendZip}" .`, { stdio: 'inherit' });

    console.log('📦 Compressing backend_cpanel.zip...');
    execSync(`cd "${backendStaging}" && zip -r "${backendZip}" .`, { stdio: 'inherit' });
  }

  // Cleanup staging directory
  fs.rmSync(backendStaging, { recursive: true, force: true });

  console.log('\n======================================================');
  console.log('🎉 [HOSTAFRICA / cPanel SA Packaging Complete]');
  console.log(`1. Frontend Bundle: ${frontendZip}`);
  console.log(`   -> Upload and extract into cPanel: /public_html/`);
  console.log(`2. Backend Bundle:  ${backendZip}`);
  console.log(`   -> Upload and extract into cPanel Node.js app directory: /home/username/nodeapp/`);
  console.log('======================================================\n');
} catch (err) {
  console.error('❌ Error creating zip packages:', err);
  process.exit(1);
}
