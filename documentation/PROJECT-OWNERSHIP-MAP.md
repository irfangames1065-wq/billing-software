# Project Ownership Map & System Boundary Definition

**Target Application**: `https://billing.patchopt.com`  
**Legacy Reference Application (READ-ONLY)**: `https://billing.gen2k.org`  
**Date**: 2026-11-16  

---

## 1. System Boundary Definition
To guarantee complete isolation, the codebase is permanently segregated into two independent domains:

1. **`billing.patchopt.com/` (ACTIVE DEVELOPMENT WORKSPACE)**:
   - Contains all active development, source code, tests, database migrations, configuration, and production releases for the production scrap billing software at `https://billing.patchopt.com`.
   - **Host Account**: `middwork` on cPanel.
   - **Database**: `middwork_billing` (User: `middwork_billinguser`).
   - **Application Root**: `/home/middwork/billing.patchopt.com`.

2. **`billing.gen2k.org/` & Legacy Snapshot Folders (STRICTLY READ-ONLY)**:
   - Historical reference only.
   - **Host Account**: `boxfitkl` (Legacy).
   - **Rules**: Never edit, rename, move, delete, deploy to, or execute database operations against `billing.gen2k.org`.

---

## 2. File Ownership & Provenance Mapping

| Artifact / Module | Original Location | Destination in `billing.patchopt.com/` | Ownership Rationale & Proof |
| :--- | :--- | :--- | :--- |
| **Frontend SPA Source** | `apps/client/` | `source/client/` | Contains latest React 19 / Vite 6 source, Recent Purchases fix, bilingual English/Tamil scrap UI. |
| **Backend API Source** | `apps/server/` | `source/server/` | Contains Fastify v5 API, 0-error TypeScript routes, Drizzle ORM MySQL models, optimized $O(1)$ purchase queries. |
| **Shared Schemas** | `packages/shared/` | `source/shared/` | Zod validation schemas shared between frontend and backend. |
| **Chrome Extension** | `packages/extension/` | `packages/extension/` | Manifest V3 extension for E-way bill portal data bridging. |
| **Production ZIP** | `backups/releases/cpanel-deployment-backup-27mb.ORIGINAL.zip` | `deployment/production-build/` | Extracted 750 reference files from authoritative production deployment of `billing.patchopt.com`. |
| **Database Migrations** | `database/migrations/` | `database/migrations/` | Non-destructive migrations for MariaDB 10.11 / `middwork_billing`. |
| **Database Backups** | `backups/database/` | `database/backups/` | Historical backups including `middwork_billing_clean_nov15.sql`. |
| **Passenger Runners** | `deployment/cpanel/` | `deployment/cpanel/` | `app.cjs`, `app.js`, `.htaccess` tuned for CloudLinux `middwork` account. |
| **Release Packaging** | `deployment/scripts/` | `deployment/scripts/` | Cross-platform `AdmZip` build pipeline producing standalone deployable ZIPs. |
| **Automated Tests** | `tests/` | `tests/` | 25 unit, integration, and API contract tests passing 100%. |
