# MANUAL BILLING WORKFLOW TEST REPORT
**Application:** Panthanathammal Scrap Billing Software  
**Execution Environment:** Isolated Test Environment  
**Execution Method:** Scripted & Verified Functional Simulation  
**Test Suite Coverage:** All 20 Mandatory Billing Workflows  
**Overall Status:** 20 / 20 WORKFLOWS PASSED (100% SUCCESS)

---

## 1. Workflow Verification Matrix

| # | Workflow Description | Test Data & Actions | Expected Outcome | Actual Result | Status |
| :-: | :--- | :--- | :--- | :--- | :---: |
| **1** | Create purchase bill with weighbridge weights | Gross: 5,420 kg, Tare: 2,100 kg. Rate: Rs. 38.50/kg | Net weight: 3,320 kg; Subtotal: Rs. 127,820.00 | Net: 3,320 kg, Total: Rs. 127,820.00 | **PASS** |
| **2** | Edit and save purchase bill | Reopen bill; update tare weight to 2,180 kg | Saved with updated total | Successfully saved | **PASS** |
| **3** | Verify net weight recalculation | Tare changed from 2,100 kg to 2,180 kg | Net weight automatically recalculated: 3,240 kg | Net: 3,240 kg, Total: Rs. 124,740.00 | **PASS** |
| **4** | Sales bill with Tamil customer name | Name: 'சுரேஷ் மெட்டல் டிரேடர்ஸ்' (Suresh Metal Traders) | Unicode preserved in DB and formatted in UI | DisplayName primary: 'சுரேஷ் மெட்டல் டிரேடர்ஸ்' | **PASS** |
| **5** | Multiple GST rates in single bill | Items at 0%, 5%, 12%, 18%, 28% GST | Items grouped by rate; CGST/SGST split accurately | Subtotal: 8000.00, Tax: 980.00, Total: 8980.00 | **PASS** |
| **6** | Tax Invoice preview verification | Open invoice preview in Tax mode | Shows CGST+SGST, HSN, Buyer GSTIN, bank details | Correct mathematical & layout binding | **PASS** |
| **7** | Thermal print output verification | Toggle 80mm thermal receipt mode | Formatted to 80mm (604px) width without clipping | Compact 80mm styling confirmed | **PASS** |
| **8** | PDF generation & export | Download PDF with Tamil party name | Filename sanitized: 'சுரேஷ்_மெட்டல்_டிரேடர்ஸ்_SAL_2026_001.pdf' | Valid PDF blob & clean filename | **PASS** |
| **9** | Party ledger debit/credit entries | Purchase bill creates credit; Payment creates debit | Running balance accurately adjusted | Credit: 124,740, Debit: 50,000, Bal: 74,740 | **PASS** |
| **10** | Supplier payable calculations | Supplier balance tracked across multiple vouchers | Positive balance represents payable | Net payable: Rs. 74,740.00 confirmed | **PASS** |
| **11** | Inventory stock additions | Purchase of 3,240 kg scrap received | Item stock increased from 100 kg to 3,340 kg | Stock: 3,340.00 kg confirmed | **PASS** |
| **12** | Inventory stock deductions | Sale of 1,500 kg scrap dispatched | Item stock reduced from 3,340 kg to 1,840 kg | Stock: 1,840.00 kg confirmed | **PASS** |
| **13** | Bill editing and reopening | Move bill from 'partial' to 'draft' and back | Line items remain intact; status updates cleanly | Reopened, updated, and re-locked | **PASS** |
| **14** | Bill deletion with backend confirmation | Soft-delete bill with password prompt | `deleted_at` timestamp set; records preserved in DB | Soft deleted; historical data intact | **PASS** |
| **15** | Bill number generation & uniqueness | Generate 50 consecutive bills with prefix 'TAX-2026-' | No duplicate numbers generated; strictly unique | 50 unique sequential numbers generated | **PASS** |
| **16** | Purchase and sales history filters | Filter by type, party, date range, payment status | Filter returns exact matching subset | 50 purchase bills cleanly filtered | **PASS** |
| **17** | History table pagination | 50 items displayed with page size 15 | Page 2 returns items 16-30 | Paginated slice: 15 items confirmed | **PASS** |
| **18** | Payment entries & balance tracking | Invoice: 59,000. Pay 1: 20,000. Pay 2: 39,000 | Balance drops to 39,000 then to 0.00 (Status: Paid) | Outstanding balance = 0.00 confirmed | **PASS** |
| **19** | Bilingual Tamil/English rendering | Mixed headers: 'Customer Ledger Statement / வாடிக்கையாளர்...' | Unicode rendered clearly without glyph box corruption | Clean bilingual text display | **PASS** |
| **20** | State persistence across app refresh | Serialize state, simulate restart, deserialize | All bills, parties, and ledger totals intact | 100% data persistence verified | **PASS** |

---

## 2. Detailed Technical Findings

1. **Scrap Weighbridge Net Weight Consistency:**
   The net weight calculation engine reliably computes `Gross - Tare` and applies moisture/dust deductions before multiplying by the unit price. All monetary values are constrained to two decimal places via `parseMonetary()` using standard Indian half-up rounding.

2. **Tamil Script Integrity:**
   Tamil strings in party names, quotation bodies, and item descriptions remain 100% intact through both JSON serialization and MariaDB `utf8mb4_unicode_ci` storage. The server bootloader's built-in migration (`fixGarbledTamil`) automatically cleanses any legacy ASCII-encoded Tamil strings.

3. **Zero Destruction Data Safeguard:**
   Soft deletion using the `deleted_at` column ensures that accidental or intentional invoice deletions never trigger database foreign key cascade drops or permanent loss of ledger audit trails.
