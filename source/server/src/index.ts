import Fastify from 'fastify'
import cors from '@fastify/cors'
import dotenv from 'dotenv'
import fastifyStatic from '@fastify/static'
import multipart from '@fastify/multipart'
import path from 'path'
import fs from 'fs'

const getDirname = () => {
  try {
    if (typeof __dirname !== "undefined") return __dirname;
    if (typeof import.meta !== "undefined" && (import.meta as any).url) {
      return path.dirname(new URL((import.meta as any).url).pathname);
    }
  } catch (e) {}
  return process.cwd();
};
const safeDirname = getDirname();
const defaultClientDistPath = path.join(process.cwd(), "packages", "client", "dist");
const candidateClientDistPaths = [
  process.env.CLIENT_DIST_PATH || "",
  defaultClientDistPath,
  path.join(safeDirname, "..", "..", "client", "dist"),
  path.join(safeDirname, "..", "client", "dist"),
  path.join(process.cwd(), "client", "dist"),
  path.join(process.cwd(), "dist")
].filter(Boolean);
const clientDistPath = candidateClientDistPaths.find((p) => fs.existsSync(p)) || defaultClientDistPath;

const candidateEnvPaths = [
  path.join(process.cwd(), ".env"),
  path.join(safeDirname, ".env"),
  path.join(safeDirname, "..", "..", ".env"),
  path.join(process.cwd(), "..", "..", ".env"),
  path.join(process.cwd(), "..", ".env")
];
const foundEnv = candidateEnvPaths.find((p) => fs.existsSync(p));
if (foundEnv) {
  dotenv.config({ path: foundEnv });
}

const isProduction = process.env.NODE_ENV === 'production';

const app = Fastify({
  logger: isProduction
    ? {
        level: 'warn',
      }
    : true,
  connectionTimeout: 30000,
  keepAliveTimeout: 30000,
})

app.register(cors, {
  origin: process.env.NODE_ENV === 'production' ? process.env.FRONTEND_URL || true : true
})

app.register(multipart, {
  limits: {
    fileSize: 5 * 1024 * 1024 // 5MB limit
  }
})

const uploadsPath = path.join(process.cwd(), 'public', 'uploads');
if (!fs.existsSync(uploadsPath)) {
  fs.mkdirSync(uploadsPath, { recursive: true });
}


const candidateInstalledPaths = [
  path.join(process.cwd(), '.installed'),
  path.join(safeDirname, '.installed'),
  path.join(safeDirname, '..', '.installed'),
  path.join(safeDirname, '..', '..', '.installed'),
  path.join(safeDirname, '..', '..', '..', '.installed'),
  path.join(process.cwd(), '..', '.installed'),
  path.join(process.cwd(), '..', '..', '.installed')
];
const isInstalled = candidateInstalledPaths.some((p) => fs.existsSync(p)) || Boolean(process.env.DB_NAME && process.env.DB_USER);
const installedFile = candidateInstalledPaths.find((p) => fs.existsSync(p)) || path.join(process.cwd(), '.installed');

if (!isInstalled) {
  // --- INSTALLATION WIZARD MODE ---
  app.get('/', async (request, reply) => {
    reply.type('text/html').send(`
      <!DOCTYPE html>
      <html lang="en">
      <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Billing App - Installation Wizard</title>
        <script src="https://cdn.tailwindcss.com"></script>
        <style>
          body { background-color: #f8fafc; font-family: system-ui, -apple-system, sans-serif; }
          .step { display: none; }
          .step.active { display: block; }
          .loader { border: 3px solid #f3f3f3; border-top: 3px solid #334155; border-radius: 50%; width: 20px; height: 20px; animation: spin 1s linear infinite; display: inline-block; vertical-align: middle; margin-right: 8px; }
          @keyframes spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }
        </style>
      </head>
      <body class="min-h-screen flex items-center justify-center p-4">
        <div class="max-w-xl w-full bg-white rounded-2xl shadow-xl overflow-hidden">
          <div class="bg-slate-900 px-6 py-4 flex justify-between items-center">
            <div>
              <h1 class="text-xl font-bold text-white">Application Setup</h1>
              <p class="text-slate-400 text-sm">Panthanathammal Scrap Billing</p>
            </div>
            <div class="flex space-x-2 text-xs font-semibold text-slate-500">
              <span id="badge1" class="bg-slate-800 text-slate-300 px-2 py-1 rounded">1. DB</span>
              <span id="badge2" class="px-2 py-1 rounded">2. Tables</span>
              <span id="badge3" class="px-2 py-1 rounded">3. Admin</span>
            </div>
          </div>
          <div class="p-6">
            <div id="errorBox" class="hidden mb-4 p-4 bg-red-50 border border-red-200 text-red-600 rounded-lg text-sm"></div>
            <div id="successBox" class="hidden mb-4 p-4 bg-green-50 border border-green-200 text-green-600 rounded-lg text-sm"></div>
            
            <!-- STEP 1 -->
            <div id="step1" class="step active">
              <h2 class="text-lg font-semibold mb-2 text-slate-800">Database Connection</h2>
              <p class="text-sm text-slate-600 mb-6">Enter your MySQL database credentials. You must create the database and user in cPanel first.</p>
              <form id="dbForm" class="space-y-4">
                <div>
                  <label class="block text-sm font-medium text-slate-700 mb-1">Database Host</label>
                  <input type="text" id="dbHost" value="127.0.0.1" class="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-slate-900 outline-none">
                </div>
                <div class="grid grid-cols-2 gap-4">
                  <div>
                    <label class="block text-sm font-medium text-slate-700 mb-1">Database Name</label>
                    <input type="text" id="dbName" placeholder="e.g. user_billing" class="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-slate-900 outline-none" required>
                  </div>
                  <div>
                    <label class="block text-sm font-medium text-slate-700 mb-1">Database Port</label>
                    <input type="number" id="dbPort" value="3306" class="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-slate-900 outline-none">
                  </div>
                </div>
                <div>
                  <label class="block text-sm font-medium text-slate-700 mb-1">Database User</label>
                  <input type="text" id="dbUser" placeholder="e.g. user_dbuser" class="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-slate-900 outline-none" required>
                </div>
                <div>
                  <label class="block text-sm font-medium text-slate-700 mb-1">Database Password</label>
                  <input type="password" id="dbPass" class="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-slate-900 outline-none" required>
                </div>
                <div class="pt-4 flex gap-3">
                  <button type="button" id="btnTest" class="flex-1 bg-white border border-slate-300 text-slate-700 font-medium py-2.5 rounded-lg hover:bg-slate-50 transition-colors">Test Connection</button>
                  <button type="submit" id="btnNext1" class="flex-1 bg-slate-900 text-white font-medium py-2.5 rounded-lg hover:bg-slate-800 transition-colors disabled:opacity-50">Continue</button>
                </div>
              </form>
            </div>

            <!-- STEP 2 -->
            <div id="step2" class="step">
              <h2 class="text-lg font-semibold mb-2 text-slate-800">Database Setup</h2>
              <p class="text-sm text-slate-600 mb-6">We will now create the necessary tables and import your data.</p>
              
              <div class="bg-slate-50 p-4 rounded-lg border border-slate-200 mb-6">
                <label class="flex items-start space-x-3">
                  <input type="checkbox" id="importSeed" checked class="mt-1 h-4 w-4 text-slate-900 rounded border-slate-300">
                  <div>
                    <span class="block text-sm font-medium text-slate-800">Import existing data</span>
                    <span class="block text-xs text-slate-500 mt-0.5">Automatically imports your existing items, parties, and bills (Recommended).</span>
                  </div>
                </label>
              </div>

              <div class="pt-2">
                <button type="button" id="btnRunSql" class="w-full bg-slate-900 text-white font-medium py-2.5 rounded-lg hover:bg-slate-800 transition-colors">Start Setup</button>
              </div>
            </div>

            <!-- STEP 3 -->
            <div id="step3" class="step">
              <h2 class="text-lg font-semibold mb-2 text-slate-800">Create Admin Account</h2>
              <p class="text-sm text-slate-600 mb-6">Set up your login credentials to access the billing software.</p>
              
              <form id="adminForm" class="space-y-4">
                <div>
                  <label class="block text-sm font-medium text-slate-700 mb-1">Username</label>
                  <input type="text" id="adminUser" placeholder="admin" value="admin" class="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-slate-900 outline-none" required>
                </div>
                <div>
                  <label class="block text-sm font-medium text-slate-700 mb-1">Password</label>
                  <input type="password" id="adminPass" class="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-slate-900 outline-none" required minlength="6">
                </div>
                <div class="pt-4">
                  <button type="submit" id="btnFinish" class="w-full bg-slate-900 text-white font-medium py-2.5 rounded-lg hover:bg-slate-800 transition-colors">Finish Installation</button>
                </div>
              </form>
            </div>
            
            <!-- STEP 4 -->
            <div id="step4" class="step">
              <div class="text-center py-8">
                <div class="w-16 h-16 bg-green-100 text-green-600 rounded-full flex items-center justify-center mx-auto mb-4">
                  <svg class="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"></path></svg>
                </div>
                <h2 class="text-2xl font-bold text-slate-800 mb-2">Setup Complete!</h2>
                <p class="text-slate-600 mb-8">The application is ready. You will now be redirected to the login page.</p>
                <a href="/" class="inline-block bg-slate-900 text-white font-medium px-8 py-2.5 rounded-lg hover:bg-slate-800 transition-colors">Go to Login</a>
              </div>
            </div>

          </div>
        </div>
        
        <script>
          let dbConfig = {};

          function showError(msg) {
            const el = document.getElementById('errorBox');
            el.textContent = msg;
            el.classList.remove('hidden');
            document.getElementById('successBox').classList.add('hidden');
          }
          function showSuccess(msg) {
            const el = document.getElementById('successBox');
            el.textContent = msg;
            el.classList.remove('hidden');
            document.getElementById('errorBox').classList.add('hidden');
          }
          function hideAlerts() {
            document.getElementById('errorBox').classList.add('hidden');
            document.getElementById('successBox').classList.add('hidden');
          }

          function setStep(step) {
            document.querySelectorAll('.step').forEach(el => el.classList.remove('active'));
            document.getElementById('step' + step).classList.add('active');
            
            if(step <= 3) {
              document.querySelectorAll('[id^="badge"]').forEach((el, idx) => {
                if(idx + 1 === step) {
                  el.className = "bg-slate-800 text-slate-300 px-2 py-1 rounded";
                } else {
                  el.className = "px-2 py-1 rounded";
                }
              });
            }
            hideAlerts();
          }

          document.getElementById('btnTest').addEventListener('click', async () => {
            hideAlerts();
            const btn = document.getElementById('btnTest');
            const originalText = btn.innerHTML;
            btn.innerHTML = '<span class="loader"></span> Testing...';
            btn.disabled = true;

            try {
              const res = await fetch('/api/setup/test-db', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  host: document.getElementById('dbHost').value,
                  port: document.getElementById('dbPort').value,
                  name: document.getElementById('dbName').value,
                  user: document.getElementById('dbUser').value,
                  pass: document.getElementById('dbPass').value,
                })
              });
              const data = await res.json();
              if (res.ok) {
                showSuccess("Connection successful!");
              } else {
                showError(data.error || "Connection failed.");
              }
            } catch (e) {
              showError("Network error.");
            } finally {
              btn.innerHTML = originalText;
              btn.disabled = false;
            }
          });

          document.getElementById('dbForm').addEventListener('submit', (e) => {
            e.preventDefault();
            dbConfig = {
              host: document.getElementById('dbHost').value,
              port: document.getElementById('dbPort').value,
              name: document.getElementById('dbName').value,
              user: document.getElementById('dbUser').value,
              pass: document.getElementById('dbPass').value,
            };
            setStep(2);
          });

          document.getElementById('btnRunSql').addEventListener('click', async () => {
            hideAlerts();
            const btn = document.getElementById('btnRunSql');
            btn.innerHTML = '<span class="loader"></span> Running setup (this may take up to a minute)...';
            btn.disabled = true;

            try {
              const res = await fetch('/api/setup/run-sql', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  ...dbConfig,
                  importSeed: document.getElementById('importSeed').checked
                })
              });
              const data = await res.json();
              if (res.ok) {
                setStep(3);
              } else {
                showError(data.error || "Setup failed.");
                btn.innerHTML = 'Start Setup';
                btn.disabled = false;
              }
            } catch (e) {
              showError("Network error. The server might be restarting or taking too long.");
              btn.innerHTML = 'Start Setup';
              btn.disabled = false;
            }
          });

          document.getElementById('adminForm').addEventListener('submit', async (e) => {
            e.preventDefault();
            hideAlerts();
            const btn = document.getElementById('btnFinish');
            btn.innerHTML = '<span class="loader"></span> Finishing...';
            btn.disabled = true;

            try {
              const res = await fetch('/api/setup/create-admin', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  ...dbConfig,
                  adminUser: document.getElementById('adminUser').value,
                  adminPass: document.getElementById('adminPass').value
                })
              });
              const data = await res.json();
              if (res.ok) {
                setStep(4);
                setTimeout(() => window.location.href = '/', 3000);
              } else {
                showError(data.error || "Failed to create admin.");
                btn.innerHTML = 'Finish Installation';
                btn.disabled = false;
              }
            } catch (e) {
              setTimeout(() => window.location.href = '/', 3000);
            }
          });

        </script>
      </body>
      </html>
    `);
  });

  app.post('/api/setup/test-db', async (request: any, reply) => {
    try {
      const config = request.body;
      const mysql = await import('mysql2/promise');
      
      const conn = await mysql.createConnection({
        host: config.host,
        user: config.user,
        password: config.pass,
        database: config.name,
        port: parseInt(config.port),
        charset: "utf8mb4"
      });
      await conn.ping();
      await conn.end();
      return { success: true };
    } catch (err: any) {
      return reply.code(400).send({ error: err.message });
    }
  });

  app.post('/api/setup/run-sql', async (request: any, reply) => {
    try {
      const config = request.body;
      const mysql = await import('mysql2/promise');
      
      const conn = await mysql.createConnection({
        host: config.host,
        user: config.user,
        password: config.pass,
        database: config.name,
        port: parseInt(config.port),
        charset: "utf8mb4",
        multipleStatements: true
      });
      
      const schemaPath = path.join(process.cwd(), 'schema.sql');
      const seedPath = path.join(process.cwd(), 'seed-data.sql');
      
      if (config.importSeed) {
        const dropTablesSql = `
          SET FOREIGN_KEY_CHECKS = 0;
          DROP TABLE IF EXISTS bill_items, bills, expense_categories, expenses, inventory_categories, inventory_items, parties, party_ledgers, payments, print_templates, sessions, settings, tax_details, taxes, users, quotations;
          SET FOREIGN_KEY_CHECKS = 1;
        `;
        try {
          await conn.query(dropTablesSql);
        } catch (e: any) {
          app.log.error("Failed to drop old tables:", e);
        }
      }

      if (fs.existsSync(schemaPath)) {
        const schemaSql = fs.readFileSync(schemaPath, 'utf8');
        try {
          await conn.query(schemaSql);
        } catch (e: any) {
          app.log.error("Schema error:", e);
          if (!e.message.includes("already exists")) {
            return reply.code(500).send({ error: "Failed to create tables: " + e.message });
          }
        }
      }

      if (config.importSeed && fs.existsSync(seedPath)) {
        const seedSql = fs.readFileSync(seedPath, 'utf8');
        try {
          await conn.query(seedSql);
        } catch (e: any) {
          app.log.error("Seed error:", e);
        }
      }

      await conn.end();
      return { success: true };
    } catch (err: any) {
      app.log.error(err);
      return reply.code(500).send({ error: err.message });
    }
  });

  app.post('/api/setup/create-admin', async (request: any, reply) => {
    try {
      const config = request.body;
      const crypto = await import('crypto');
      const bcrypt = await import('bcryptjs');
      const { v4: uuidv4 } = await import('uuid');
      const mysql = await import('mysql2/promise');

      const envPath = path.join(process.cwd(), '.env');
      const envContent = `PORT=${process.env.PORT || 3005}
NODE_ENV=production
DB_HOST=${config.host}
DB_PORT=${config.port}
DB_USER=${config.user}
DB_PASSWORD=${config.pass}
DB_NAME=${config.name}
SESSION_SECRET=${crypto.randomBytes(32).toString('hex')}
VITE_MAINTENANCE_MODE=false
`;
      fs.writeFileSync(envPath, envContent);

      const conn = await mysql.createConnection({
        host: config.host,
        user: config.user,
        password: config.pass,
        database: config.name,
        port: parseInt(config.port),
        charset: "utf8mb4"
      });

      const salt = await bcrypt.default.genSalt(10);
      const passwordHash = await bcrypt.default.hash(config.adminPass, salt);
      const userId = uuidv4();

      try {
        await conn.execute(
          'INSERT INTO users (id, username, password_hash, role) VALUES (?, ?, ?, ?) ON DUPLICATE KEY UPDATE password_hash = ?',
          [userId, config.adminUser, passwordHash, 'admin', passwordHash]
        );
      } catch (e: any) {
        app.log.error("Failed to insert admin user", e);
      }
      await conn.end();

      const uploadsDir = path.join(process.cwd(), 'public', 'uploads');
      if (!fs.existsSync(uploadsDir)) {
        fs.mkdirSync(uploadsDir, { recursive: true });
      }

      fs.writeFileSync(installedFile, 'installed=true');
      
      const tmpDir = path.join(process.cwd(), 'tmp');
      if (!fs.existsSync(tmpDir)) fs.mkdirSync(tmpDir);
      fs.writeFileSync(path.join(tmpDir, 'restart.txt'), String(Date.now()));
      
      setTimeout(() => { process.exit(0); }, 500);
      
      return { success: true };
    } catch (err: any) {
      app.log.error(err);
      return reply.code(500).send({ error: err.message });
    }
  });

  app.setNotFoundHandler((request, reply) => {
    reply.redirect('/');
  });

} else {
  // --- NORMAL APP MODE ---
app.register(fastifyStatic, {
  root: clientDistPath,
  prefix: '/',
  wildcard: false, // We will handle wildcard routing for the SPA below
})

app.register(fastifyStatic, {
  root: uploadsPath,
  prefix: '/uploads/',
  decorateReply: false
})










// Routes will be loaded dynamically in start()

  app.get('/api/health', async (request, reply) => {
    let dbStatus = 'unknown';
    try {
      const { testDbConnection } = await import('./db/connection.js');
      const check = await testDbConnection();
      dbStatus = check.ok ? 'connected' : 'error: ' + check.message;
    } catch (e: any) {
      dbStatus = 'exception: ' + e.message;
    }
    return { status: 'ok', database: dbStatus, time: new Date().toISOString() };
  });

  app.get('/api/db-check', async (request, reply) => {
    try {
      const { testDbConnection } = await import('./db/connection.js');
      const check = await testDbConnection();
      if (check.ok) {
        return reply.code(200).send({
          status: 'ok',
          database: 'connected',
          info: check.details
        });
      } else {
        return reply.code(500).send({
          status: 'error',
          database: 'failed',
          message: check.message,
          details: check.details
        });
      }
    } catch (err: any) {
      return reply.code(500).send({
        status: 'error',
        database: 'exception',
        message: err.message
      });
    }
  })

// Route registration moved to start()

// SPA Catch-all route
app.setNotFoundHandler((request, reply) => {
  if (request.url.startsWith('/api/')) {
    reply.status(404).send({ error: 'API route not found' })
  } else {
    reply.sendFile('index.html')
  }
})


}

// Run the server!
const start = async () => {
  try {
    const portEnv = process.env.PORT || '3005'
    let runStartupDbCheckAndMigrations: (() => Promise<void>) | null = null;
    
    // Load and register routes dynamically if in normal mode
    if (isInstalled) {
      const { authRoutes } = await import("./routes/auth.js");
      const { inventoryRoutes } = await import("./routes/inventory.js");
      const { partyRoutes } = await import("./routes/parties.js");
      const { salesRoutes } = await import("./routes/sales.js");
      const { purchaseRoutes } = await import("./routes/purchases.js");
      const { expenseRoutes } = await import("./routes/expenses.js");
      const { settingsRoutes } = await import("./routes/settings.js");
      const { taxRoutes } = await import("./routes/taxes.js");
      const { quotationsRouter } = await import("./routes/quotations.js");
      const { ewayRoutes } = await import("./routes/eway.js");

      app.register(authRoutes, { prefix: '/api/auth' });
      app.register(inventoryRoutes, { prefix: '/api/inventory' });
      app.register(partyRoutes, { prefix: '/api/parties' });
      app.register(salesRoutes, { prefix: '/api/sales' });
      app.register(purchaseRoutes, { prefix: '/api/purchases' });
      app.register(expenseRoutes, { prefix: '/api/expenses' });
      app.register(settingsRoutes, { prefix: '/api/settings' });
      app.register(taxRoutes, { prefix: '/api/taxes' });
      app.register(quotationsRouter, { prefix: '/api/quotations' });
      app.register(ewayRoutes, { prefix: '/api/eway' });

      app.get("/api/system/idempotency/:key", async (request: any, reply) => {
        try {
          const key = request.params.key;
          if (!key) return reply.code(400).send({ error: "Missing key" });
          const { db } = await import("./db/connection.js");
          const { idempotencyKeys } = await import("./db/schema.js");
          const { eq } = await import("drizzle-orm");

          const record = await db.query.idempotencyKeys.findFirst({
            where: eq(idempotencyKeys.key, key)
          });

          if (!record) {
            return reply.code(404).send({ status: "not_found" });
          }

          return {
            status: record.status,
            billId: record.billId || null,
            billNumber: record.billNumber || null,
            responseBody: record.responseBody || null
          };
        } catch (err: any) {
          return reply.code(500).send({ error: err.message });
        }
      });
      
      if (!isProduction) {
        app.get("/api/debug-env", async (request, reply) => {
        try {
          const { db } = await import("./db/connection.js");
          const { sql } = await import("drizzle-orm");
          await db.execute(sql.raw("SELECT 1"));
          return {
            status: "ok",
            db: "connected",
            envKeys: Object.keys(process.env).filter(k => k.includes("MYSQL") || k.includes("DB")),
            dbHostRaw: process.env.DB_HOST
          };
        } catch (e: any) {
          return reply.code(500).send({
            status: "error",
            db: "failed",
            error: e.message,
            cause: e.cause ? e.cause.toString() : null,
            envKeys: Object.keys(process.env).filter(k => k.includes("MYSQL") || k.includes("DB")),
            dbHostRaw: process.env.DB_HOST
          });
        }
      });
      }
      // --- DATABASE INITIALIZATION & MIGRATIONS (VERSION-GUARDED) ---
      runStartupDbCheckAndMigrations = async () => {
        let isDbConnected = false;
      try {
        const { testDbConnection } = await import('./db/connection.js');
        const dbCheck = await testDbConnection();
        if (dbCheck.ok) {
          isDbConnected = true;
          app.log.info('[Database] Successfully connected to MySQL (' + JSON.stringify(dbCheck.details) + ')');
        } else {
          app.log.error('[Database Error] Connection FAILED: ' + dbCheck.message);
          app.log.error('[Database Error] Details: ' + JSON.stringify(dbCheck.details));
          app.log.error('[Database Error] Verify DB_HOST, DB_USER, DB_PASSWORD, DB_NAME in .env');
        }
      } catch (checkErr: any) {
        app.log.error('[Database Error] Check exception: ' + checkErr.message);
      }

      const TARGET_MIGRATION_VERSION = 1;
      let shouldRunMigrations = false;

      if (isDbConnected) {
        try {
          const { db } = await import("./db/connection.js");
          const { sql } = await import("drizzle-orm");

          // Fast check if settings table exists and what version we are on
          const [versionRows]: any = await db.execute(
            sql.raw("SELECT `value` FROM `settings` WHERE `key` = 'app_migration_version' LIMIT 1")
          ).catch(() => [[]]);

          const rows = (versionRows && Array.isArray(versionRows)) ? versionRows : [];
          let currentVersion = 0;
          if (rows.length > 0 && rows[0]?.value) {
            let val = rows[0].value;
            if (typeof val === "string") {
              try { val = JSON.parse(val); } catch {}
            }
            currentVersion = Number(val?.version || val) || 0;
          }

          if (currentVersion < TARGET_MIGRATION_VERSION) {
            shouldRunMigrations = true;
            app.log.info(`[Migration] Current DB version: ${currentVersion}. Upgrading to version: ${TARGET_MIGRATION_VERSION}...`);
          } else {
            app.log.info(`[Startup] DB is up-to-date (v${currentVersion}). Skipping heavy startup migrations.`);
          }
        } catch (err: any) {
          shouldRunMigrations = true;
        }
      }

      if (isDbConnected && shouldRunMigrations) {
      try {
        const { db } = await import("./db/connection.js");
        const { parties } = await import("./db/schema.js");
        const { eq, sql } = await import("drizzle-orm");
        const { transliterateEnglishToTamil } = await import("./utils/tamilParties.js");
        const { cleanupDuplicateCategories } = await import("./routes/inventory.js");
        
        // Auto-create tables if they don't exist
        const schemaSql = `
CREATE TABLE IF NOT EXISTS \`bill_items\` (\`id\` varchar(36) NOT NULL,\`bill_id\` varchar(36) NOT NULL,\`item_id\` varchar(36),\`item_name\` varchar(255) NOT NULL,\`hsn_code\` varchar(20),\`unit\` varchar(20),\`quantity\` decimal(10,2) NOT NULL,\`unit_price\` decimal(10,2) NOT NULL,\`discount_percent\` decimal(5,2) DEFAULT '0.00',\`tax_rate\` decimal(5,2) DEFAULT '0.00',\`total_price\` decimal(12,2) NOT NULL,\`created_at\` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,\`updated_at\` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,\`deleted_at\` timestamp NULL DEFAULT NULL,CONSTRAINT \`bill_items_id\` PRIMARY KEY(\`id\`));
  CREATE TABLE IF NOT EXISTS \`bills\` (\`id\` varchar(36) NOT NULL,\`type\` enum('sale','purchase') NOT NULL,\`bill_class\` enum('tax','rough','eway','debit_note','credit_note') NOT NULL,\`bill_number\` varchar(50) NOT NULL,\`party_id\` varchar(36),\`date\` timestamp NOT NULL,\`sub_total\` decimal(12,2) NOT NULL,\`discount_amount\` decimal(12,2) DEFAULT '0.00',\`tax_amount\` decimal(12,2) DEFAULT '0.00',\`round_off\` decimal(10,2) DEFAULT '0.00',\`total_amount\` decimal(12,2) NOT NULL,\`amount_paid\` decimal(12,2) DEFAULT '0.00',\`status\` enum('paid','unpaid','partial','draft') NOT NULL,\`po_number\` varchar(100),\`eway_bill_number\` varchar(50),\`vehicle_number\` varchar(20),\`shipping_name\` varchar(255),\`shipping_address\` text,\`shipping_gstin\` varchar(15),\`shipping_phone\` varchar(20),\`dispatch_from_name\` varchar(255),\`dispatch_from_address\` text,\`notes\` text,\`show_bank_details\` boolean DEFAULT true,\`bank_details\` json,\`show_declaration\` boolean DEFAULT true,\`declaration\` text,\`show_terms\` boolean DEFAULT false,\`terms_of_delivery\` text,\`created_at\` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,\`updated_at\` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,\`deleted_at\` timestamp NULL DEFAULT NULL,CONSTRAINT \`bills_id\` PRIMARY KEY(\`id\`),CONSTRAINT \`bills_bill_number_unique\` UNIQUE(\`bill_number\`));
CREATE TABLE IF NOT EXISTS \`expense_categories\` (\`id\` varchar(36) NOT NULL,\`name\` varchar(255) NOT NULL,\`name_tamil\` varchar(255),\`created_at\` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,\`updated_at\` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,\`deleted_at\` timestamp NULL DEFAULT NULL,CONSTRAINT \`expense_categories_id\` PRIMARY KEY(\`id\`));
CREATE TABLE IF NOT EXISTS \`expenses\` (\`id\` varchar(36) NOT NULL,\`category_id\` varchar(36) NOT NULL,\`date\` timestamp NOT NULL,\`amount\` decimal(12,2) NOT NULL,\`payment_mode\` varchar(50) NOT NULL DEFAULT 'Cash',\`description\` text,\`created_at\` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,\`updated_at\` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,\`deleted_at\` timestamp NULL DEFAULT NULL,CONSTRAINT \`expenses_id\` PRIMARY KEY(\`id\`));
CREATE TABLE IF NOT EXISTS \`inventory_categories\` (\`id\` varchar(36) NOT NULL,\`name\` varchar(255) NOT NULL,\`scope\` enum('global','sale','purchase') NOT NULL DEFAULT 'global',\`sort_order\` int NOT NULL DEFAULT 0,\`created_at\` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,\`updated_at\` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,\`deleted_at\` timestamp NULL DEFAULT NULL,CONSTRAINT \`inventory_categories_id\` PRIMARY KEY(\`id\`));
CREATE TABLE IF NOT EXISTS \`inventory_items\` (\`id\` varchar(36) NOT NULL,\`category_id\` varchar(36),\`item_type\` enum('purchase','sale') NOT NULL DEFAULT 'purchase',\`name\` varchar(255) NOT NULL,\`name_tamil\` varchar(255),\`tags\` text,\`barcode\` varchar(255),\`hsn_code\` varchar(20),\`unit\` varchar(20) NOT NULL,\`purchase_price\` decimal(10,2) NOT NULL,\`is_featured\` boolean DEFAULT false,\`retail_price\` decimal(10,2),\`wholesale_price\` decimal(10,2),\`stock_quantity\` decimal(10,2) DEFAULT '0.00',\`low_stock_alert\` decimal(10,2) DEFAULT '0.00',\`tax_rate\` decimal(5,2) DEFAULT '0.00',\`sort_order\` int NOT NULL DEFAULT 0,\`created_at\` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,\`updated_at\` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,\`deleted_at\` timestamp NULL DEFAULT NULL,CONSTRAINT \`inventory_items_id\` PRIMARY KEY(\`id\`));
CREATE TABLE IF NOT EXISTS \`parties\` (\`id\` varchar(36) NOT NULL,\`type\` enum('customer','supplier') NOT NULL,\`name\` varchar(255) NOT NULL,\`name_tamil\` varchar(255),\`email\` varchar(255),\`phone\` varchar(20),\`address\` text,\`gstin\` varchar(15),\`vehicle_number\` varchar(20),\`created_at\` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,\`updated_at\` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,\`deleted_at\` timestamp NULL DEFAULT NULL,CONSTRAINT \`parties_id\` PRIMARY KEY(\`id\`));
CREATE TABLE IF NOT EXISTS \`party_ledgers\` (\`id\` varchar(36) NOT NULL,\`party_id\` varchar(36) NOT NULL,\`transaction_date\` timestamp NOT NULL,\`type\` enum('sale','purchase','payment_in','payment_out','opening') NOT NULL,\`reference_id\` varchar(36),\`debit\` decimal(12,2) DEFAULT '0.00',\`credit\` decimal(12,2) DEFAULT '0.00',\`balance\` decimal(12,2) NOT NULL,\`description\` text,\`created_at\` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,\`updated_at\` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,\`deleted_at\` timestamp NULL DEFAULT NULL,CONSTRAINT \`party_ledgers_id\` PRIMARY KEY(\`id\`));
CREATE TABLE IF NOT EXISTS \`payments\` (\`id\` varchar(36) NOT NULL,\`bill_id\` varchar(36),\`party_id\` varchar(36) NOT NULL,\`type\` enum('in','out') NOT NULL,\`date\` timestamp NOT NULL,\`amount\` decimal(12,2) NOT NULL,\`payment_mode\` enum('cash','bank','upi','card') NOT NULL,\`reference_number\` varchar(100),\`notes\` text,\`created_at\` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,\`updated_at\` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,\`deleted_at\` timestamp NULL DEFAULT NULL,CONSTRAINT \`payments_id\` PRIMARY KEY(\`id\`));
CREATE TABLE IF NOT EXISTS \`print_templates\` (\`id\` varchar(36) NOT NULL,\`name\` varchar(255) NOT NULL,\`content\` text NOT NULL,\`is_default\` boolean DEFAULT false,\`created_at\` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,\`updated_at\` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,\`deleted_at\` timestamp NULL DEFAULT NULL,CONSTRAINT \`print_templates_id\` PRIMARY KEY(\`id\`));
CREATE TABLE IF NOT EXISTS \`sessions\` (\`id\` varchar(36) NOT NULL,\`user_id\` varchar(36) NOT NULL,\`expires_at\` timestamp NOT NULL,\`created_at\` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,\`updated_at\` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,\`deleted_at\` timestamp NULL DEFAULT NULL,CONSTRAINT \`sessions_id\` PRIMARY KEY(\`id\`));
CREATE TABLE IF NOT EXISTS \`settings\` (\`id\` varchar(36) NOT NULL,\`key\` varchar(255) NOT NULL,\`value\` json,\`created_at\` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,\`updated_at\` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,\`deleted_at\` timestamp NULL DEFAULT NULL,CONSTRAINT \`settings_id\` PRIMARY KEY(\`id\`),CONSTRAINT \`settings_key_unique\` UNIQUE(\`key\`));
CREATE TABLE IF NOT EXISTS \`tax_details\` (\`id\` varchar(36) NOT NULL,\`bill_id\` varchar(36) NOT NULL,\`tax_type\` enum('CGST','SGST','IGST','CESS') NOT NULL,\`tax_rate\` decimal(5,2) NOT NULL,\`taxable_amount\` decimal(12,2) NOT NULL,\`tax_amount\` decimal(12,2) NOT NULL,CONSTRAINT \`tax_details_id\` PRIMARY KEY(\`id\`));
CREATE TABLE IF NOT EXISTS \`taxes\` (\`id\` varchar(36) NOT NULL,\`name\` varchar(50) NOT NULL,\`rate\` decimal(5,2) NOT NULL,\`created_at\` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,\`updated_at\` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,\`deleted_at\` timestamp NULL DEFAULT NULL,CONSTRAINT \`taxes_id\` PRIMARY KEY(\`id\`));
CREATE TABLE IF NOT EXISTS \`users\` (\`id\` varchar(36) NOT NULL,\`username\` varchar(255) NOT NULL,\`password_hash\` varchar(255) NOT NULL,\`role\` enum('admin','staff') NOT NULL DEFAULT 'staff',\`created_at\` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,\`updated_at\` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,\`deleted_at\` timestamp NULL DEFAULT NULL,CONSTRAINT \`users_id\` PRIMARY KEY(\`id\`),CONSTRAINT \`users_username_unique\` UNIQUE(\`username\`));
CREATE TABLE IF NOT EXISTS \`quotations\` (\`id\` varchar(36) NOT NULL,\`quotation_no\` varchar(50) NOT NULL,\`title\` varchar(255),\`date\` timestamp NOT NULL,\`valid_until\` timestamp NULL DEFAULT NULL,\`customer_id\` varchar(36),\`status\` varchar(50) NOT NULL DEFAULT 'Draft',\`html_content\` text,\`structured_data\` json,\`total_amount\` decimal(12,2),\`created_at\` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,\`updated_at\` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,\`deleted_at\` timestamp NULL DEFAULT NULL,CONSTRAINT \`quotations_id\` PRIMARY KEY(\`id\`));
CREATE TABLE IF NOT EXISTS \`eway_bills\` (\`id\` varchar(36) NOT NULL,\`bill_id\` varchar(36),\`eway_bill_number\` varchar(50) NOT NULL,\`eway_bill_date\` timestamp NOT NULL,\`valid_until\` timestamp NOT NULL,\`status\` enum('generated','active','cancelled','expired') NOT NULL DEFAULT 'generated',\`doc_type\` varchar(20) NOT NULL DEFAULT 'INV',\`doc_number\` varchar(50) NOT NULL,\`doc_date\` varchar(20) NOT NULL,\`supply_type\` enum('O','I') NOT NULL DEFAULT 'O',\`sub_supply_type\` varchar(50) NOT NULL DEFAULT 'Supply',\`from_gstin\` varchar(15) NOT NULL,\`from_name\` varchar(255) NOT NULL,\`from_address\` text,\`from_place\` varchar(100),\`from_pincode\` varchar(10),\`from_state_code\` int,\`to_gstin\` varchar(15),\`to_name\` varchar(255) NOT NULL,\`to_address\` text,\`to_place\` varchar(100),\`to_pincode\` varchar(10),\`to_state_code\` int,\`total_value\` decimal(12,2) NOT NULL,\`cgst_value\` decimal(12,2) DEFAULT '0.00',\`sgst_value\` decimal(12,2) DEFAULT '0.00',\`igst_value\` decimal(12,2) DEFAULT '0.00',\`cess_value\` decimal(12,2) DEFAULT '0.00',\`transporter_id\` varchar(50),\`transporter_name\` varchar(255),\`transporter_doc_no\` varchar(50),\`transporter_doc_date\` varchar(20),\`transport_mode\` enum('1','2','3','4') NOT NULL DEFAULT '1',\`distance_km\` int NOT NULL DEFAULT 0,\`vehicle_no\` varchar(20),\`vehicle_type\` enum('R','O') NOT NULL DEFAULT 'R',\`cancel_reason\` text,\`cancel_date\` timestamp NULL DEFAULT NULL,\`generated_by\` varchar(36),\`payload_json\` json,\`response_json\` json,\`pdf_path\` varchar(500),\`created_at\` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,\`updated_at\` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,\`deleted_at\` timestamp NULL DEFAULT NULL,CONSTRAINT \`eway_bills_id\` PRIMARY KEY(\`id\`),CONSTRAINT \`eway_bills_eway_bill_number_unique\` UNIQUE(\`eway_bill_number\`));
CREATE TABLE IF NOT EXISTS \`eway_bill_logs\` (\`id\` varchar(36) NOT NULL,\`eway_bill_id\` varchar(36) NOT NULL,\`action\` varchar(50) NOT NULL,\`status\` enum('success','failure') NOT NULL,\`request_payload\` json,\`response_payload\` json,\`error_message\` text,\`created_at\` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,CONSTRAINT \`eway_bill_logs_id\` PRIMARY KEY(\`id\`));
CREATE TABLE IF NOT EXISTS \`idempotency_keys\` (\`key\` varchar(255) NOT NULL,\`resource_type\` enum('sale','purchase','tax','quotation') NOT NULL DEFAULT 'sale',\`bill_id\` varchar(36),\`bill_number\` varchar(50),\`status\` enum('pending','completed','failed') NOT NULL DEFAULT 'pending',\`response_code\` int NOT NULL DEFAULT 200,\`response_body\` json,\`error_message\` text,\`created_at\` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,\`updated_at\` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,CONSTRAINT \`idempotency_keys_key\` PRIMARY KEY(\`key\`));
        `;
        const queries = schemaSql.split(';').filter(q => q.trim().length > 0);
        for (const query of queries) {
          try {
            await db.execute(sql.raw(query));
          } catch (e: any) {
            if (!e.message.includes("already exists")) {
              app.log.error("Migration query failed:");
              app.log.error(e);
              if (e.cause) app.log.error("Underlying cause: " + e.cause);
            }
          }
        }

        // Column updates
        try {
          await db.execute(sql.raw("ALTER TABLE `parties` ADD COLUMN `customer_type` ENUM('retailer','wholesaler') DEFAULT 'retailer'"));
        } catch (e) {}
        try {
          await db.execute(sql.raw("ALTER TABLE `parties` ADD COLUMN `supplier_type` ENUM('retailer','wholesaler') DEFAULT 'retailer'"));
        } catch (e) {}
        try {
          await db.execute(sql.raw("ALTER TABLE `bills` ADD COLUMN `party_name` varchar(255)"));
        } catch (e) {}
        try {
          await db.execute(sql.raw("ALTER TABLE `bills` ADD COLUMN `party_address` text"));
        } catch (e) {}
        try {
          await db.execute(sql.raw("ALTER TABLE `bills` ADD COLUMN `payment_mode` varchar(50) DEFAULT 'Cash'"));
        } catch (e) {}
        try {
          await db.execute(sql.raw("ALTER TABLE `bills` ADD COLUMN `advance_amount` decimal(12,2) DEFAULT '0.00'"));
        } catch (e) {}
        try {
          await db.execute(sql.raw("ALTER TABLE `bills` ADD COLUMN `online_payment_amount` decimal(12,2) DEFAULT '0.00'"));
        } catch (e) {}
        try {
          await db.execute(sql.raw("ALTER TABLE `bills` ADD COLUMN `language` varchar(10) DEFAULT 'en'"));
        } catch (e) {}
        try {
          await db.execute(sql.raw("ALTER TABLE `bills` ADD COLUMN `supplier_type` enum('retailer','wholesaler') DEFAULT 'wholesaler'"));
        } catch (e) {}
        try {
          await db.execute(sql.raw("ALTER TABLE `bill_items` ADD COLUMN `display_order` int NOT NULL DEFAULT 0"));
        } catch (e) {}

        // Ensure name_tamil exists in expense_categories (if table was created before the column was added)
        try {
          await db.execute(sql.raw("ALTER TABLE \`expense_categories\` ADD COLUMN \`name_tamil\` varchar(255)"));
          app.log.info("Migrated expense_categories: added name_tamil");
        } catch (e: any) {
          // Ignore if column already exists
        }

        // Insert default expense categories
        try {
          await db.execute(sql.raw(`
            INSERT IGNORE INTO \`expense_categories\` (\`id\`, \`name\`) VALUES
            ('e1a10000-0000-0000-0000-000000000001', 'Rent'),
            ('e1a10000-0000-0000-0000-000000000002', 'Salary'),
            ('e1a10000-0000-0000-0000-000000000003', 'Transport'),
            ('e1a10000-0000-0000-0000-000000000004', 'Utilities'),
            ('e1a10000-0000-0000-0000-000000000005', 'Miscellaneous')
          `));
          app.log.info("Inserted default expense categories");
        } catch (e: any) {}

        // Auto-fix legacy string categories in expenses table
        try {
          await db.execute(sql.raw(`
            UPDATE expenses e
            JOIN expense_categories ec ON ec.name = e.category_id
            SET e.category_id = ec.id
          `));
        } catch (e: any) {}
        
        // Ensure name_tamil column exists in MySQL
        try {
          await db.execute("ALTER TABLE parties ADD COLUMN name_tamil VARCHAR(255) NULL" as any);
        } catch (e) {
          // Ignore error if column already exists
        }

        try {
          await db.execute(sql.raw("ALTER TABLE `inventory_categories` ADD COLUMN `name_tamil` varchar(255)"));
        } catch (e) {
          // Ignore error if column already exists
        }

        try {
          await db.execute(sql.raw("ALTER TABLE `inventory_items` ADD COLUMN `name_tamil` varchar(255)"));
        } catch (e) {
          // Ignore error if column already exists
        }
        
        // Ensure html_content is LONGTEXT to prevent truncation of base64 images
        try {
          await db.execute("ALTER TABLE quotations MODIFY COLUMN html_content LONGTEXT" as any);
        } catch (e) {
          // Ignore error if column doesn't exist yet
        }

        // Ensure bills.bill_class enum has all required values including debit_note and credit_note
        try {
          await db.execute("ALTER TABLE bills MODIFY COLUMN bill_class ENUM('tax','rough','eway','debit_note','credit_note') NOT NULL" as any);
        } catch (e) {
          // Ignore error
        }

        // Ensure dispatch_from_name and dispatch_from_address columns exist in bills
        try {
          await db.execute(sql.raw("ALTER TABLE `bills` ADD COLUMN `dispatch_from_name` varchar(255)"));
        } catch (e) {
          // Ignore error if column already exists
        }
        try {
          await db.execute(sql.raw("ALTER TABLE `bills` ADD COLUMN `dispatch_from_address` text"));
        } catch (e) {
          // Ignore error if column already exists
        }

        // Ensure shipping columns exist in bills
        try {
          await db.execute(sql.raw("ALTER TABLE `bills` ADD COLUMN `shipping_name` varchar(255)"));
        } catch (e) {}
        try {
          await db.execute(sql.raw("ALTER TABLE `bills` ADD COLUMN `shipping_address` text"));
        } catch (e) {}
        try {
          await db.execute(sql.raw("ALTER TABLE `bills` ADD COLUMN `shipping_gstin` varchar(15)"));
        } catch (e) {}
        try {
          await db.execute(sql.raw("ALTER TABLE `bills` ADD COLUMN `shipping_phone` varchar(20)"));
        } catch (e) {}
        try {
          await db.execute(sql.raw("ALTER TABLE `bills` ADD COLUMN `reference_number` varchar(100)"));
        } catch (e) {}
        try {
          await db.execute(sql.raw("ALTER TABLE `bills` ADD COLUMN `reference_date` varchar(50)"));
        } catch (e) {}
        try {
          await db.execute(sql.raw("ALTER TABLE `bill_items` ADD COLUMN `sort_order` int NOT NULL DEFAULT 0"));
        } catch (e) {}
        
        // Find existing parties without nameTamil
        const allParties = await db.query.parties.findMany();
        for (const party of allParties) {
          if (!party.nameTamil && party.name) {
            const translated = transliterateEnglishToTamil(party.name);
            if (translated) {
              await db.update(parties)
                .set({ nameTamil: translated })
                .where(eq(parties.id, party.id));
            }
          }
        }

        // --- ONE-TIME AUTO-FIX FOR GARBLED TAMIL DATA (CP850 BUG) ---
        function fixGarbledTamil(str: string | null | undefined): string | null {
          if (!str || !/[ÓÃÂâàá]/i.test(str)) return null;
          const cp850 = [
            0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31,
            32,33,34,35,36,37,38,39,40,41,42,43,44,45,46,47,48,49,50,51,52,53,54,55,56,57,58,59,60,61,62,63,
            64,65,66,67,68,69,70,71,72,73,74,75,76,77,78,79,80,81,82,83,84,85,86,87,88,89,90,91,92,93,94,95,
            96,97,98,99,100,101,102,103,104,105,106,107,108,109,110,111,112,113,114,115,116,117,118,119,120,121,122,123,124,125,126,127,
            0x00C7,0x00FC,0x00E9,0x00E2,0x00E4,0x00E0,0x00E5,0x00E7,0x00EA,0x00EB,0x00E8,0x00EF,0x00EE,0x00EC,0x00C4,0x00C5,
            0x00C9,0x00E6,0x00C6,0x00F4,0x00F6,0x00F2,0x00FB,0x00F9,0x00FF,0x00D6,0x00DC,0x00F8,0x00A3,0x00D8,0x00D7,0x0192,
            0x00E1,0x00ED,0x00F3,0x00FA,0x00F1,0x00D1,0x00AA,0x00BA,0x00BF,0x00AE,0x00AC,0x00BD,0x00BC,0x00A1,0x00AB,0x00BB,
            0x2591,0x2592,0x2593,0x2502,0x2524,0x00C1,0x00C2,0x00C0,0x00A9,0x2563,0x2551,0x2557,0x255D,0x00A2,0x00A5,0x2510,
            0x2514,0x2534,0x252C,0x251C,0x2500,0x253C,0x00E3,0x00C3,0x255A,0x2554,0x2569,0x2566,0x2560,0x2550,0x256C,0x00A4,
            0x00F0,0x00D0,0x00CA,0x00CB,0x00C8,0x0131,0x00CD,0x00CE,0x00CF,0x2518,0x250C,0x2588,0x2584,0x00A6,0x00CC,0x2580,
            0x00D3,0x00DF,0x00D4,0x00D2,0x00F5,0x00D5,0x00B5,0x00FE,0x00DE,0x00DA,0x00DB,0x00D9,0x00FD,0x00DD,0x00AF,0x00B4,
            0x00AD,0x00B1,0x2017,0x00BE,0x00B6,0x00A7,0x00F7,0x00B8,0x00B0,0x00A8,0x00B7,0x00B9,0x00B3,0x00B2,0x25A0,0x00A0
          ];
          const map = new Map<number, number>();
          cp850.forEach((unicode, byte) => map.set(unicode, byte));
          
          let hasChange = false;
          const bytes: number[] = [];
          for (let i = 0; i < str.length; i++) {
            const code = str.charCodeAt(i);
            if (code === 0xFE0F || code === 0x200D) continue; // Skip zero-width joiners
            if (map.has(code)) {
              bytes.push(map.get(code)!);
              hasChange = true;
            } else {
              bytes.push(code > 255 ? 63 : code);
            }
          }
          if (!hasChange) return null;
          try {
            const decoded = new TextDecoder('utf-8').decode(new Uint8Array(bytes));
            return decoded.includes('\uFFFD') ? null : decoded;
          } catch {
            return null;
          }
        }

        try {
          const { inventoryItems, inventoryCategories, billItems, expenseCategories, expenses, quotations } = await import("./db/schema.js");
          
          // 1. Inventory Items
          const items = await db.query.inventoryItems.findMany();
          for (const item of items) {
            let changed = false;
            let newName = item.name;
            let newNameTamil = item.nameTamil;
            
            const fixedName = fixGarbledTamil(item.name);
            if (fixedName) {
              newName = fixedName;
              changed = true;
            }
            
            const fixedNameTamil = fixGarbledTamil(item.nameTamil);
            if (fixedNameTamil) {
              newNameTamil = fixedNameTamil;
              changed = true;
            }
            
            if (changed) {
              await db.update(inventoryItems)
                .set({ name: newName, nameTamil: newNameTamil })
                .where(eq(inventoryItems.id, item.id));
              app.log.info(`Fixed garbled text in inventory item: ${item.id}`);
            }
          }
          
          // 2. Inventory Categories
          const categories = await db.query.inventoryCategories.findMany();
          for (const cat of categories) {
            const fixedName = fixGarbledTamil(cat.name);
            if (fixedName) {
              await db.update(inventoryCategories)
                .set({ name: fixedName })
                .where(eq(inventoryCategories.id, cat.id));
              app.log.info(`Fixed garbled text in category: ${cat.id}`);
            }
          }

          // 3. Parties
          for (const party of allParties) {
            let changed = false;
            let newName = party.name;
            let newNameTamil = party.nameTamil;
            
            const fixedName = fixGarbledTamil(party.name);
            if (fixedName) {
              newName = fixedName;
              changed = true;
            }
            
            const fixedNameTamil = fixGarbledTamil(party.nameTamil);
            if (fixedNameTamil) {
              newNameTamil = fixedNameTamil;
              changed = true;
            }
            
            if (changed) {
              await db.update(parties)
                .set({ name: newName, nameTamil: newNameTamil })
                .where(eq(parties.id, party.id));
              app.log.info(`Fixed garbled text in party: ${party.id}`);
            }
          }

          // 4. Bill Items
          const bItems = await db.query.billItems.findMany();
          for (const bi of bItems) {
            const fixedName = fixGarbledTamil(bi.itemName);
            if (fixedName) {
              await db.update(billItems)
                .set({ itemName: fixedName })
                .where(eq(billItems.id, bi.id));
              app.log.info(`Fixed garbled text in bill item: ${bi.id}`);
            }
          }

          // 5. Expense Categories
          const expCats = await db.query.expenseCategories.findMany();
          for (const ec of expCats) {
            const fixedName = fixGarbledTamil(ec.name);
            if (fixedName) {
              await db.update(expenseCategories)
                .set({ name: fixedName })
                .where(eq(expenseCategories.id, ec.id));
              app.log.info(`Fixed garbled text in expense category: ${ec.id}`);
            }
          }

          // 6. Expenses
          const exps = await db.query.expenses.findMany();
          for (const ex of exps) {
            const fixedDesc = fixGarbledTamil(ex.description);
            if (fixedDesc) {
              await db.update(expenses)
                .set({ description: fixedDesc })
                .where(eq(expenses.id, ex.id));
              app.log.info(`Fixed garbled text in expense: ${ex.id}`);
            }
          }

          // 7. Quotations
          const quots = await db.query.quotations.findMany();
          for (const q of quots) {
            let changed = false;
            let newTitle = q.title;
            let newContent = q.htmlContent;
            
            const fixedTitle = fixGarbledTamil(q.title);
            if (fixedTitle) {
              newTitle = fixedTitle;
              changed = true;
            }
            
            const fixedContent = fixGarbledTamil(q.htmlContent);
            if (fixedContent) {
              newContent = fixedContent;
              changed = true;
            }

            if (changed) {
              await db.update(quotations)
                .set({ title: newTitle, htmlContent: newContent })
                .where(eq(quotations.id, q.id));
              app.log.info(`Fixed garbled text in quotation: ${q.id}`);
            }
          }

        } catch (e: any) {
          app.log.error("Failed to run garbled Tamil fix migration:", e.message);
        }
        // --- END GARBLED TAMIL FIX ---

        // --- FOOTER COLUMNS MIGRATION ---
        try {
          const { sql } = await import("drizzle-orm");
          // Attempt to add new columns to bills table (if they already exist, MySQL throws ER_DUP_FIELDNAME which we catch and ignore)
          await db.execute(sql.raw(`ALTER TABLE \`bills\` ADD COLUMN \`show_footer_message\` boolean DEFAULT true`));
          await db.execute(sql.raw(`ALTER TABLE \`bills\` ADD COLUMN \`footer_message_english\` text`));
          await db.execute(sql.raw(`ALTER TABLE \`bills\` ADD COLUMN \`footer_message_tamil\` text`));
          app.log.info("Successfully added footer message columns to bills table.");
        } catch (e: any) {
          if (e.code === 'ER_DUP_FIELDNAME') {
             // Already exists, safe to ignore
          } else {
             app.log.error("Failed to add footer columns:", e.message);
          }
        }
        // --- END FOOTER COLUMNS MIGRATION ---
        
        // Seed default admin user if no users exist
        const { users } = await import("./db/schema.js");
        const existingUsers = await db.query.users.findMany({ limit: 1 });
        if (existingUsers.length === 0) {
          const bcrypt = await import("bcryptjs");
          const { v4: uuidv4 } = await import("uuid");
          const salt = await bcrypt.default.genSalt(10);
          const adminPassword = await bcrypt.default.hash("Admin@123", salt);
          await db.insert(users).values({
            id: uuidv4(),
            username: "admin",
            passwordHash: adminPassword,
            role: "admin"
          });
          app.log.info("Default admin user created successfully.");
        }

        // Run category deduplication once during migration
        try {
          await cleanupDuplicateCategories();
        } catch (_) {}

        // Stamp authoritative migration version into settings table
        try {
          await db.execute(sql.raw(`
            INSERT INTO \`settings\` (\`id\`, \`key\`, \`value\`)
            VALUES ('s1a10000-0000-0000-0000-000000000099', 'app_migration_version', '{"version": ${TARGET_MIGRATION_VERSION}}')
            ON DUPLICATE KEY UPDATE \`value\` = '{"version": ${TARGET_MIGRATION_VERSION}}'
          `));
          app.log.info(`[Migration] DB successfully upgraded and stamped at v${TARGET_MIGRATION_VERSION}.`);
        } catch (stampErr: any) {
          app.log.error("Failed to update migration version stamp: " + stampErr.message);
        }
        
      } catch (err) {
        app.log.error(err);
      }
      } // end if (shouldRunMigrations)

        // Periodic cleanup of expired sessions to keep sessions table lean (runs every 6 hours)
        const cleanExpiredSessions = async () => {
          try {
            const { db } = await import("./db/connection.js");
            const { sessions } = await import("./db/schema.js");
            const { lt } = await import("drizzle-orm");
            await db.delete(sessions).where(lt(sessions.expiresAt, new Date()));
          } catch (_) {}
        };
        cleanExpiredSessions().catch(() => {});
        setInterval(cleanExpiredSessions, 6 * 60 * 60 * 1000).unref();
      };
    }

    // Wait for Fastify plugins to load
    await app.ready()

    // Bind to socket if PORT is non-numeric (e.g. Passenger Unix socket / named pipe), otherwise bind to host:port
    const isSocket = isNaN(Number(portEnv))
    const listenOpts = isSocket ? { path: portEnv } : { port: Number(portEnv), host: '0.0.0.0' }
    await app.listen(listenOpts as any)
    app.log.info(`Server successfully started on ${isSocket ? portEnv : `port ${portEnv}`}`)

    // Run DB initialization and migrations in the background so Fastify is ALREADY listening
    // This stops Passenger from spawning multiple processes when DB is connecting
    if (isInstalled && typeof runStartupDbCheckAndMigrations === 'function') {
      runStartupDbCheckAndMigrations().catch((err: any) => {
        app.log.error('[Startup DB Migration Error]', err);
      });
    }
    
  } catch (err) {
    app.log.error(err)
    process.exit(1)
  }
}
start()
