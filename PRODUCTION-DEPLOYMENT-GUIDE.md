# Production Deployment Guide for billing.patchopt.com

**Target Domain**: `https://billing.patchopt.com`  
**cPanel Account**: `middwork`  
**Server Environment**: CloudLinux LVE / Phusion Passenger / Node.js 20 / MariaDB 10.11  

---

## 1. Generate Deployment Package
Inside `billing.patchopt.com/`:
```bash
npm run build:cpanel
```
The build script outputs the verified production package:
`releases/billing-production-patchopt-<timestamp>.zip` (~3.52 MB).

---

## 2. Server Directory Layout
Extracted into `/home/middwork/billing.patchopt.com/`:
```
billing.patchopt.com/
├── app.cjs                          # Phusion Passenger entrypoint (UV_THREADPOOL_SIZE=1)
├── app.js                           # Fallback ESM loader
├── .htaccess                        # Apache Passenger rules
├── package.json                     # Standalone production package definition
├── .env                             # Production credentials
├── tmp/
│   └── restart.txt                  # Passenger restart trigger
└── packages/
    ├── client/
    │   └── dist/                    # Compiled React 19 SPA
    └── server/
        └── dist/
            ├── bundle.cjs           # Compiled Fastify backend (4.6 MB)
            └── cpanel-setup-db.cjs  # Database schema check runner
```

---

## 3. Step-by-Step Deployment

1. **Upload Release ZIP**:
   - In cPanel File Manager, upload the ZIP from `releases/` to `/home/middwork/billing.patchopt.com/`.
2. **Extract Files**:
   - Extract the archive in the application root directory.
3. **Verify `.env` Configuration**:
   - Ensure database credentials for `middwork_billing` are correctly populated.
4. **Trigger Passenger Restart**:
   ```bash
   touch tmp/restart.txt
   ```
   Or click **Restart** in the cPanel "Setup Node.js App" dashboard.
5. **Verify**:
   - Open `https://billing.patchopt.com` and verify immediate login rendering and sub-5ms Recent Purchases loading.
