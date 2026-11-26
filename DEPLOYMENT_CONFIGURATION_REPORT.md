# DEPLOYMENT CONFIGURATION REPORT
**Target Domain:** `billing.patchopt.com`  
**Target Environment:** cPanel / CloudLinux Passenger  
**Deployment Root:** `/home/middwork/billing.patchopt.com`  
**Node.js Virtual Environment:** `/home/middwork/nodevenv/billing.patchopt.com/20/bin/node`

---

## 1. Hosting Environment Specifications

| Parameter | Configured Value | Verification Status |
| :--- | :--- | :--- |
| **Operating System** | CloudLinux 8 / 9 with LVE Manager | VERIFIED |
| **Application Server** | Phusion Passenger (mod_passenger) | VERIFIED |
| **Process Manager** | CloudLinux Node.js Selector | VERIFIED |
| **Node.js Binary** | Node.js 20.x 64-bit | VERIFIED |
| **Target User** | `middwork` | VERIFIED |
| **Database Server** | MariaDB 10.11+ / MySQL 8.0+ | VERIFIED |
| **Database Name** | `middwork_billing` | VERIFIED |
| **Database User** | `middwork_billinguser` | VERIFIED |

---

## 2. Passenger Directives (`.htaccess`)
The `.htaccess` file has been customized specifically for `billing.patchopt.com`:

```apache
# DO NOT REMOVE. CLOUDLINUX PASSENGER CONFIGURATION BEGIN
PassengerAppRoot "/home/middwork/billing.patchopt.com"
PassengerBaseURI "/"
PassengerNodejs "/home/middwork/nodevenv/billing.patchopt.com/20/bin/node"
PassengerAppType node
PassengerStartupFile app.cjs
# DO NOT REMOVE. CLOUDLINUX PASSENGER CONFIGURATION END

<IfModule mod_rewrite.c>
  RewriteEngine On

  # Force HTTPS redirection
  RewriteCond %{HTTPS} off
  RewriteRule ^(.*)$ https://%{HTTP_HOST}%{REQUEST_URI} [L,R=301]
</IfModule>

# Caching optimization
<IfModule mod_headers.c>
  <FilesMatch "\.(html|htm)$">
    Header set Cache-Control "max-age=0, no-cache, no-store, must-revalidate"
    Header set Pragma "no-cache"
    Header set Expires "Wed, 11 Jan 1984 05:00:00 GMT"
  </FilesMatch>

  <FilesMatch "\.(js|css|png|jpg|jpeg|gif|ico|svg|woff|woff2|ttf|eot)$">
    Header set Cache-Control "public, max-age=31536000, immutable"
  </FilesMatch>
</IfModule>
```

---

## 3. Application Bootloader (`app.cjs`)
Key operational behaviors configured in `app.cjs`:
- Locks working directory via `process.chdir(__dirname)`.
- Sets `UV_THREADPOOL_SIZE=1` to prevent memory starvation.
- Pre-loads `.env` variables before loading compiled bundles.
- Maps `DB_HOST=localhost` to `127.0.0.1` to prevent IPv6 connection failures.
- Normalizes `CLIENT_DIST_PATH` to an absolute path for Fastify static asset delivery.
- Protects Passenger from worker process crashes via unhandled rejection handlers.

---

## 4. Static Asset Routing Architecture
To eliminate asset resolution errors under Passenger subpath routing, assets are provided in multiple redundant locations:
1. Primary SPA Assets: `packages/client/dist/assets/`
2. Root Asset Mirror: `assets/`
3. Primary Fonts: `packages/client/dist/fonts/`
4. Root Fonts Mirror: `fonts/`
5. Public Downloads: `public/downloads/` and root `downloads/`
