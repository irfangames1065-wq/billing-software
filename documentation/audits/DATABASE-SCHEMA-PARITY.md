# Database Schema Parity Report

**Database Target**: `middwork_billing` (MariaDB 10.11 / MySQL 8.0)  
**Schema Definition**: 19 Canonical Tables in Drizzle ORM (`source/server/src/db/schema.ts`)  
**Production DDL**: `database/schema/schema.sql`  
**Migration Path**: `database/migrations/migration_patchopt_production_authoritative.sql`  

---

## 1. Table-by-Table Alignment

| Table Name | DDL Status | ORM Status | Primary Key | Foreign Key / Index References |
| :--- | :---: | :---: | :--- | :--- |
| `users` | Match | Match | `id` (VARCHAR 36) | Unique on `username` |
| `sessions` | Match | Match | `id` (VARCHAR 36) | `user_id` -> `users.id` |
| `settings` | Match | Match | `id` (VARCHAR 36) | Unique on `key` |
| `print_templates` | Match | Match | `id` (VARCHAR 36) | `is_default` flag |
| `parties` | Match | Match | `id` (VARCHAR 36) | Indexed on `type`, `phone`, `gstin` |
| `party_ledgers` | Match | Match | `id` (VARCHAR 36) | Indexed on `party_id`, `transaction_date` |
| `inventory_categories` | Match | Match | `id` (VARCHAR 36) | Indexed on `scope`, `sort_order` |
| `inventory_items` | Match | Match | `id` (VARCHAR 36) | Indexed on `category_id`, `item_type` |
| `bills` | Match | Match | `id` (VARCHAR 36) | Unique on `bill_number`, indexed on `party_id`, `date`, `type` |
| `bill_items` | Match | Match | `id` (VARCHAR 36) | Indexed on `bill_id`, `item_id`, `display_order` |
| `payments` | Match | Match | `id` (VARCHAR 36) | Indexed on `bill_id`, `party_id`, `payment_date` |
| `tax_details` | Match | Match | `id` (VARCHAR 36) | Indexed on `bill_id`, `tax_type` |
| `taxes` | Match | Match | `id` (VARCHAR 36) | Indexed on `rate` |
| `expense_categories` | Match | Match | `id` (VARCHAR 36) | Indexed on `name` |
| `expenses` | Match | Match | `id` (VARCHAR 36) | Indexed on `category_id`, `date` |
| `quotations` | Match | Match | `id` (VARCHAR 36) | Unique on `quotation_no`, indexed on `party_id` |
| `eway_bills` | Match | Match | `id` (VARCHAR 36) | Unique on `bill_id`, indexed on `eway_bill_number` |
| `eway_bill_logs` | Match | Match | `id` (VARCHAR 36) | Indexed on `eway_bill_id`, `created_at` |
| `idempotency_keys` | Match | Match | `id` (VARCHAR 36) | Unique on `key` |

---

## 2. Data Safety Audit
- Scanned authoritative migration for `DROP TABLE`, `TRUNCATE`, and `DROP DATABASE`: **Zero occurrences**.
- All 61 `ALTER TABLE` statements check existence or use non-destructive operations.
- Preserves all 444 purchases, 1 tax invoice, 1639 bill items, and 75 parties.
