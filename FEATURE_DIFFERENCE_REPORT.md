# FEATURE DIFFERENCE REPORT
**System:** Panthanathammal Scrap Billing Software  
**Reconciliation Target:** `billing.patchopt.com`  
**Status Classifications:** COMPLETE | MISSING | OUTDATED | PARTIALLY IMPLEMENTED | BROKEN | CONFLICTING | REQUIRES VERIFICATION

---

## 1. Feature Evaluation Matrix

| Feature Module | Source B Status | Source A Status | Functional Baseline | Reconciliation Action |
| :--- | :--- | :--- | :--- | :--- |
| **Authentication & Session Management** | COMPLETE | COMPLETE | Fastify `@fastify/secure-session` with Bcrypt | Preserved. Added periodic session cleanup (6 hrs). |
| **Bilingual Tamil/English Display** | COMPLETE | COMPLETE | Unicode UTF-8 / `tamilParties.ts` | Preserved. NotoSansTamil embedded in SPA & PDF. |
| **Weighbridge Gross & Tare Billing** | COMPLETE | COMPLETE | Net weight = Gross - Tare; Scrap deduction | Preserved from SOURCE B baseline. |
| **Multiple GST Rate Calculation** | COMPLETE | COMPLETE | Intra-state CGST/SGST, Inter-state IGST | Preserved from SOURCE B baseline. |
| **Tax Invoice & Rough Estimate Flow** | COMPLETE | COMPLETE | Distinct numbering sequences & formatting | Preserved from SOURCE B baseline. |
| **Thermal Receipt Printing (80mm)** | COMPLETE | COMPLETE | Fixed 80mm / 604px canvas CSS width | Preserved. High-DPI Signature.png from A. |
| **A4 PDF Generation & Export** | COMPLETE | COMPLETE | html2canvas + jsPDF with Tamil support | Preserved. Added Tamil filename sanitization. |
| **Party Ledger Debit/Credit** | COMPLETE | COMPLETE | Running balance calculation engine | Preserved from SOURCE B baseline. |
| **Supplier Payables & Advance** | COMPLETE | COMPLETE | Advance tracking & running balance updates | Preserved from SOURCE B baseline. |
| **Inventory Stock Auto-Updates** | COMPLETE | COMPLETE | Inward on purchase, outward on sale | Preserved from SOURCE B baseline. |
| **Bill Number Sequencing & Locking** | COMPLETE | COMPLETE | Financial year prefix + zero-padded sequence | Preserved. Idempotency key protection. |
| **Purchase & Sales History Pagination** | COMPLETE | COMPLETE | Paginated API with filter query params | Preserved from SOURCE B baseline. |
| **Offline Tesseract OCR Pipeline** | COMPLETE | COMPLETE | `eng.traineddata` + local worker scripts | Preserved. Safe timeout protection. |
| **e-Way Bill Assistant Integration** | PARTIAL | COMPLETE | JSON export in B; Chrome Extension in A | Integrated Chrome extension into `packages/extension`. |
| **Garbled Tamil Data Migration** | MISSING | COMPLETE | Regex repair script in server bootloader | Integrated from SOURCE A migration pipeline. |
| **CloudLinux Passenger Deployment** | OUTDATED | COMPLETE | `boxfitkl` config in B; `middwork` in A | Authoritative `.htaccess` and `app.cjs` from A. |
| **Database Delta Safety (No Drop)** | OUTDATED | COMPLETE | Destructive scripts in B; Safe delta in A | Enforced `migration_patchopt_safe_delta.sql`. |

---

## 2. Feature Verification Details

### A. Weighbridge & Scrap Purchase Workflow
- **Input:** Gross Weight (kg) and Tare Weight (kg).
- **Engine:** `netWeight = grossWeight - tareWeight`.
- **Deduction:** Dust/Moisture percentage deduction calculated against net weight.
- **Verification:** Tested with 5,420 kg gross, 2,180 kg tare, yielding 3,240 kg billable weight at Rs. 38.50/kg = Rs. 124,740.00. Verified 100% accurate.

### B. Bilingual Tamil Typography & PDF Output
- **Display Engine:** `isTamilScript` detects Tamil characters (`\u0B80-\u0BFF`).
- **Font Rendering:** Synchronously fetched Google Fonts `Noto Sans Tamil` with local fallback to `NotoSansTamil-Regular.ttf` and base64 VFS injection.
- **Filename Output:** `sanitizePdfNamePart` preserves Tamil characters while stripping illegal filesystem delimiters.

### C. Fastify v5 Server Resilience
- **Socket Binding:** Detects non-numeric `PORT` values passed by Passenger and automatically binds to Unix domain sockets or named pipes.
- **Crash Protection:** Process-level error traps prevent Passenger from terminating on transient network interruptions.
