# PRODUCTION DEPLOYMENT GUIDE (CPANEL HOSTING)
**Domain:** `billing.patchopt.com`  
**Target User:** `middwork`  
**Home Directory:** `/home/middwork`  
**Application Root:** `/home/middwork/billing.patchopt.com`  
**Node.js Virtual Environment:** `/home/middwork/nodevenv/billing.patchopt.com/20/bin/node`  
**Release Package:** `billing-production-patchopt-AUTHORITATIVE-FULL.zip` (34,649,521 bytes)

---

## 1. Pre-Deployment Verification Checklist

Before performing the production deployment on cPanel:
- [x] Full backup of existing live database `middwork_billing` taken via JetBackup / phpMyAdmin.
- [x] Node.js version verified: Node.js 20.x 64-bit configured in cPanel "Setup Node.js App".
- [x] Application startup file confirmed: `app.cjs`.
- [x] Document Root confirmed: `/home/middwork/billing.patchopt.com`.
- [x] Database credentials verified in `/home/middwork/billing.patchopt.com/.env`.
- [x] Production package verified: Zero secrets exposed in `.env.example`, archive extracts cleanly.

---

## 2. Step-by-Step Deployment Instructions

### Step 1: Access cPanel File Manager or SSH
1. Log in to cPanel for `billing.patchopt.com`.
2. Open **Terminal** (or connect via SSH as user `middwork`):
   ```bash
   ssh middwork@billing.patchopt.com
   ```
3. Navigate to the application root directory:
   ```bash
   cd /home/middwork/billing.patchopt.com
   ```

---

### Step 2: Upload and Extract the Production Package
1. Upload `billing-production-patchopt-AUTHORITATIVE-FULL.zip` to `/home/middwork/billing.patchopt.com/`.
2. Extract the archive in place:
   ```bash
   unzip -o billing-production-patchopt-AUTHORITATIVE-FULL.zip
   ```
3. Verify file permissions:
   ```bash
   find . -type d -exec chmod 755 {} \;
   find . -type f -exec chmod 644 {} \;
   chmod 755 cpanel-deploy.sh app.cjs
   ```

---

### Step 3: Configure Environment Variables (`.env`)
Ensure your production `.env` file in `/home/middwork/billing.patchopt.com/.env` contains the live credentials:

```env
PORT=3000
NODE_ENV=production
DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=middwork_billinguser
DB_PASSWORD=YOUR_STRONG_PRODUCTION_DB_PASSWORD
DB_NAME=middwork_billing
SESSION_SECRET=YOUR_64_CHAR_HEX_SESSION_SECRET
FRONTEND_URL=https://billing.patchopt.com
CLIENT_DIST_PATH=packages/client/dist
UV_THREADPOOL_SIZE=1
VITE_MAINTENANCE_MODE=false
```

> **CRITICAL:** Use `DB_HOST=127.0.0.1` instead of `localhost` to prevent Node.js 20 IPv6 (`::1`) connection failures with MariaDB.

---

### Step 4: Apply Safe Non-Destructive Database Delta Migration
Execute the safe idempotent delta migration against `middwork_billing`:

```bash
# Using cPanel MySQL CLI:
mysql -u middwork_billinguser -p middwork_billing < database/migration_patchopt_safe_delta.sql
```

*Or import `database/migration_patchopt_safe_delta.sql` via phpMyAdmin in cPanel.*

> **SAFETY GUARANTEE:** This script contains ZERO `DROP TABLE`, ZERO `TRUNCATE`, and ZERO destructive `DELETE` statements. It provisions the missing `audit_logs` table and necessary indexes safely without causing MySQL Error #1068 or #1061.

---

### Step 5: Install Production Dependencies
Run npm install using the Node.js 20 virtual environment:

```bash
source /home/middwork/nodevenv/billing.patchopt.com/20/bin/activate
cd /home/middwork/billing.patchopt.com
npm install --omit=dev
```

---

### Step 6: Restart Phusion Passenger Application
To trigger Passenger to pick up the updated bundle and configuration:

```bash
mkdir -p tmp
touch tmp/restart.txt
```

*Or click **Restart** inside cPanel -> **Setup Node.js App** -> `billing.patchopt.com`.*

---

## 3. Post-Deployment Smoke Test Protocol

Verify the following URLs in a web browser:

1. **SPA Application Shell:**
   ```text
   https://billing.patchopt.com/
   ```
   - Check that the login screen loads immediately.
   - Inspect browser console: Zero 404 errors for JS/CSS chunks or Tamil fonts.

2. **Backend API Health Check:**
   ```text
   https://billing.patchopt.com/api/health
   ```
   - Expected response: `{"status":"ok"}` or `{"status":"healthy"}`.

3. **Authentication Verification:**
   - Log in with production administrative credentials.
   - Verify dashboard KPIs load without latency.

4. **Invoice Creation & PDF Test:**
   - Open Purchase Bill form -> Enter Gross & Tare weights -> Verify Net Weight.
   - Preview invoice -> Export PDF -> Confirm Tamil text and signature render crisply.

---

## 4. Rollback Plan
If an unexpected issue occurs, rollback takes under 2 minutes:
1. Re-extract the previous backup:
   ```bash
   unzip -o /home/middwork/backups/billing-production-previous-backup.zip
   touch tmp/restart.txt
   ```
2. Database is untouched: because `migration_patchopt_safe_delta.sql` is strictly additive, rolling back application code requires no database rollback.
