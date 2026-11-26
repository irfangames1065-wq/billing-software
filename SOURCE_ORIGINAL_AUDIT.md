# SOURCE ORIGINAL AUDIT (SOURCE B)
**Package Name:** `cpanel-deployment-backup-27mb.ORIGINAL.zip`  
**Role:** Primary Functional Source of Truth  
**Archive Size:** 29,327,933 bytes (27.97 MB)  
**Total Entries:** 819 (749 files, 70 directories)  
**Audit Date:** November 2026  
**Auditor:** Senior Software Architect & Production Specialist

---

## 1. Executive Summary
SOURCE B is the functional baseline and primary source of truth for the billing software application. It represents the fully updated functional implementation featuring complete scrap billing business workflows, weighbridge gross/tare logic, Tamil and English bilingual party rendering, multiple GST rate engines, and client single-page application (SPA) bundles.

---

## 2. Directory Structure & Inventory Overview
The extracted package contains a standalone root deployment structure designed for Node.js web applications:

```text
source-original/
├── .env.example                       # Environment configuration baseline
├── .htaccess                          # CloudLinux Passenger routing directives
├── app.cjs                            # Passenger CJS bootstrap loader
├── cpanel-deploy.sh                   # Deployment script for Linux hosts
├── eng.traineddata                    # Tesseract OCR language model (5.2 MB)
├── logo.png                           # Primary corporate brand logo (120 KB)
├── package.json                       # Standalone application manifest
├── schema.sql                         # Complete relational database DDL schema (14.5 KB)
├── Signature.png                      # Authorised signatory graphic (23.5 KB)
├── node_modules/                      # Unbundled binary/native dependencies
│   ├── pdf-parse/                     # PDF extraction utility
│   └── pdfjs-dist/                    # PDF.js WebAssembly & worker engines
├── packages/
│   ├── client/dist/                   # Vite/React compiled production bundle
│   │   ├── assets/                    # Hashed chunks (75 assets)
│   │   ├── fonts/                     # NotoSansTamil fonts (Regular, Bold)
│   │   └── index.html                 # SPA entry point (2,180 bytes)
│   └── server/dist/                   # Server bundle and compiled modules
│       ├── bundle.cjs                 # Monolithic bundled backend API (4.79 MB)
│       ├── cpanel-setup-db.cjs        # Database setup and migration CLI
│       └── [routes, db, utils, etc.]  # Individual compiled JS, d.ts, and maps
├── public/                            # Static asset uploads and mirrors
│   ├── downloads/                     # Downloadable client tools
│   └── uploads/                       # User-uploaded invoices and graphics
├── tmp/                               # Passenger process communication directory
└── worker-script/                     # Offline Tesseract OCR worker runtime scripts
```

---

## 3. Package Manifest & Dependency Analysis (`package.json`)
The root `package.json` defines the standalone production dependencies required by the Fastify backend:

```json
{
  "name": "billing-app-cpanel",
  "version": "1.0.0",
  "scripts": {
    "start": "node app.cjs"
  },
  "dependencies": {
    "@fastify/cors": "^11.2.0",
    "@fastify/multipart": "^10.1.0",
    "@fastify/secure-session": "^8.3.0",
    "@fastify/static": "^9.1.3",
    "bcryptjs": "^3.0.3",
    "dotenv": "^17.4.2",
    "drizzle-orm": "^0.45.2",
    "fastify": "^5.9.0",
    "mysql2": "^3.22.5",
    "pdf-parse": "^2.4.5",
    "tesseract.js": "^7.0.0",
    "uuid": "^14.0.1"
  }
}
```

### Dependency Findings:
1. **Fastify v5 Architecture:** The backend utilizes Fastify `^5.9.0` with matching modern plugin ecosystem (`@fastify/cors` v11, `@fastify/multipart` v10, `@fastify/static` v9).
2. **Database Engine:** MySQL2 connection pool combined with Drizzle ORM `^0.45.2` for type-safe query generation and migration tracking.
3. **OCR & Parsing Engine:** Tesseract.js `^7.0.0` and `pdf-parse` `^2.4.5` for automatic vendor bill parsing.

---

## 4. Editable Source Code vs Compiled Bundles
- **Compiled Status:** SOURCE B contains pre-compiled, optimized production distribution bundles:
  - Client: Bundled via Vite/Rolldown into `packages/client/dist/`.
  - Server: Bundled via esbuild into CommonJS `packages/server/dist/bundle.cjs`.
- **Typings & Maps:** Includes extensive TypeScript declaration files (`.d.ts`) and source maps (`.js.map`) across `packages/server/dist/`, confirming exact interface signatures, schema definitions, and controller logic.
- **Editable Source Availability:** The active workspace contains the corresponding editable TypeScript source files under `source/client/`, `source/server/`, and `source/shared/`.

---

## 5. Deployment Configuration Audit
- **Bootstrap Loader (`app.cjs`):**
  - Minimal 714-byte script registering basic polyfills (`DOMMatrix`, `ImageData`, `Path2D`) and error handlers before requiring `./packages/server/dist/bundle.cjs`.
- **Passenger Directives (`.htaccess`):**
  - Contains CloudLinux Passenger directives pointing to legacy host `billing.gen2k.org` and user `boxfitkl`.
  - HTTPS rewrite rules and 1-year immutable caching rules for static assets.
  - **Reconciliation Requirement:** Must be updated to point to `billing.patchopt.com` and user `middwork`.

---

## 6. Database Schema Specification (`schema.sql`)
The database schema encompasses 17 core relational tables (14,528 bytes):
1. `bills`: Primary invoice and purchase register with weighbridge fields, bilingual text, payment status, and delivery terms.
2. `bill_items`: Line-item breakdown with HSN codes, quantity, unit rates, tax rates, and discounts.
3. `parties`: Suppliers and customers supporting Tamil (`name_tamil`) and English names, GSTIN, phone, and address.
4. `party_ledgers`: Audit-grade financial ledger tracking debit, credit, and running balance.
5. `inventory_items`: Stock keeping units (SKUs), low-stock thresholds, and categorised pricing.
6. `inventory_categories`: Classification hierarchy with sort order and Tamil translations.
7. `expenses` & `expense_categories`: Operational expenditure tracking.
8. `quotations`: Quotation generation and rich-text storage.
9. `tax_details`: Tax breakdown ledger linking to bills.
10. `payments`: Direct payment reconciliation entries.
11. `users` & `sessions`: Authentication credentials and session tokens.
12. `settings`: System configurations stored as JSON key-value pairs.
13. `eway_bills` & `eway_bill_logs`: Statutory transport documentation and audit trail.
14. `idempotency_keys`: Prevents duplicate bill creation on network retries.

---

## 7. Asset Verification
- **Tamil Typography:** `NotoSansTamil-Regular.ttf` and `NotoSansTamil-Bold.ttf` present in `packages/client/dist/fonts/`.
- **Base64 Font Loader:** `tamilFontBase64-Hz1R8ZzG.js` (508 KB) present in client assets for offline jsPDF embedding.
- **OCR Models:** `eng.traineddata` (5,199,098 bytes) present in root.
- **Worker Scripts:** Fully populated `worker-script/` directory for browser and Node.js environments.
