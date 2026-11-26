# SOURCE PRODUCTION AUDIT (SOURCE A)
**Package Name:** `billing-production-patchopt-AUTHORITATIVE-FULL.zip`  
**Role:** Authoritative Production Reference & Deployment Template  
**Archive Size:** 34,649,521 bytes (33.04 MB)  
**Total Entries:** 1,041 (967 files, 74 directories)  
**Audit Date:** November 2026  
**Auditor:** Senior Software Architect & Production Specialist

---

## 1. Executive Summary
SOURCE A represents the previously deployed production package on `billing.patchopt.com`. It contains production-hardened configurations, live server environment adjustments, MariaDB 10.11 database backups, safe delta migration scripts, an e-Way bill browser extension, and root-level static mirrors to prevent Passenger routing failures.

---

## 2. Directory Structure & Inventory Overview
In addition to the standard directories present in SOURCE B, SOURCE A includes several critical production augmentations:

```text
source-production/
├── .env                               # Live production configuration template
├── .env.example                       # Clean template
├── .htaccess                          # Hardened Passenger directives for billing.patchopt.com
├── app.cjs                            # Production-hardened 2.5 KB loader (8 resilience features)
├── app.js                             # Passenger CommonJS proxy script
├── cpanel-deploy.sh                   # Automated deployment automation shell script
├── eng.traineddata                    # Tesseract OCR language model
├── favicon.svg & icons.svg            # Production iconography
├── logo.png                           # Brand logo (120 KB)
├── middwork_billing_clean_import.sql  # Clean baseline DB dump (992 KB)
├── middwork_billing_clean_nov15.sql   # November 15 database snapshot (992 KB)
├── package.json                       # Runtime package manifest
├── quotation-bg.png                   # High-res quotation background (1.08 MB)
├── schema.sql                         # Standard database DDL schema (14.5 KB)
├── Signature.png                      # High-res signature graphic (39.8 KB vs 23.5 KB in B)
├── assets/                            # Root mirror of client hashed assets (138 files)
├── database/                          # Production database migrations and backups
│   ├── cpanel_jetbackup_middwork_billing_20261116.sql # Full live backup (1.02 MB)
│   ├── JETBACKUP_LATEST_CLEAN_RESTORE.sql             # Cleaned restore script
│   ├── middwork_billing_clean_nov15.sql               # Baseline SQL
│   ├── migration_patchopt_safe_delta.sql              # Idempotent safe delta DDL (7.7 KB)
│   └── RECOVER_LIVE_BILLS_AND_DATA.sql                # Recovery DML script
├── downloads/                         # Client downloads directory
│   └── gen2k-eway-assistant.zip       # Chrome extension archive (18.6 KB)
├── fonts/                             # Root fonts mirror
│   ├── NotoSansTamil-Bold.ttf         # 77,756 bytes
│   └── NotoSansTamil-Regular.ttf      # 77,724 bytes
├── node_modules/                      # Unbundled binary/native dependencies (pdf-parse, pdfjs-dist)
├── packages/
│   ├── client/dist/                   # Client production build (138 assets)
│   ├── extension/                     # e-Way Bill companion extension source
│   │   ├── manifest.json              # Chrome Manifest V3 configuration
│   │   ├── background.js              # Background service worker
│   │   ├── content.js                 # DOM auto-filler for ewaybillgst.gov.in
│   │   └── popup.html / popup.js      # Status and token bridge UI
│   └── server/dist/                   # Server bundle and compiled modules
├── public/                            # Static asset mirrors
├── tmp/                               # Passenger restart directory
└── worker-script/                     # Offline Tesseract OCR runtime
```

---

## 3. Production Configuration Improvements (`app.cjs`)
SOURCE A contains an engineered 2,576-byte `app.cjs` replacing the minimal 714-byte file in SOURCE B. It integrates 8 essential enterprise resilience mechanisms:
1. **Threadpool Sizing:** Sets `process.env.UV_THREADPOOL_SIZE = '1'` to prevent thread contention under CloudLinux LVE resource limits.
2. **Headless Canvas Polyfills:** Ensures `globalThis.DOMMatrix`, `globalThis.ImageData`, and `globalThis.Path2D` are populated before any PDF/canvas parsing occurs.
3. **CWD Locking:** Executes `process.chdir(__dirname)` immediately on boot to guarantee relative path resolution under Phusion Passenger.
4. **Unhandled Rejection Prevention:** Traps uncaught exceptions and unhandled promise rejections to prevent Passenger worker termination.
5. **Pre-loading Environment:** Recursively parses `.env` before any bundled CommonJS modules execute, preventing undefined variable crashes.
6. **IPv4 Host Mapping:** Maps `localhost` to `127.0.0.1` to eliminate Node.js 20 IPv6 (`::1`) connection refused bugs with MariaDB.
7. **Absolute Path Resolution:** Normalizes `CLIENT_DIST_PATH` to an absolute path satisfying `@fastify/static` strict path constraints.
8. **Dynamic Bundle Loading:** Loads `./packages/server/dist/bundle.cjs` with verified environment variables.

---

## 4. Web Server & Passenger Directives (`.htaccess`)
SOURCE A configures Apache `mod_passenger` specifically for the production target:

```apache
# DO NOT REMOVE. CLOUDLINUX PASSENGER CONFIGURATION BEGIN
PassengerAppRoot "/home/middwork/billing.patchopt.com"
PassengerBaseURI "/"
PassengerNodejs "/home/middwork/nodevenv/billing.patchopt.com/20/bin/node"
PassengerAppType node
PassengerStartupFile app.cjs
# DO NOT REMOVE. CLOUDLINUX PASSENGER CONFIGURATION END

<IfModule mod_rewrite.c>
  RewriteEngine On
  # Force HTTPS
  RewriteCond %{HTTPS} off
  RewriteRule ^(.*)$ https://%{HTTP_HOST}%{REQUEST_URI} [L,R=301]
</IfModule>

<IfModule mod_headers.c>
  <FilesMatch "\.(html|htm)$">
    Header set Cache-Control "max-age=0, no-cache, no-store, must-revalidate"
    Header set Pragma "no-cache"
    Header set Expires "Wed, 11 Jan 1984 05:00:00 GMT"
  </FilesMatch>

  <FilesMatch "\.(js|css|png|jpg|jpeg|gif|ico|svg|woff|woff2|ttf|eot)$">
    Header set Cache-Control "public, max-age=31536000, immutable"
  </FilesMatch>
</IfModule>
```

---

## 5. Database Safeguards & Safe Delta Migration
SOURCE A provides `database/migration_patchopt_safe_delta.sql` (7,707 bytes), adhering to strict non-destructive database migration standards:
- **Zero Destruction:** Strictly NO `DROP TABLE`, NO `TRUNCATE`, and NO `DELETE`.
- **Zero Error #1146:** Uses `information_schema.TABLES` checks before applying index operations.
- **Zero Error #1068 / #1061:** Uses `IF NOT EXISTS` to prevent duplicate primary and unique key definitions.
- **Data Preservation:** Preserves all 434 production bills, 1,709 line items, 78 parties, and administrative credentials.
- **Audit Logging:** Provisions the missing `audit_logs` table and index structures for e-Way bills.

---

## 6. e-Way Bill Chrome Extension (`packages/extension/`)
SOURCE A includes a browser extension that bridges the billing app to the official Indian Government e-Way Bill portal (`ewaybillgst.gov.in`), enabling 1-click invoice data transfer without requiring third-party GSP API subscriptions.
