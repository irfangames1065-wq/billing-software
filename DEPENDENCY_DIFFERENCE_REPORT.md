# DEPENDENCY DIFFERENCE REPORT
**System:** Panthanathammal Scrap Billing Software  
**Target Host:** CPanel / CloudLinux (Node.js 20 LTS)

---

## 1. Root & Runtime Dependency Comparison

The dependencies declared in `package.json` between SOURCE B and SOURCE A are identical:

```json
{
  "@fastify/cors": "^11.2.0",
  "@fastify/multipart": "^10.1.0",
  "@fastify/secure-session": "^8.3.0",
  "@fastify/static": "^9.1.3",
  "bcryptjs": "^3.0.3",
  "dotenv": "^17.4.2",
  "drizzle-orm": "^0.45.2",
  "fastify": "^5.9.0",
  "mysql2": "^3.22.5",
  "pdf-parse": "^2.4.5",
  "tesseract.js": "^7.0.0",
  "uuid": "^14.0.1"
}
```

---

## 2. Unbundled Binary Dependencies (`node_modules/`)
Because esbuild bundles all pure JavaScript dependencies into `packages/server/dist/bundle.cjs`, only modules with native binaries, WebAssembly files, or external worker threads reside in the production `node_modules/`:

1. `pdf-parse` (v2.4.5): Contains native PDF parsing routines.
2. `pdfjs-dist` (v4.x): Contains WebAssembly decoders (`openjpeg.wasm`, `qcms_bg.wasm`) and worker scripts (`pdf.worker.mjs`).

**Audit Result:** Both SOURCE B and SOURCE A contain identical copies of `node_modules/pdf-parse` and `node_modules/pdfjs-dist`. These are fully preserved in the final production package.

---

## 3. Client Frontend Dependencies
The client frontend build in `source/client/package.json` utilizes modern React 19 tooling:
- **Framework:** React 19.2.7, React DOM 19.2.7, React Router DOM 7.18.1
- **UI & Styling:** Tailwind CSS 4.3.2 with `@tailwindcss/vite`, Radix UI primitives, Lucide React icons
- **Data & Tables:** TanStack React Query 5.101, TanStack Table 8.21, Zustand 5.0
- **Document Generation:** jsPDF 4.2.1, jsPDF-AutoTable 5.0.8, html2canvas 1.4.1
- **Validation:** Zod 4.4.3, React Hook Form 7.80
- **Transliteration:** `@indic-transliteration/sanscript` 1.3.3

---

## 4. Node.js Compatibility Matrix
- **Node.js 18.x LTS:** Supported.
- **Node.js 20.x LTS (Target):** Fully supported. Target binary located at:
  `/home/middwork/nodevenv/billing.patchopt.com/20/bin/node`
- **Node.js 22.x LTS:** Supported. All automated test suites and builds executed cleanly under Node v22.19.0.
