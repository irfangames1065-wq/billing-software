import { execSync } from 'child_process';
import AdmZip from 'adm-zip';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const scriptDir = path.dirname(__filename);
const rootDir = path.resolve(scriptDir, '../../');

console.log('🚀 Starting cPanel Production Build Process for billing.patchopt.com...');
console.log('Project Root:', rootDir);

// 1. Build Client SPA
console.log('\n📦 [1/4] Building Client SPA (Vite + React)...');
execSync('npm run build:client', { stdio: 'inherit', cwd: rootDir });

// 2. Build Server cPanel CJS Bundle
console.log('\n⚙️ [2/4] Building Server cPanel bundle (esbuild Node18/20 CJS)...');
const serverDir = path.join(rootDir, 'source', 'server');
execSync(
  'npx esbuild src/index.ts --bundle --platform=node --target=node18 --format=cjs --outfile=dist/bundle.cjs',
  { stdio: 'inherit', cwd: serverDir }
);
execSync(
  'npx esbuild src/scripts/cpanel-setup-db.ts --bundle --platform=node --target=node18 --format=cjs --outfile=dist/cpanel-setup-db.cjs',
  { stdio: 'inherit', cwd: serverDir }
);

// Create an ESM index.js in server dist that imports bundle.cjs
fs.writeFileSync(path.join(serverDir, 'dist', 'index.js'), "import './bundle.cjs';\n");

// 3. Prepare Staging Area
console.log('\n📂 [3/4] Staging production release files...');
const stagingDir = path.join(rootDir, 'deployment', 'staging');
if (fs.existsSync(stagingDir)) {
  fs.rmSync(stagingDir, { recursive: true, force: true });
}
fs.mkdirSync(stagingDir, { recursive: true });

// Copy cPanel Passenger core entry files
const cpanelSrc = path.join(rootDir, 'deployment', 'cpanel');
fs.copyFileSync(path.join(cpanelSrc, 'app.cjs'), path.join(stagingDir, 'app.cjs'));
fs.copyFileSync(path.join(cpanelSrc, 'app.js'), path.join(stagingDir, 'app.js'));
fs.copyFileSync(path.join(cpanelSrc, '.htaccess'), path.join(stagingDir, '.htaccess'));
if (fs.existsSync(path.join(cpanelSrc, 'cpanel-deploy.sh'))) {
  const sh = fs.readFileSync(path.join(cpanelSrc, 'cpanel-deploy.sh'), 'utf8');
  fs.writeFileSync(path.join(stagingDir, 'cpanel-deploy.sh'), sh.replace(/\r\n/g, '\n'));
}
if (fs.existsSync(path.join(cpanelSrc, 'logo.png'))) {
  fs.copyFileSync(path.join(cpanelSrc, 'logo.png'), path.join(stagingDir, 'logo.png'));
}

// Copy OCR training data and worker scripts
if (fs.existsSync(path.join(cpanelSrc, 'eng.traineddata'))) {
  fs.copyFileSync(path.join(cpanelSrc, 'eng.traineddata'), path.join(stagingDir, 'eng.traineddata'));
}
if (fs.existsSync(path.join(cpanelSrc, 'worker-script'))) {
  copyDirRecursive(path.join(cpanelSrc, 'worker-script'), path.join(stagingDir, 'worker-script'));
}

// Copy public directory (uploads, downloads, OCR assets)
if (fs.existsSync(path.join(rootDir, 'public'))) {
  copyDirRecursive(path.join(rootDir, 'public'), path.join(stagingDir, 'public'));
}

if (fs.existsSync(path.join(cpanelSrc, 'Signature.png'))) {
  fs.copyFileSync(path.join(cpanelSrc, 'Signature.png'), path.join(stagingDir, 'Signature.png'));
}

// Ensure .env.example
fs.copyFileSync(path.join(rootDir, '.env.example'), path.join(stagingDir, '.env.example'));

// Generate standalone production package.json
const serverPkg = JSON.parse(fs.readFileSync(path.join(serverDir, 'package.json'), 'utf8'));
const standalonePkg = {
  name: "billing-app-cpanel",
  version: "1.0.0",
  scripts: {
    start: "node app.cjs"
  },
  dependencies: serverPkg.dependencies
};
fs.writeFileSync(path.join(stagingDir, 'package.json'), JSON.stringify(standalonePkg, null, 2) + '\n');

// Recursive copy helper
function copyDirRecursive(src, dest) {
  if (!fs.existsSync(src)) return;
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, entry.name);
    const d = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      copyDirRecursive(s, d);
    } else {
      fs.copyFileSync(s, d);
    }
  }
}

// Copy client build into packages/client/dist (matching app.cjs CLIENT_DIST_PATH)
console.log('Copying client assets to staging...');
copyDirRecursive(path.join(rootDir, 'source', 'client', 'dist'), path.join(stagingDir, 'packages', 'client', 'dist'));

// Copy server bundle into packages/server/dist
console.log('Copying server bundle to staging...');
copyDirRecursive(path.join(serverDir, 'dist'), path.join(stagingDir, 'packages', 'server', 'dist'));

// Copy database schema & migration snapshot
console.log('Copying database schema and authoritative migration...');
fs.mkdirSync(path.join(stagingDir, 'database'), { recursive: true });
if (fs.existsSync(path.join(rootDir, 'database', 'schema', 'schema.sql'))) {
  fs.copyFileSync(path.join(rootDir, 'database', 'schema', 'schema.sql'), path.join(stagingDir, 'database', 'schema.sql'));
}
if (fs.existsSync(path.join(rootDir, 'database', 'migrations', 'migration_patchopt_production_authoritative.sql'))) {
  fs.copyFileSync(
    path.join(rootDir, 'database', 'migrations', 'migration_patchopt_production_authoritative.sql'),
    path.join(stagingDir, 'database', 'migration_patchopt_production_authoritative.sql')
  );
}

// Ensure tmp directory exists for Passenger restarts
fs.mkdirSync(path.join(stagingDir, 'tmp'), { recursive: true });

// 4. Create ZIP package in releases/
console.log('\n🗜️ [4/4] Creating deployment ZIP package...');
const releasesDir = path.join(rootDir, 'releases');
fs.mkdirSync(releasesDir, { recursive: true });

const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
const zipFileName = `billing-production-patchopt-${timestamp}.zip`;
const zipFilePath = path.join(releasesDir, zipFileName);

try {
  console.log('Compressing staging directory with AdmZip...');
  const zip = new AdmZip();
  zip.addLocalFolder(stagingDir);
  zip.writeZip(zipFilePath);
  const stat = fs.statSync(zipFilePath);
  console.log(`\n🎉 Successfully packaged production release:`);
  console.log(`   Path: ${zipFilePath}`);
  console.log(`   Size: ${(stat.size / (1024 * 1024)).toFixed(2)} MB`);
} catch (err) {
  console.error('❌ Failed to zip deployment package:', err.message);
  process.exit(1);
}
