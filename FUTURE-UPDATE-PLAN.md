# Future Update & Evolution Plan for billing.patchopt.com

**Scope Rule**: All future updates must be developed, tested, and packaged exclusively inside `billing.patchopt.com/`.

---

## 1. Governance & Development Policy
1. **Isolated Evolution**: The legacy `billing.gen2k.org` codebase is archived. All feature additions, bug fixes, schema modifications, and releases must occur within this directory.
2. **Zero-Downtime Releases**: Production updates must be packaged using `npm run build:cpanel` and deployed by replacing distribution bundles and touching `tmp/restart.txt`.
3. **Continuous Testing**: Before every release, `npm test` must pass 100%.

---

## 2. Roadmap

### Phase 1: Performance & UX Refinements (Immediate)
- Complete lazy-loading for heavy report modals (jspdf and html2canvas code-splitting).
- Implement persistent client-side table column preferences.

### Phase 2: E-Way Bill & GST Enhancements (Next Sprint)
- Direct API integration with the NIC E-way Bill sandbox / production API.
- Automated GSTR-1 JSON export format for direct portal upload.

### Phase 3: Hardware Integrations
- Direct WebUSB / WebSerial connection to digital weighing scales for automatic scrap weight intake.
- Native ESC/POS thermal printer direct raw printing without print dialog prompts.
