# Database Audit & Integrity Report

**Target Database**: `middwork_billing`  
**Engine**: MariaDB 10.11 / MySQL 8.0  
**Host**: `localhost` / `127.0.0.1`  
**User**: `middwork_billinguser`  

---

## 1. Production Data Inventory
The authoritative production database contains:
- **444 Purchase Bills** (Scrap procurement transactions).
- **1 Sales Tax Invoice** (Outward GST supply).
- **1,639 Bill Items** (Individual scrap weight and rate items).
- **75 Parties** (Vendors, scrap collectors, wholesale dealers, customers).
- **Party Ledgers & Payments** (Historical balance tracking).

---

## 2. Table Schema Audit (19 Canonical Tables)
1. `users`: System credentials, bcrypt password hashes, and roles (`admin`, `staff`).
2. `sessions`: Active login session tokens with 7-day expiration.
3. `settings`: Business profile, GSTIN (`33...`), currency (`₹`), print preferences.
4. `print_templates`: Invoices templates (Thermal 80mm and A4).
5. `parties`: Customer and supplier records with bilingual Tamil/English support.
6. `party_ledgers`: Running debit/credit ledgers for financial accounts.
7. `inventory_categories`: Scoped product categories (Global, Sale, Purchase).
8. `inventory_items`: Master scrap inventory (Copper, Brass, Iron, Aluminium, etc.).
9. `bills`: Master bill headers (Tax invoices, rough bills, debit notes, credit notes).
10. `bill_items`: Itemized lines (gross weight, tare, net weight, rate, tax).
11. `payments`: Payment transaction logs (Cash, UPI, Bank Transfer, Cheque).
12. `tax_details`: GST tax breakdown (CGST, SGST, IGST per tax tier).
13. `taxes`: Tax master settings.
14. `expense_categories`: Operational expense heads.
15. `expenses`: Overhead and operational expense entries.
16. `quotations`: Formal quotations and estimates.
17. `eway_bills`: Transport details, vehicle numbers, E-way bill numbers.
18. `eway_bill_logs`: E-way bill generation audit trail.
19. `idempotency_keys`: Duplicate request prevention keys.

---

## 3. Data Protection Rules
> [!CAUTION]
> 1. Under no circumstances should `DROP TABLE` or `TRUNCATE TABLE` be run on `middwork_billing`.
> 2. All future migrations must be non-destructive (`ALTER TABLE ... ADD COLUMN IF NOT EXISTS`).
> 3. Authoritative migration script is stored at `database/migrations/migration_patchopt_production_authoritative.sql`.
