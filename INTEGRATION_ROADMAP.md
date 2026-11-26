# INTEGRATION ROADMAP
**Project:** Billing Application Reconciliation & Production Deployment  
**Authoritative Source:** SOURCE B (`cpanel-deployment-backup-27mb.ORIGINAL.zip`)  
**Secondary Production Reference:** SOURCE A (`billing-production-patchopt-AUTHORITATIVE-FULL.zip`)  
**Deployment Target:** `billing.patchopt.com`  
**Architect:** Senior Software Architect & Production Deployment Specialist

---

## 1. Integration Strategy & Core Principles

The reconciliation follows a strict zero-regression, zero-data-loss architecture based on five core principles:

1. **SOURCE B Functional Primacy:** SOURCE B represents the true, complete functional implementation. All business logic, calculation routines, UI behaviors, and database schemas originate from this baseline.
2. **Selective SOURCE A Production Enhancement:** Only verified, tested production infrastructure improvements from SOURCE A are integrated (Passenger `app.cjs` bootloader, domain-specific `.htaccess`, safe delta migration, e-Way bill extension, and high-DPI assets).
3. **Asset Superset Model:** All client assets from both builds are preserved. Missing neither old nor new chunks ensures client browser caches never encounter 404 errors.
4. **Database Non-Destruction (Zero DROP / TRUNCATE):** Live production databases must never experience destructive table drops or data truncations. Migrations must be strictly additive and idempotent.
5. **Node.js 20 LTS Certification:** The unified package must run cleanly under CloudLinux Passenger with Node.js 20 LTS, handling socket binding, single-threaded CPU constraints, and IPv6 fallback gracefully.

---

## 2. Phase-by-Phase Integration Plan

```text
Phase 1: Baseline Verification
├── Extract and catalog SOURCE B (749 files)
├── Extract and catalog SOURCE A (967 files)
└── Verify identical backend bundle hash (BE2D1D0BF6B46DE5B0BECC39F82441BB858636F7E37A9D9BC67C45FEA5A78575)

Phase 2: Configuration Reconciliation
├── Adopt SOURCE A app.cjs (8 resilience features)
├── Adopt SOURCE A .htaccess (configured for billing.patchopt.com)
└── Adopt SOURCE A .env.example with complete production environment variables

Phase 3: Frontend Asset Integration
├── Integrate client build chunks (superset of 138 assets)
├── Embed Google Fonts pre-fetch & NotoSansTamil fallback in index.html
├── Ensure NotoSansTamil-Regular.ttf and NotoSansTamil-Bold.ttf in fonts/
└── Adopt high-DPI Signature.png (39.8 KB)

Phase 4: Database Safety & Migrations
├── Review schema.sql (17 core relational tables)
├── Adopt migration_patchopt_safe_delta.sql for zero-error non-destructive updates
└── Provide authoritative live backup dump (cpanel_jetbackup_middwork_billing_20261116.sql)

Phase 5: Automated Testing & Verification
├── Verify TypeScript compilation (tsc -b)
├── Execute automated unit & integration test suites (34 tests passing)
├── Compile production client SPA (npm run build:client)
└── Compile production server bundle (npm run build:server)

Phase 6: Final Packaging & Checksums
├── Structure standalone cPanel deployment directory
├── Package into billing-production-patchopt-AUTHORITATIVE-FULL.zip
└── Verify archive integrity and generate SHA256 checksums
```

---

## 3. Difference Reconciliation Matrix

| # | Component / Difference | Source B Implementation | Source A Implementation | Approved Integration Method | Risk Level |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **1** | Server Bootloader (`app.cjs`) | Minimal require stub (714 B) | Production hardened (2.5 KB) | **Adopt Source A `app.cjs`**. Guarantees CWD lock, IPv4 host resolution, and crash prevention. | LOW |
| **2** | Web Server Config (`.htaccess`) | Legacy domain `boxfitkl` | Target domain `middwork` | **Adopt Source A `.htaccess`**. Corrects Passenger paths for `billing.patchopt.com`. | LOW |
| **3** | Client SPA Distribution | 75 assets (`index-QeXoWYxK.js`) | 138 assets (`index-BJEi7LK6.js`) | **Adopt Source A Client Dist**. Superset of assets ensuring backward and forward browser cache compatibility. | LOW |
| **4** | Tamil Font Typography | In `packages/client/dist/fonts` | In `fonts/` and `packages/client/dist/fonts` | **Maintain redundant paths**. Both root `fonts/` and `packages/client/dist/fonts/` included. | LOW |
| **5** | Authorised Signature | Standard 23.5 KB image | High-DPI 39.8 KB image | **Adopt Source A `Signature.png`**. Superior print clarity on 80mm thermal receipts and A4 invoices. | LOW |
| **6** | e-Way Bill Automation | JSON payload export only | Companion Chrome Extension | **Include `packages/extension/`**. Enables direct DOM autofill on the government e-Way bill portal. | LOW |
| **7** | Database Migration Scripts | Basic schema.sql | `migration_patchopt_safe_delta.sql` | **Include safe delta migration**. Prevents MySQL Error #1068, #1061, and #1146. | ZERO |
| **8** | Offline OCR Engine | `eng.traineddata` in root | `eng.traineddata` in root + dist | **Maintain both locations**. Ensures zero OCR failure in Node or browser contexts. | LOW |
| **9** | Native PDF Parser | In `node_modules/pdf-parse` | In `node_modules/pdf-parse` | **Preserve `node_modules/pdf-parse`**. Required at runtime by `invoiceExtractor.ts`. | LOW |

---

## 4. Quality Assurance & Rollout Gates
1. **Gate 1 - Build Health:** 100% clean compilation on `tsc -b`, `npm run build:client`, and `npm run build:server`.
2. **Gate 2 - Automated Tests:** All 34 baseline automated unit and integration tests must pass.
3. **Gate 3 - Manual Billing Workflows:** 20 critical billing workflows verified against simulated isolated state.
4. **Gate 4 - Deployment Package Integrity:** Verification that archive extracts cleanly without missing dependencies or secret exposure.
