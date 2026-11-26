# Configuration Audit & Environment Isolation

**Production Target**: `billing.patchopt.com`  
**Isolation Status**: Completely segregated from legacy accounts  

---

## 1. Verified Production Paths & Accounts

| Configuration Key | Patchopt Authoritative Setting | Legacy gen2k Setting (STRICTLY PROHIBITED) |
| :--- | :--- | :--- |
| **Domain** | `billing.patchopt.com` | `billing.gen2k.org` |
| **cPanel Account** | `middwork` | `boxfitkl` |
| **App Root Directory** | `/home/middwork/billing.patchopt.com` | `/home/boxfitkl/...` |
| **Node.js Virtualenv** | `/home/middwork/nodevenv/billing.patchopt.com/20` | `/home/boxfitkl/nodevenv/...` |
| **Node.js Version** | 20.x LTS | 18.x / 20.x |
| **Startup File** | `app.cjs` | `app.cjs` |
| **Database Name** | `middwork_billing` | `boxfitkl_billing` |
| **Database User** | `middwork_billinguser` | `boxfitkl_...` |
| **Database Host** | `localhost` / `127.0.0.1` | External / remote |

---

## 2. Environment File Audit
- The local `.env.example` file in `billing.patchopt.com/` has been sanitized and contains only placeholders for `middwork_billing`.
- Zero credentials or secrets from `boxfitkl` or `gen2k` are present in any active configuration or source files.
