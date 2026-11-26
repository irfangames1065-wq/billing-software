# Patchopt Source Code Inventory

**Workspace**: `billing.patchopt.com/`  
**Status**: 100% Verified, Independent, and Self-Contained  

---

## 1. Directory Breakdown

### `source/client/` (React 19 Frontend SPA)
- `src/main.tsx`: React DOM root initialization with TanStack Query provider.
- `src/App.tsx`: Application shell, sidebar navigation, theme providers, toast notifications.
- `src/modules/dashboard/`: Main dashboard metrics, sales & purchase activity.
- `src/modules/purchases/`: Scrap purchase entry, weight calculations, vendor bills, and [DashboardPage.tsx](source/client/src/modules/purchases/DashboardPage.tsx) (Recent Purchases).
- `src/modules/sales/`: Tax invoices, rough bills, estimate vouchers, quotations.
- `src/modules/inventory/`: Product catalog, bilingual Tamil/English items, category masters.
- `src/modules/parties/`: Customer and supplier directories, account ledgers.
- `src/modules/reports/`: Day book, GSTR-1 summaries, vendor ledgers.
- `src/components/templates/`: Bill templates for 80mm thermal receipts and standard A4 invoices.
- `src/lib/taxCalculator.ts`: Core GST/IGST calculation logic.
- `src/lib/utils.ts`: Financial rounding (`parseMonetary`, `formatMonetary`) and date helpers.

### `source/server/` (Fastify v5 Backend API)
- `src/index.ts`: Fastify HTTP server, CloudLinux Passenger port binding, route registrations.
- `src/db/connection.ts`: MySQL2 connection pool & Drizzle ORM client.
- `src/db/schema.ts`: Canonical 19-table Drizzle schema.
- `src/routes/`:
  - `auth.ts`: User login, session management, logout.
  - `bills.ts`: Sales bills, credit notes, printing queries.
  - `purchases.ts`: Purchase bills, debit notes, paginated queries ($O(1)$ lookups).
  - `parties.ts`: Customer/supplier CRUD, ledger transactions.
  - `inventory.ts`: Stock tracking, product catalog, categories.
  - `quotations.ts`: Price estimates and quotations.
  - `reports.ts`: Financial summaries, GSTR-1 aggregations.
  - `settings.ts`: Store profile, GSTIN, currency, bill numbering sequences.
  - `taxes.ts`: Tax rate masters.
  - `expenses.ts`: Daily operational expenses.

### `source/shared/` (Shared Schemas)
- `src/schema.ts`: Zod insert/select validation schemas and DTOs.

### `packages/extension/` (Chrome MV3 Extension)
- `manifest.json`: Manifest V3 configuration.
- `billing-bridge.js`: Communication bridge between billing software and GST E-way bill portal.

### `database/`
- `schema/schema.sql`: Clean DDL snapshot for all 19 tables.
- `migrations/`: Authoritative non-destructive migration scripts.
- `backups/`: Production SQL snapshots.

### `deployment/`
- `cpanel/`: `app.cjs` (Passenger entrypoint), `app.js`, `.htaccess`, `cpanel-deploy.sh`.
- `production-build/`: Extracted 750 reference files from `cpanel-deployment-backup-27mb.ORIGINAL.zip`.
- `scripts/build-cpanel.js`: Production packaging pipeline.

### `tests/`
- `unit/calculations.test.ts`: Monetary precision, discounts, Indian round-off, scrap weight conversions.
- `unit/tax.test.ts`: GST/IGST splitting, multi-rate tax aggregation.
- `unit/stock_ledger.test.ts`: Ledger arithmetic and stock movements.
- `integration/schema_validation.test.ts`: Shared Zod DTO validation.
- `api/routes_smoke.test.ts`: Bill sequencing & default settings contracts.
