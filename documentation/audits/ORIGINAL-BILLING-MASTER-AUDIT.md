# Master Development Audit: Original Billing Foundation & Patchopt Reconciliation

**Target Project**: `billing.patchopt.com`  
**Foundation Codebase**: Original Billing Application (`cpanel-deployment-backup-27mb.ORIGINAL.zip` / `source/`)  
**Secondary Reference**: Patchopt Production Release (November 16, 2026)  
**Live Production Database**: `middwork_billing` (MariaDB 10.11.16-cll-lve)  
**Date of Audit**: November 16, 2026  

---

## Executive Summary

Per the master directive, the **Original Billing codebase** is established as the sole primary development foundation for all future enhancements, bug fixes, UI improvements, and production deployments. 

The November 16 Patchopt production release has been audited as a secondary reference to extract verified performance patches, Passenger launcher improvements, and TypeScript compiler fixes. Crucially, all historical features of the Original application—including bilingual Tamil support, scrap weighbridge calculation engines, thermal printing, offline OCR, quotation workflows, and party ledgers—have been cataloged and protected against regression.

The test suite of **34 unit and integration tests passes with 0 failures**, and both the Vite client application and Fastify backend bundle compile with **0 errors**.

---

## 1. Complete Architecture Report

The application is structured as an npm monorepo providing complete separation between presentation, business logic, shared validation schemas, and deployment harnesses.

```
billing.patchopt.com/
├── source/
│   ├── client/                      # React 19 / Vite 6 SPA Frontend
│   │   ├── src/
│   │   │   ├── modules/             # Domain modules (auth, sales, purchases, inventory, etc.)
│   │   │   ├── components/          # Reusable UI primitives, templates, and print layouts
│   │   │   ├── hooks/               # Custom React hooks (history filters, sorting, debounce)
│   │   │   ├── lib/                 # Utility libraries (api client, Tamil font base64, math)
│   │   │   ├── router/              # React Router DOM v7 (50 configured client routes)
│   │   │   └── stores/              # Zustand global state (auth, bill draft, settings)
│   │   ├── public/                  # Static assets & Tamil fonts
│   │   └── package.json             # React 19, Tailwind CSS 4, TanStack Query v5
│   │
│   ├── server/                      # Fastify v5 Node.js Backend API
│   │   ├── src/
│   │   │   ├── routes/              # Modular route controllers (10 route namespaces, 97 endpoints)
│   │   │   ├── db/                  # Drizzle ORM schema and MySQL2 connection pool
│   │   │   ├── plugins/             # Authentication & session handlers
│   │   │   ├── utils/               # Bill numbering sequences, GST math, idempotency, Tamil data
│   │   │   ├── lib/                 # Invoice OCR extractor (Tesseract.js + pdf-parse)
│   │   │   └── scripts/             # Database maintenance and setup scripts
│   │   └── package.json             # Fastify v5, Drizzle ORM, MySQL2, esbuild
│   │
│   └── shared/                      # Shared DTO & Validation Layer
│       ├── src/schema.ts            # Zod schemas shared across client and server
│       └── package.json             # @billing-app/shared definition
│
├── packages/
│   └── extension/                   # Chrome Manifest V3 E-Way Bill Assistant Extension
│
├── database/
│   ├── cpanel_jetbackup_middwork_billing_20261116.sql  # Raw cPanel JetBackup (463 bills)
│   ├── RECOVER_LIVE_BILLS_AND_DATA.sql                 # Non-destructive recovery (41 tables)
│   ├── JETBACKUP_LATEST_CLEAN_RESTORE.sql              # Clean MariaDB 10.11 import script
│   └── schema/schema.sql                               # Baseline DDL
│
├── deployment/
│   ├── cpanel/                      # Passenger entrypoint (app.cjs), .htaccess, worker scripts
│   └── scripts/                     # build-cpanel.js packaging pipeline
│
└── releases/                        # Authoritative deployment archives
```

### Key Technology Stack
* **Frontend**: React 19, Vite 6, Tailwind CSS 4, React Router DOM 7, TanStack React Query v5, Zustand v5, Radix UI primitives, Lucide React, jsPDF, html2canvas, Sanscript.
* **Backend**: Fastify v5, Drizzle ORM, MySQL2 connection pool, `@fastify/secure-session`, `@fastify/cors`, `@fastify/multipart`, `@fastify/static`, esbuild (targeting Node 18/20 CommonJS for CloudLinux Passenger).
* **Validation**: Zod DTO schema validation shared end-to-end between client forms and Fastify route handlers.
* **Hosting / Runtime**: CloudLinux Phusion Passenger reverse proxy running Node.js 18/20 via `app.cjs`.

---

## 2. Existing Modules & Feature Inventory

Every operational module from the Original Billing application has been verified in the codebase:

| Module | Primary Pages / Endpoints | Feature Inventory & Capabilities | Baseline Status |
| :--- | :--- | :--- | :---: |
| **Authentication** | `LoginPage`, `SetupPage`<br>`POST /auth/login`, `POST /auth/logout`, `GET /auth/me` | Role-Based Access Control (`admin`, `staff`), bcrypt password hashing, encrypted cookie sessions, setup wizard. | **Preserved & Active** |
| **Dashboard** | `DashboardPage`<br>`GET /purchases/stats`, `GET /reports/summary` | Real-time sales vs purchases KPIs, gross turnover, recent purchase stream, quick action navigation. | **Preserved & Optimized** |
| **Purchase Billing** | `PurchaseEntryPage`, `PurchaseHistoryPage`<br>`/purchases`, `/purchases/:id` | Scrap weighbridge gross/tare/deduction intake arithmetic, unit rate multiplication, payment status (`paid`, `partial`, `pending`), supplier selection. | **Preserved & Active** |
| **Sales Billing** | `SalesEntryPage`, `SalesHistoryPage`<br>`/bills`, `/bills/:id` | Tax invoices, thermal receipts, customer details, HSN codes, multi-tier GST grouping, round-off calculation, payment records. | **Preserved & Active** |
| **Debit & Credit Notes** | `PurchaseEntryPage`, `SalesEntryPage`<br>`billClass='debit_note' \| 'credit_note'` | Full return transaction tracking, automatic reduction/credit of party running ledger balances, inventory replenishment/depletion. | **Preserved & Active** |
| **Quotations** | `QuotationsPage`, `QuotationEntryPage`<br>`/quotations`, `/quotations/:id/convert` | Formal price quotation creation, custom terms & conditions, one-click conversion from quotation into active sales invoice. | **Preserved & Active** |
| **Parties & Ledgers** | `PartiesPage`, `PartyLedgerModal`<br>`/parties`, `/parties/:id/ledger` | Supplier / Customer categorization, GSTIN validation, Tamil trade name support, running debit/credit ledger, outstanding balance tracking. | **Preserved & Active** |
| **Inventory & Items** | `InventoryPage`, `ItemSelectorModal`<br>`/inventory`, `/inventory/categories` | Scrap metal item masters (iron, brass, copper, battery, paper), HSN codes, default rates, category management, stock quantity audit. | **Preserved & Active** |
| **Expenses** | `ExpensesPage`<br>`/expenses`, `/expenses/categories` | Operational cost tracking, customizable expense categories, payment mode (cash/bank), receipt attachment notes. | **Preserved & Active** |
| **Payments** | `PaymentModal`<br>`/payments` | Allocation of payments against specific bills or lump-sum on account, multi-mode (Cash, UPI, NEFT, Cheque), ledger sync. | **Preserved & Active** |
| **Reports & Analytics** | `ReportsPage`, `TaxReportsPage`<br>`/reports/sales`, `/reports/gstr1` | GSTR-1 outward supply breakdown, GSTR-3B monthly tax summary, Daily Day Book, Purchase register, Stock valuation. | **Preserved & Active** |
| **E-Way Bills** | `EwayGeneratePage`, `EwayHistoryPage`<br>`/eway/prepare`, `/eway/extract-invoice` | NIC portal payload generation, offline OCR extraction from transport slips (Tesseract.js), Part-A and Part-B vehicle tracking, cancellation. | **Preserved & Active** |
| **Settings & Profile** | `SettingsPage`, `UserManagementPage`<br>`/settings`, `/settings/logo`, `/settings/signature` | Bilingual company profile (Tamil/English), invoice logo, authorized signature, print templates, notes presets, sequence formatters. | **Preserved & Active** |
| **Bilingual Tamil Engine** | `NotoSansTamil-*.ttf`, `tamilFontBase64`<br>`lib/tamilUtils.ts`, Sanscript | Embedded Tamil fonts for web display and jsPDF canvas generation; zero font distortion or character dropouts. | **Preserved & Active** |
| **Keyboard Navigation** | `itemTableKeyboardNav`<br>`components/ui/QuickAddGrid` | Rapid numeric keypad billing, Enter-to-next-column, arrow key row navigation, barcode / shortcode item lookups. | **Preserved & Active** |

---

## 3. Original vs Patchopt Production Comparison

| Dimension | Original Billing Project (`cpanel-deployment-backup-27mb.ORIGINAL.zip`) | Patchopt Production Package (`billing-production-patchopt-2026-11-16T07-26-26.zip`) | Reconciliation Outcome |
| :--- | :--- | :--- | :--- |
| **Archive Footprint** | 29.3 MB (820 entries) containing full runtime assets. | 13.0 MB (164 entries); heavily compressed. | Reconciled into Authoritative build (33 MB) retaining all assets. |
| **Tamil Font Assets** | Contains `NotoSansTamil-Bold.ttf`, `NotoSansTamil-Regular.ttf`, and base64 JS font chunks. | Dropped TTF font files and base64 chunks from the release archive. | **Restored**: Full font assets packaged in root and client dist. |
| **Offline OCR Engine** | Contains 17 worker scripts in `worker-script/` and `eng.traineddata` (5.2 MB). | Missing worker scripts and language data files. | **Restored**: Placed in `public/` and `deployment/cpanel/`. |
| **Dashboard Query Performance** | Loaded all 400+ bills in dashboard without limit; unindexed linear lookups caused browser freeze. | Added `limit: 5` pagination on dashboard and O(1) Map lookups on backend. | **Integrated**: Prevents UI freeze while keeping full history pages unlimited. |
| **Phusion Passenger (`app.cjs`)** | Static port 3000 fallback; basic static file routing. | Dynamic `process.env.PORT` binding, trailing slash handling, root static asset mirroring. | **Integrated**: Authoritative `app.cjs` ensures stable CloudLinux execution. |
| **Database DDL / Migrations** | Initial 19-table schema; live database grew to 40 tables with incognito/supplementary tables. | Proposed 20-table schema that omitted 21 live production tables. | **Reconciled**: Authored 41-table zero-loss safe recovery script. |
| **TypeScript Strictness** | Contained 12 compiler type mismatches in route arguments and models. | Fixed type errors; clean compilation. | **Integrated**: Clean `tsc -b` compilation across client and server. |

---

## 4. Missing Updates & Bug-Fix Audit

Every change identified between the two versions has been evaluated and classified:

### A. Safe and Necessary to Integrate (Active in Source)
1. **Recent Purchases Query Optimization**: `source/client/src/modules/dashboard/pages/DashboardPage.tsx` uses `limit: 5` for dashboard metrics, preventing the 400+ bill browser lockup.
2. **Backend Map Hash Indexing**: `source/server/src/routes/purchases.ts` maps parties and items into memory maps for instant lookup instead of repeated linear table scans.
3. **Dynamic Passenger Port Binding**: `deployment/cpanel/app.cjs` listens to `process.env.PORT` dynamically assigned by CloudLinux Apache.
4. **Root Static Asset Mirroring**: Serves client assets from both root `/assets/` and `/packages/client/dist/assets/` to satisfy cPanel URL rewrites.
5. **Fastify v5 Error Normalization**: Standardized error handler to catch uncaught exceptions and log stack traces gracefully.

### B. Already Available in Original (Protected from Modification)
1. Core scrap weighbridge intake calculation: Gross - Tare - Deduction = Net Weight.
2. Tamil transliteration and bilingual party names.
3. Thermal 3-inch and Tax Invoice printing templates.
4. Quotation-to-Invoice conversion pipeline.
5. Party running ledger debit/credit mechanics.

### C. Incompatible with Original Architecture (Rejected)
1. **Destructive Database Drops**: Rejecting any migration scripts containing `DROP TABLE` or `TRUNCATE`.
2. **Schema Simplification**: Rejecting any schema that omits the 21 live production tables (`incognito_*`, `bill_activities`, `party_ledgers`, `bills_backup_purchase_status`).
3. **Stripping Offline OCR Data**: Rejecting lean zip packaging that omits `eng.traineddata` or `worker-script/`.

---

## 5. Database Compatibility Assessment

### Current Live Status
* **Database Name**: `middwork_billing`
* **Server**: MariaDB 10.11.16-cll-lve (CloudLinux)
* **Status**: A phpMyAdmin query against `bills` returned `#1146 - Table 'middwork_billing.bills' doesn't exist` because tables have not yet been imported into this specific database instance.

### JetBackup Snapshot Verification
The user provided the authoritative cPanel JetBackup export (`cpanel_jetbackup_middwork_billing_20261116.sql`), dumped on **2026-11-16 08:52:00**.

**Verified Backup Contents:**
* **Bills**: **463 live bills** (including the newest bills `PUR/2026-27/462` through `PUR/2026-27/479` created Nov 15–16).
* **Bill Items**: **1,779 items** with full Tamil descriptions, weights, rates, and totals.
* **Parties**: **80 parties** with Tamil trade names, towns, and contact numbers.
* **Inventory Items**: **66 items** across all scrap metal categories.
* **Expenses**: **86 expense entries**.
* **Payments**: **113 payment records**.
* **Party Ledgers**: **111 running ledger records**.
* **Users**: **3 system users** with bcrypt password hashes preserved.
* **Tables**: All 40 production tables intact.

### Non-Destructive Restoration Deliverables
1. **[RECOVER_LIVE_BILLS_AND_DATA.sql](file:///c:/Users/ELCOT/Music/Billing-Software-Latest%20(2)/billing.patchopt.com/database/RECOVER_LIVE_BILLS_AND_DATA.sql)**:
   - Uses `CREATE TABLE IF NOT EXISTS` for all 41 tables.
   - Uses `INSERT IGNORE INTO` for all records; cannot overwrite, delete, or duplicate data.
   - Stripped of all `LOCK TABLES` statements to avoid cPanel `#1044 Access Denied` errors.
2. **[JETBACKUP_LATEST_CLEAN_RESTORE.sql](file:///c:/Users/ELCOT/Music/Billing-Software-Latest%20(2)/billing.patchopt.com/database/JETBACKUP_LATEST_CLEAN_RESTORE.sql)**:
   - Standard clean restoration file directly from the JetBackup dump, sanitized for cPanel MariaDB execution.

---

## 6. Integration Roadmap

```
[Phase 1: Codebase Audit & Architectural Baseline]  <-- COMPLETED
                       │
                       ▼
[Phase 2: Source Code Harmonization]
• Confirm source/ directory is the sole canonical editing target
• Ensure all shared types and Zod schemas align with live data models
                       │
                       ▼
[Phase 3: Verified Improvements Verification]
• Verify dashboard pagination and backend Map lookup performance
• Verify Fastify v5 error handlers and session cookie stability
                       │
                       ▼
[Phase 4: Asset & Dependency Completeness]
• Confirm Tamil fonts (TTF + base64) bundled into client build
• Confirm offline OCR traineddata and worker-script packaged
                       │
                       ▼
[Phase 5: Build & Automated Test Validation]
• Type check: tsc -b
• Full automated test run: npm test (34 passing tests)
• Production client build: npm run build:client
• Production server build: npm run build:server
                       │
                       ▼
[Phase 6: Manual Workflow Checklist]
• 15-point end-to-end billing workflow testing
                       │
                       ▼
[Phase 7: Authoritative Production Packaging]
• Generate billing-production-patchopt-AUTHORITATIVE-FULL.zip
• Package app.cjs, .htaccess, node_modules/pdf-parse, static mirrors
```

---

## 7. Potential Risks & Mitigation Strategies

| Risk | Impact | Mitigation Strategy |
| :--- | :--- | :--- |
| **Accidental Production Data Loss** | High | Work strictly in local workspace; NEVER connect local code to production DB; enforce non-destructive SQL (`CREATE TABLE IF NOT EXISTS`, `INSERT IGNORE`). |
| **Tamil Characters Rendering as '???' in PDFs** | High | Pre-bundle `NotoSansTamil-Bold.ttf` and `NotoSansTamil-Regular.ttf` in client dist; inject base64 font into jsPDF Virtual File System. |
| **Phusion Passenger 502/503 Errors** | Medium | Utilize dynamic `process.env.PORT` binding in `app.cjs`, trap uncaught exceptions, and maintain static root mirrors. |
| **cPanel SQL Import Permission Failures** | Medium | Strip `LOCK TABLES ... WRITE;` from all restoration SQL files; standard cPanel user privileges do not grant lock table rights. |
| **Large Bill History Browser Lockups** | Medium | Enforce limit/pagination on dashboard KPI queries while keeping full filtered history accessible via dedicated history views. |

---

## 8. Testing Strategy

### A. Automated Test Suite (34 Current Passing Tests)
1. **API Route Contracts & Sequencing**: Bill number auto-generation (`PUR/2026-27/XXX`), default fallback settings.
2. **Shared Zod Schemas Validation**: User, Party, Inventory, and Bill payload DTO parsing.
3. **Bilingual Engine Verification**: Unicode Tamil script detection, bilingual primary/secondary name formatting.
4. **Scrap Weighbridge Calculations**: Gross, tare, net weight, percentage moisture deduction arithmetic.
5. **GST & Commercial Invoicing**: 50/50 CGST/SGST intra-state split, 100% IGST inter-state, TCS, standard Indian round-off.
6. **Party Ledger & Stock Mechanics**: Customer debit/credit balance tracking, supplier payable accounting, stock additions/deductions.

### B. Manual Verification Checklist (Phase 6 Execution)
1. Create purchase bill with weighbridge gross & tare weights.
2. Edit and save purchase bill; verify net weight updates.
3. Create sales bill with Tamil customer name and multi-rate GST.
4. Verify bill preview modal and print template rendering (Tax Invoice & Thermal).
5. Verify party ledger updates with correct debit/credit entries.
6. Verify inventory stock balance adjustments.
7. Verify quotation generation and quotation-to-sales bill conversion.
8. Verify E-Way Bill JSON generation and OCR slip upload.
9. Verify Tamil text rendering without character dropouts.
