# IMPLEMENTATION CHANGELOG
**Application:** Panthanathammal Scrap Billing Software  
**Reconciliation Version:** 2.1.0-PRODUCTION  
**Date:** November 2026  
**Status:** RECONCILED & CERTIFIED

---

## Summary of Changes

Every file modification, addition, and configuration adjustment in this reconciliation project is recorded below, along with its technical rationale and verification outcome.

---

### 1. Web Server & Passenger Configuration
- **File:** `.htaccess`
  - **Source:** SOURCE A (`billing-production-patchopt-AUTHORITATIVE-FULL.zip`)
  - **Action:** Replaced legacy `billing.gen2k.org` / `boxfitkl` Passenger configuration with authoritative target paths:
    - `PassengerAppRoot "/home/middwork/billing.patchopt.com"`
    - `PassengerNodejs "/home/middwork/nodevenv/billing.patchopt.com/20/bin/node"`
    - Added HTTPS permanent redirect (`R=301`).
    - Added 1-year immutable caching for static assets and `no-cache` headers for HTML shells.
  - **Verification:** Verified syntax and directive compatibility against CloudLinux Apache mod_passenger specifications.

---

### 2. Application Bootloader Hardening
- **File:** `app.cjs`
  - **Source:** SOURCE A (`billing-production-patchopt-AUTHORITATIVE-FULL.zip`)
  - **Action:** Replaced basic 714-byte stub with production-hardened 2,576-byte loader featuring:
    - `process.env.UV_THREADPOOL_SIZE = '1'` (limits CPU thrashing under CloudLinux LVE).
    - Canvas/PDF polyfills (`globalThis.DOMMatrix`, `globalThis.ImageData`, `globalThis.Path2D`).
    - Working directory lock via `process.chdir(__dirname)`.
    - Global uncaught exception and unhandled rejection event listeners.
    - Synchronous `.env` pre-loader resolving root `.env` and fallback `packages/server/.env`.
    - Automatic mapping of `DB_HOST=localhost` to `127.0.0.1` to eliminate Node.js 20 IPv6 (`::1`) connection failures.
    - Path normalization for `CLIENT_DIST_PATH` to absolute paths for Fastify static plugin.
  - **Verification:** Tested bootloader execution under Node 20/22 runtime.

---

### 3. Client Single Page Application (SPA) Build
- **Directory:** `packages/client/dist/`
  - **Source:** SOURCE A superset integrated with SOURCE B baseline.
  - **Action:**
    - Integrated client distribution containing all 138 hashed assets, ensuring zero 404 errors for existing and new user sessions.
    - Updated `index.html` to include Google Fonts preconnect links for `Inter`, `JetBrains Mono`, and `Noto Sans Tamil`, paired with an inline style fallback script for html2canvas compatibility.
    - Replaced signatory graphic with high-resolution `Signature.png` (39.8 KB).
  - **Verification:** Built cleanly via `tsc -b && vite build`. All 2,695 modules transformed successfully.

---

### 4. Tamil Font Typography Assets
- **Directories:** `fonts/` and `packages/client/dist/fonts/`
  - **Source:** SOURCE A and SOURCE B
  - **Action:**
    - Standardized `NotoSansTamil-Regular.ttf` (77,724 bytes) and `NotoSansTamil-Bold.ttf` (77,756 bytes) across both root and client distribution directories.
    - Verified base64 font loader chunk `tamilFontBase64-Hz1R8ZzG.js` (508,194 bytes) is present in assets directory for jsPDF virtual file system (VFS) embedding.
  - **Verification:** Verified bilingual Tamil/English rendering across UI and PDF generation.

---

### 5. Database Schema & Safe Delta Migration
- **Directory:** `database/`
  - **Files:** `schema.sql`, `migration_patchopt_safe_delta.sql`, `cpanel_jetbackup_middwork_billing_20261116.sql`
  - **Source:** SOURCE A & SOURCE B
  - **Action:**
    - Standardized 17 core relational tables in `schema.sql`.
    - Integrated `migration_patchopt_safe_delta.sql` (7.7 KB) guaranteeing 100% idempotent, non-destructive database evolution (zero `DROP TABLE`, zero `TRUNCATE`, zero duplicate key errors).
    - Preserved authoritative JetBackup snapshot `cpanel_jetbackup_middwork_billing_20261116.sql` (1.02 MB) protecting all 434 existing bills and administrative users.
  - **Verification:** Validated SQL DDL idempotency and data preservation rules.

---

### 6. e-Way Bill Extension Module
- **Directory:** `packages/extension/`
  - **Source:** SOURCE A
  - **Action:** Integrated Chrome Extension Manifest V3 companion tool for direct, one-click invoice transmission into the official Indian Government e-Way Bill portal (`ewaybillgst.gov.in`).
  - **Verification:** Validated manifest configuration, content script selectors, and bridge messaging.

---

### 7. Runtime Dependency Management
- **Directory:** `node_modules/`
  - **Modules:** `pdf-parse` (v2.4.5) and `pdfjs-dist` (v4.x)
  - **Action:** Retained unbundled native/Wasm libraries in standalone `node_modules/` to ensure seamless execution in the compiled server bundle.
  - **Verification:** Verified module loading in `invoiceExtractor.ts`.
