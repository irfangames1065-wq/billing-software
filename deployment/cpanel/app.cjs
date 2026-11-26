process.env.UV_THREADPOOL_SIZE = '1';

// Global polyfills for Passenger / headless environment
if (typeof globalThis.DOMMatrix === 'undefined') globalThis.DOMMatrix = class DOMMatrix {};
if (typeof globalThis.ImageData === 'undefined') globalThis.ImageData = class ImageData {};
if (typeof globalThis.Path2D === 'undefined') globalThis.Path2D = class Path2D {};

// Ensure process.cwd() is always the application root in Passenger
try {
  process.chdir(__dirname);
} catch (e) {
  console.error('[CWD ERROR] Could not chdir to __dirname:', e);
}

// Global crash protection against unhandled worker/background errors in Passenger
process.on('uncaughtException', (err) => {
  console.error('[UNCAUGHT EXCEPTION PREVENTED PASSENGER CRASH]', err);
});
process.on('unhandledRejection', (reason, promise) => {
  console.error('[UNHANDLED REJECTION PREVENTED PASSENGER CRASH]', reason);
});

// Pre-load .env so all environment variables exist before ANY bundled code runs
const fs = require('fs');
const path = require('path');

function loadEnvFile(envPath) {
  try {
    if (!fs.existsSync(envPath)) return false;
    const content = fs.readFileSync(envPath, 'utf8');
    const lines = content.split('\n');
    for (let i = 0; i < lines.length; i++) {
      const trimmed = lines[i].trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eqIdx = trimmed.indexOf('=');
      if (eqIdx !== -1) {
        const key = trimmed.slice(0, eqIdx).trim();
        let val = trimmed.slice(eqIdx + 1).trim();
        if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
          val = val.slice(1, -1);
        }
        if (!process.env[key]) {
          process.env[key] = val;
        }
      }
    }
    return true;
  } catch (e) {
    return false;
  }
}

// 1. Try root .env first
loadEnvFile(path.join(__dirname, '.env'));
// 2. Fallback to packages/server/.env if not already set
loadEnvFile(path.join(__dirname, 'packages', 'server', '.env'));

// Map localhost to 127.0.0.1 to avoid Node 20 IPv6 ::1 ECONNREFUSED bug
if (process.env.DB_HOST === 'localhost') {
  process.env.DB_HOST = '127.0.0.1';
}

// Ensure CLIENT_DIST_PATH is ALWAYS an absolute path to satisfy @fastify/static
if (process.env.CLIENT_DIST_PATH) {
  if (!path.isAbsolute(process.env.CLIENT_DIST_PATH)) {
    process.env.CLIENT_DIST_PATH = path.resolve(__dirname, process.env.CLIENT_DIST_PATH);
  }
} else {
  process.env.CLIENT_DIST_PATH = path.resolve(__dirname, 'packages', 'client', 'dist');
}

require('./packages/server/dist/bundle.cjs');
