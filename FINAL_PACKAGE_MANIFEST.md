# FINAL PACKAGE MANIFEST
**Package Archive:** `billing-production-patchopt-AUTHORITATIVE-FULL.zip`  
**Target Domain:** `billing.patchopt.com`  
**Generation Timestamp:** November 2026  
**Archive Size:** 34,649,521 bytes (33.04 MB)  
**Total Archive Entries:** 1,037 entries (967 files, 70 directories)  
**Package Status:** AUTHORITATIVE & CERTIFIED PRODUCTION READY

---

## 1. Cryptographic Checksums

| Algorithm | Digest / Hash |
| :--- | :--- |
| **SHA256** | `f69a8f7a22ea9f406274979ab4a594e7e0486c6618964287124309198ff6bcdc` |
| **MD5** | `f235546f3d6cfe098fa7f20a30dacdbd` |

---

## 2. Critical Package Components Inventory

| File / Directory Path | Size | Description & Verification Status |
| :--- | :---: | :--- |
| `app.cjs` | 2,576 B | Hardened Passenger bootloader with 8 resilience guards. |
| `app.js` | 22 B | CommonJS require proxy to `app.cjs`. |
| `.htaccess` | 979 B | Apache mod_passenger directives configured for `middwork` / Node 20. |
| `.env.example` | 231 B | Clean production configuration template (zero exposed secrets). |
| `package.json` | 482 B | Standalone production manifest declaring Fastify v5 & Drizzle. |
| `schema.sql` | 14,528 B | Full 17-table relational DDL schema with foreign key safety. |
| `eng.traineddata` | 5,199,098 B | Offline Tesseract OCR neural network model for invoice scanning. |
| `Signature.png` | 39,890 B | High-DPI scanned signatory image for thermal and A4 printouts. |
| `logo.png` | 119,976 B | Corporate company logo for branding and invoice headers. |
| `fonts/NotoSansTamil-Regular.ttf` | 77,724 B | Primary Tamil Unicode font asset. |
| `fonts/NotoSansTamil-Bold.ttf` | 77,756 B | Bold Tamil Unicode font asset. |
| `packages/client/dist/index.html` | 2,255 B | SPA production shell with pre-fetched fonts & fallback styles. |
| `packages/client/dist/assets/` | 138 files | Complete hashed asset superset (backward & forward cache safe). |
| `packages/server/dist/bundle.cjs` | 4,794,598 B | Full Fastify v5 bundled backend API (SHA256 identical to SOURCE B). |
| `packages/server/dist/cpanel-setup-db.cjs` | 1,784,302 B | Database setup and migration CLI bundle. |
| `packages/extension/` | 8 files | Companion Chrome Extension Manifest V3 for e-Way bill portal. |
| `database/migration_patchopt_safe_delta.sql` | 7,707 B | Safe additive SQL migration script (zero DROP/TRUNCATE). |
| `database/cpanel_jetbackup_middwork_billing_20261116.sql` | 1,025,149 B | Full authoritative backup preserving 434 production bills. |
| `node_modules/pdf-parse/` | 100+ files | Unbundled PDF parser required by invoice extractor. |
| `node_modules/pdfjs-dist/` | 100+ files | WebAssembly and worker engines for PDF processing. |
| `worker-script/` | 13 files | Offline Tesseract OCR worker thread scripts. |
| `tmp/` | Directory | Passenger process directory for `restart.txt`. |

---

## 3. Package Cleanliness & Exclusion Audits

The following items have been explicitly verified as **excluded** from the production package:
- [x] Zero Git repositories or VCS metadata (`.git`, `.gitignore`).
- [x] Zero local development environment artifacts (`node_modules/.cache`, `.vite`, `.oxlintrc.json`).
- [x] Zero local hardcoded machine paths (`C:\Users\...`).
- [x] Zero plain-text passwords or secret keys in `.env.example` or public files.
- [x] Zero test runner files or mock databases.
