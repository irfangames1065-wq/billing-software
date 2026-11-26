# Zero-Loss Integration Changelog

## [2.1.0-parity] - 2026-11-16

### 📦 Asset Restorations & Merges
- **Tesseract OCR Language Data**: Integrated `eng.traineddata` (5.2 MB) from original production ZIP into `public/`, `deployment/cpanel/`, and `source/client/public/`.
- **Web Worker Scripts**: Integrated full `worker-script/` directory (17 files) into `public/worker-script/` and `deployment/cpanel/worker-script/` enabling offline invoice text extraction.
- **Branding Graphics**: Restored `logo.png` (119.9 kB) and `Signature.png` (23.4 kB) across all required static and upload directories.
- **Deployment Script**: Restored `cpanel-deploy.sh` to `deployment/cpanel/`.
- **Downloadable Extensions**: Packaged `patchopt-eway-assistant.zip` and `gen2k-eway-assistant.zip` into `public/downloads/` for direct user download from the UI.
- **Build Pipeline Enhancement**: Updated `deployment/scripts/build-cpanel.js` to automatically stage `eng.traineddata`, `worker-script/`, and `public/` into all future cPanel production releases.

### 🛡️ Preserved Improvements & Fixes
- **Recent Purchases Query Optimization**: Preserved `limit: 5` pagination in `DashboardPage.tsx` and $O(1)$ Map hash lookups in `purchases.ts` (eliminating the infinite loading freeze).
- **TypeScript Zero-Error Status**: Preserved all 12 TypeScript compiler error patches.
- **Monorepo Independence**: Preserved npm workspace layout and clean isolation from `billing.gen2k.org`.

### 🧪 Test Suite Expansion
- Added `tests/unit/business_workflows.test.ts` verifying weighbridge math, moisture deductions, and bilingual Tamil/English script detection.
- Expanded total test count to **34 passing tests**.
