# Business Logic Parity Report

**Domain**: Scrap Metal & Material Trading Billing  
**Verification Method**: Automated unit tests & source inspection  

---

## 1. Core Scrap Calculation Engine

### A. Weighbridge Intake Arithmetic
```text
Net Weight = Gross Weight (Lorry + Scrap) - Tare Weight (Empty Lorry)
Billable Weight = Net Weight - (Net Weight * (Deduction Percentage / 100))
Line Total = Billable Weight * Unit Rate
```
- Verified via [business_workflows.test.ts](tests/unit/business_workflows.test.ts).
- Moisture, rust, and dust deductions are supported per line item and bill level.

### B. GST & Inter-State Taxes
- **Intra-State (Tamil Nadu to Tamil Nadu)**: 50% CGST + 50% SGST.
- **Inter-State (Tamil Nadu to other states)**: 100% IGST.
- Grouping: Aggregates line items by GST tier (0%, 5%, 12%, 18%, 28%) and calculates tax on aggregate taxable sums.
- Verified in [tax.test.ts](tests/unit/tax.test.ts).

### C. Standard Indian Round-off
- Indian commercial accounting rounds final bill amounts to the nearest whole rupee:
  ```text
  Net Before Round: 1542.40 -> Rounded: 1542.00 (Round-off: -0.40)
  Net Before Round: 1542.65 -> Rounded: 1543.00 (Round-off: +0.35)
  ```
- Verified in [calculations.test.ts](tests/unit/calculations.test.ts).

### D. Party Ledger Running Balance
- **Customer Ledger**: Sales increase receivable liability (Debit); payments and credit notes decrease liability (Credit).
- **Supplier Ledger**: Purchases increase payable liability (Credit); payments and debit notes decrease liability (Debit).
- Verified in [stock_ledger.test.ts](tests/unit/stock_ledger.test.ts).

### E. Inventory Movements
- Purchases increase stock quantity.
- Sales decrease stock quantity.
- Debit notes decrease stock quantity; Credit notes restore stock quantity.
