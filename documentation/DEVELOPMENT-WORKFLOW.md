# Development Workflow & Contribution Guide

This guide establishes the development procedure for **`billing.patchopt.com`**.

---

## 1. Getting Started
Inside the `billing.patchopt.com/` directory:

```bash
# 1. Ensure you are in the workspace
cd billing.patchopt.com

# 2. Configure environment
cp .env.example .env
# Edit .env with your local MySQL credentials

# 3. Run automated tests (25/25 tests must pass)
npm test

# 4. Start local development servers
npm run dev
# Frontend runs at: http://localhost:5173
# Backend runs at: http://localhost:3000
```

---

## 2. Available Commands

| Command | Action |
| :--- | :--- |
| `npm test` | Runs full test suite (unit, integration, API contract tests). |
| `npm run build:client` | Compiles React 19 / Vite 6 frontend to `source/client/dist/`. |
| `npm run build:server` | Compiles Fastify backend bundle to `source/server/dist/`. |
| `npm run build:cpanel` | Executes automated release packaging, generating production ZIP. |
| `npm run dev:client` | Starts frontend Vite dev server with hot reload. |
| `npm run dev:server` | Starts backend Fastify server with `tsx watch`. |

---

## 3. Coding Guidelines
- **Financial Precision**: Always use `parseMonetary()` from `source/client/src/lib/utils.ts` to calculate currency amounts and prevent floating-point rounding errors.
- **Bilingual Support**: Always support English and Tamil item names (`name` and `nameTamil`).
- **Database Safety**: Never run `DROP` or `TRUNCATE` commands.
