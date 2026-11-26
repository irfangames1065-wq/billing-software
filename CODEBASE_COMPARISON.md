# CODEBASE COMPARISON REPORT
**Primary Comparison:** SOURCE B (`cpanel-deployment-backup-27mb.ORIGINAL.zip`) vs SOURCE A (`billing-production-patchopt-AUTHORITATIVE-FULL.zip`)  
**Audit Scope:** Full recursive file tree, SHA256 checksums, byte sizes, and AST/content diffs.

---

## 1. High-Level Comparison Metrics

| Metric | SOURCE B (Original) | SOURCE A (Production) | Variance / Delta |
| :--- | :--- | :--- | :--- |
| **Total Archive Size** | 29,327,933 bytes (27.97 MB) | 34,649,521 bytes (33.04 MB) | +5,321,588 bytes (+5.07 MB) |
| **Total File Count** | 749 files | 967 files | +218 files |
| **Total Directory Count** | 70 directories | 74 directories | +4 directories |
| **Unique Files in B** | 0 files (0%) | - | Zero missing files from B |
| **Unique Files in A** | - | 218 files | Additions & mirrors |
| **Common Files** | 749 files | 749 files | 100% of B is in A |
| **Identical SHA256** | 742 files (99.07%) | 742 files (99.07%) | Bit-for-bit identical |
| **Differing SHA256** | 7 files (0.93%) | 7 files (0.93%) | Production modifications |

---

## 2. In-Depth Analysis of the 7 Differing Files

The 7 files present in both archives with different hashes represent deliberate production adaptations rather than regressions:

```text
1. .htaccess
   SOURCE B: 1,106 bytes (Configured for legacy user boxfitkl on billing.gen2k.org)
   SOURCE A: 979 bytes   (Configured for target user middwork on billing.patchopt.com)
   Verdict: SOURCE A is authoritative for target cPanel hosting.

2. app.cjs
   SOURCE B: 714 bytes   (Basic require stub with minimal error handlers)
   SOURCE A: 2,576 bytes (Enterprise Passenger bootloader with 8 resilience guards)
   Verdict: SOURCE A is authoritative for production runtime stability.

3. packages/client/dist/index.html
   SOURCE B: 2,180 bytes (Links to index-QeXoWYxK.js; generic font link)
   SOURCE A: 2,255 bytes (Links to index-BJEi7LK6.js; preconnect + fallback CSS)
   Verdict: SOURCE A contains the newer build with enhanced font rendering.

4. packages/client/dist/assets/BillPreviewModal-VbdZriGZ.js
   SOURCE B: 786,866 bytes (SHA256: B96918C2...)
   SOURCE A: 788,975 bytes (SHA256: 5AADEA98...)
   Verdict: SOURCE A includes improved Tamil font injection for PDF downloads.

5. packages/client/dist/assets/history-TWBs6ODt.js
   SOURCE B: 14,441 bytes (SHA256: 31E08675...)
   SOURCE A: 15,785 bytes (SHA256: 24BA58B8...)
   Verdict: SOURCE A incorporates enhanced status badge formatting and date filters.

6. packages/client/dist/Signature.png
   SOURCE B: 23,452 bytes (Standard resolution signature graphic)
   SOURCE A: 39,890 bytes (High-DPI scanned signatory image for thermal/A4 printing)
   Verdict: SOURCE A is authoritative for visual quality.

7. Root Signature.png
   SOURCE B: 23,452 bytes (Matches client dist)
   SOURCE A: 39,890 bytes (Matches client dist)
   Verdict: SOURCE A is authoritative.
```

---

## 3. Server Bundle Identity Verification
A critical architectural finding:
- **SOURCE B `packages/server/dist/bundle.cjs`:** 4,794,598 bytes | SHA256: `BE2D1D0BF6B46DE5B0BECC39F82441BB858636F7E37A9D9BC67C45FEA5A78575`
- **SOURCE A `packages/server/dist/bundle.cjs`:** 4,794,598 bytes | SHA256: `BE2D1D0BF6B46DE5B0BECC39F82441BB858636F7E37A9D9BC67C45FEA5A78575`

**The server backend bundles are 100% BIT-FOR-BIT IDENTICAL.**
Both packages share the exact same compiled backend logic, API endpoints, Drizzle ORM schemas, and Fastify routes.

---

## 4. Client SPA Asset Comparison
- **SOURCE B Client Build:** 75 assets in `packages/client/dist/assets/`.
- **SOURCE A Client Build:** 138 assets in `packages/client/dist/assets/`.
- **Relationship:** SOURCE A is a superset of SOURCE B. It contains all 75 assets from SOURCE B plus 63 additional hashed assets corresponding to a subsequent incremental client build. This ensures that any cached client browser requests requesting either hash set resolve with zero 404 errors.

---

## 5. Database Schema Identity
- **SOURCE B `schema.sql`:** 14,528 bytes
- **SOURCE A `schema.sql`:** 14,528 bytes
- **SHA256:** Bit-for-bit identical.
- Both define the exact same DDL table structures.
