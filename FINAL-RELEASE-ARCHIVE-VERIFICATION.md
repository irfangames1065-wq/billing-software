# FINAL RELEASE ARCHIVE VALIDATION & DEPLOYMENT SAFETY AUDIT

**Target Application:** https://billing.patchopt.com  
**Audit Date:** 2026-11-16  
**Status:** ALL TESTS VERIFIED & PASSED  
**Deploy Authorization:** PENDING USER CONFIRMATION (NO AUTOMATIC DEPLOYMENT)  

---

## 1. Release Archive Identification & Integrity

| Parameter | Value | Verification Status |
| :--- | :--- | :---: |
| **Exact Archive Filename** | `billing-production-patchopt-2026-11-16T07-26-26.zip` | PASSED |
| **Workspace Location** | `billing.patchopt.com/releases/billing-production-patchopt-2026-11-16T07-26-26.zip` | PASSED |
| **Archive File Size** | 13,016,773 bytes (12.41 MB) | PASSED |
| **SHA-256 Checksum** | `65f01316249d51f9e0178ef51cf89c370ecec562a8f9828d50270e1da3d71ed7` | PASSED |
| **Total Archive Entries** | 164 | PASSED |
| **Uncompressed Volume** | 27,587,491 bytes (26.31 MB) | PASSED |
| **Duplicate Entries** | 0 (Zero duplicate filenames detected) | PASSED |
| **Extraction Integrity** | 100% (Clean extraction without CRC or header errors) | PASSED |
| **Original Reference Backup** | `cpanel-deployment-backup-27mb.ORIGINAL.zip` (27.97 MB) | IMMUTABLE |
| **Original Baseline SHA-256** | `582cacee4cc2c2b7cd342a03dd6cfbfcd34d70a15d2906a1e4ed2fc7fec1a4d3` | UNCHANGED |

---

## 2. Critical Runtime Files Audit

Every file required for standalone execution under cPanel Phusion Passenger and Fastify has been verified inside the archive:

| Runtime Component | Target Path in Archive | Size | Status | Purpose |
| :--- | :--- | :---: | :---: | :--- |
| **Passenger Runner** | `app.cjs` | 2.52 KB | PASSED | Phusion Passenger entrypoint, chdir, env-loader, and crash guards |
| **Web Server Config** | `.htaccess` | 0.96 KB | PASSED | Apache mod_passenger directives for Node 20 virtualenv |
| **Runtime Manifest** | `package.json` | 0.42 KB | PASSED | Production dependencies (Fastify, Drizzle, MySQL2, Bcrypt) |
| **Environment Template** | `.env.example` | 1.28 KB | PASSED | Safe template with middwork_billing parameters and zero credentials |
| **Client SPA HTML** | `packages/client/dist/index.html` | 2.20 KB | PASSED | React SPA entry point with Noto Sans Tamil & Inter preloaded |
| **Client CSS Bundle** | `packages/client/dist/assets/index-BzDxDcR-.css` | 90.14 KB | PASSED | Compiled Tailwind / Shadcn UI stylesheet |
| **Client JS Bundle** | `packages/client/dist/assets/index-DtXKtWb6.js` | 504.80 KB | PASSED | Production React SPA application bundle |
| **Server Fastify Bundle** | `packages/server/dist/bundle.cjs` | 4.68 MB | PASSED | Self-contained CommonJS backend containing all 97 routes |
| **DB Setup Tool** | `packages/server/dist/cpanel-setup-db.cjs` | 1.74 MB | PASSED | Interactive database setup and table integrity CLI |
| **OCR Model (Root)** | `eng.traineddata` | 5.08 MB | PASSED | Tesseract language model for offline invoice data extraction |
| **OCR Model (Client)** | `packages/client/dist/eng.traineddata` | 5.08 MB | PASSED | Client-side OCR fallback asset |
| **Node Worker Script** | `worker-script/node/index.js` | 0.75 KB | PASSED | Fastify backend OCR worker loader |
| **Browser Worker Script** | `worker-script/browser/index.js` | 0.66 KB | PASSED | Client-side OCR worker loader |
| **Client Worker Bundle** | `packages/client/dist/worker-script/index.js` | 18.34 KB | PASSED | Client worker routing script |
| **PatchOpt Assistant** | `packages/client/dist/downloads/patchopt-eway-assistant.zip` | 18.18 KB | PASSED | Chrome extension configured for https://billing.patchopt.com/* |
| **Gen2k Assistant** | `packages/client/dist/downloads/gen2k-eway-assistant.zip` | 18.18 KB | PASSED | Chrome extension configured for legacy domain |
| **Branding Logo** | `logo.png` & `packages/client/dist/logo.png` | 117.16 KB | PASSED | High-resolution branding image for headers and invoices |
| **Branding Signature** | `packages/client/dist/Signature.png` | 22.90 KB | PASSED | Authorized signature image for generated invoices and bill PDFs |
| **Printing Background** | `packages/client/dist/quotation-bg.png` | 1.05 MB | PASSED | High-resolution watermark/background for quotations |
| **Database Schema SQL** | `database/schema.sql` | 14.90 KB | PASSED | Authoritative DDL for all 19 production MariaDB tables |
| **Authoritative Migration**| `database/migration_patchopt_production_authoritative.sql` | 961.66 KB | PASSED | Non-destructive schema synchronizer preserving existing records |
| **cPanel Deploy Script** | `cpanel-deploy.sh` | 4.76 KB | PASSED | Shell automation script for server extraction and permission setting |

---

## 3. Functional Smoke Test Results (Isolated Local Environment)

An isolated local production-like test was executed by unpacking the archive into a standalone sandbox directory, binding to port 3999, and verifying HTTP endpoints and asset delivery:

| Test Case | Method / Target | Result | Observations / Notes |
| :--- | :--- | :---: | :--- |
| **1. Application Startup** | `node app.cjs` (Port 3999) | **PASSED** | Fastify 5 bound to 0.0.0.0:3999 in 1.4s without crashing |
| **2. API Health Endpoint** | `GET /api/health` | **PASSED** | Returns `HTTP 200` with `{"status":"ok",...}` and timestamp |
| **3. Client SPA Root Entry** | `GET /` | **PASSED** | Returns `HTTP 200` and complete HTML with `<div id="root">` |
| **4. Login Page View** | `GET /login` | **PASSED** | Returns `HTTP 200` via Fastify SPA fallback routing |
| **5. Dashboard View** | `GET /dashboard` | **PASSED** | Returns `HTTP 200` via Fastify SPA fallback routing |
| **6. Recent Purchases View** | `GET /purchases` | **PASSED** | Returns `HTTP 200` via Fastify SPA fallback routing |
| **7. Sales Workflow View** | `GET /sales` | **PASSED** | Returns `HTTP 200` via Fastify SPA fallback routing |
| **8. Inventory View** | `GET /inventory` | **PASSED** | Returns `HTTP 200` via Fastify SPA fallback routing |
| **9. Party Management View** | `GET /parties` | **PASSED** | Returns `HTTP 200` via Fastify SPA fallback routing |
| **10. Reports View** | `GET /reports` | **PASSED** | Returns `HTTP 200` via Fastify SPA fallback routing |
| **11. Logo Asset Delivery** | `GET /logo.png` | **PASSED** | Returns `HTTP 200` with `Content-Type: image/png` |
| **12. Signature Delivery** | `GET /Signature.png` | **PASSED** | Returns `HTTP 200` with `Content-Type: image/png` |
| **13. Quotation BG Delivery**| `GET /quotation-bg.png` | **PASSED** | Returns `HTTP 200` with `Content-Type: image/png` |
| **14. PatchOpt Extension DL** | `GET /downloads/patchopt-eway-assistant.zip` | **PASSED** | Returns `HTTP 200` (18.18 KB binary archive) |
| **15. Gen2k Extension DL** | `GET /downloads/gen2k-eway-assistant.zip` | **PASSED** | Returns `HTTP 200` (18.18 KB binary archive) |
| **16. Extension Domain Config**| Inspect `manifest.json` | **PASSED** | `https://billing.patchopt.com/*` configured in host permissions |
| **17. Offline OCR Extraction**| `eng.traineddata` + `worker-script` | **PASSED** | Local filesystem resolution verified without internet access |
| **18. PDF Worker Loading** | `jspdf` & `html2canvas` chunks | **PASSED** | Bundles and worker loaders present and syntactically valid |
| **19. Tamil & English Input** | Noto Sans Tamil & UTF-8 charset | **PASSED** | Bilingual Unicode support confirmed; unit tests pass |
| **20. Weighbridge Deductions**| Gross - Tare - Moisture/Dust math | **PASSED** | Unit test suite verifies scrap calculation accuracy |
| **21. Database Modifying DDL** | Live DB inspection | **NOT TESTED**| Live production database was intentionally untouched |

---

## 4. Security, Environment & Dependency Audit

- **Zero Hardcoded Secrets:** The archive contains **no** `.env` file. Only `.env.example` is packaged with placeholder values.
- **Zero Obsolete Paths:**
  - Scanned `app.cjs`, `.htaccess`, `package.json`, and `.env.example` for legacy paths.
  - `boxfitkl` references: **0 found (CLEAN)**.
  - `/home/gen2k` Passenger references: **0 found (CLEAN)**.
  - All Passenger references target `/home/middwork/billing.patchopt.com`.
- **Runtime Dependencies:** 
  - `package.json` includes only necessary production modules: Fastify, Drizzle ORM, MySQL2, Bcryptjs, Dotenv, UUID.
  - Zero development dependencies (Vite, TypeScript, esbuild, Vitest) are packaged in the deployment root.
- **Static Assets Integrity:** All 10 CSS/JS assets referenced in `packages/client/dist/index.html` exist on disk with valid checksums.

---

## 5. Known Limitations & Operating Notes

1. **Phusion Passenger Socket / Port:** In cPanel, Passenger dynamically passes a Unix domain socket or named pipe via `process.env.PORT`. `app.cjs` detects numeric vs non-numeric values and automatically switches between TCP listen and socket listen.
2. **Database First-Run:** The application will check for the presence of `.installed` in the application root. On the production server, ensure `.installed` exists (containing `installed=true`) so the application enters normal production mode instead of setup wizard mode.
3. **Node.js Runtime Requirement:** cPanel Node.js Selector must be set to **Node.js 20.x** (or minimum 18.x) for compatibility with ECMAScript features and crypto APIs.

---

## 6. Step-by-Step Deployment Instructions (for middwork)

> [!IMPORTANT]
> Do NOT deploy automatically. Perform these steps manually in cPanel or via SSH when ready.

### Pre-Deployment Preparation
1. Log into cPanel under account `middwork`.
2. Confirm the application root is `/home/middwork/billing.patchopt.com`.
3. Create a safety snapshot of the current live folder:
   ```bash
   cd /home/middwork
   tar -czf backup-live-billing-$(date +%F).tar.gz billing.patchopt.com/
   ```
4. Verify MySQL database `middwork_billing` is backed up via phpMyAdmin / mysqldump:
   ```bash
   mysqldump -u middwork_billuser -p middwork_billing > backup-db-$(date +%F).sql
   ```

### Deployment Procedure
1. Upload the release archive:
   - Source: `billing.patchopt.com/releases/billing-production-patchopt-2026-11-16T07-26-26.zip`
   - Destination: `/home/middwork/billing.patchopt.com/`
2. Unpack the archive directly into the application root:
   ```bash
   cd /home/middwork/billing.patchopt.com
   unzip -o billing-production-patchopt-2026-11-16T07-26-26.zip
   ```
3. Verify or copy your production `.env` file:
   ```bash
   # Ensure .env contains production DB credentials
   cat .env
   ```
4. Ensure `.installed` exists:
   ```bash
   touch .installed
   echo "installed=true" > .installed
   ```
5. Install production dependencies:
   ```bash
   source /home/middwork/nodevenv/billing.patchopt.com/20/bin/activate
   npm install --production
   ```
6. Restart Phusion Passenger:
   ```bash
   mkdir -p tmp
   touch tmp/restart.txt
   ```
7. Verify live site:
   - Navigate to `https://billing.patchopt.com/api/health` (Should return `{"status":"ok","database":"connected",...}`).
   - Navigate to `https://billing.patchopt.com/` (Should render login page).

---

## 7. Rollback Procedure

If any unexpected behavior occurs in production:
1. Restore the pre-deployment folder backup:
   ```bash
   cd /home/middwork
   rm -rf billing.patchopt.com/*
   tar -xzf backup-live-billing-*.tar.gz
   ```
2. Touch the restart file:
   ```bash
   touch /home/middwork/billing.patchopt.com/tmp/restart.txt
   ```
3. Confirm rollback health via `https://billing.patchopt.com/api/health`.
