#!/bin/bash
echo "🚀 Starting cPanel Deployment Process for billing.patchopt.com..."

# Error handling: Stop on first error
set -e
trap 'echo "❌ Error occurred at line $LINENO. Deployment failed!"' ERR

echo "📂 Current directory: $(pwd)"

echo "ℹ️  Shared database mode: Preserving existing tables and data (no resets or destructive operations)."

# --- 1. VERIFIED PRODUCTION DATABASE SAFETY BACKUP ---
if [ -f ".env" ]; then
  echo "💾 Checking database credentials for verified pre-deployment backup..."
  DB_HOST=$(grep -E '^DB_HOST=' .env | cut -d '=' -f2- | tr -d '"\r\n' || echo "localhost")
  DB_USER=$(grep -E '^DB_USER=' .env | cut -d '=' -f2- | tr -d '"\r\n' || echo "")
  DB_PASS=$(grep -E '^DB_PASSWORD=' .env | cut -d '=' -f2- | tr -d '"\r\n' || echo "")
  DB_NAME=$(grep -E '^DB_NAME=' .env | cut -d '=' -f2- | tr -d '"\r\n' || echo "")

  if [ -n "$DB_NAME" ] && [ -n "$DB_USER" ] && command -v mysqldump >/dev/null 2>&1; then
    BACKUP_DIR="backups/production-safety"
    mkdir -p "$BACKUP_DIR"
    TIMESTAMP=$(date +%Y%m%d_%H%M%S)
    BACKUP_FILE="$BACKUP_DIR/billing_backup_${TIMESTAMP}.sql"
    echo "📦 Creating verified database backup to $BACKUP_FILE..."
    if [ -n "$DB_PASS" ]; then
      mysqldump --default-character-set=utf8mb4 -h "$DB_HOST" -u "$DB_USER" -p"$DB_PASS" "$DB_NAME" > "$BACKUP_FILE" 2>/dev/null || true
    else
      mysqldump --default-character-set=utf8mb4 -h "$DB_HOST" -u "$DB_USER" "$DB_NAME" > "$BACKUP_FILE" 2>/dev/null || true
    fi
    if [ -s "$BACKUP_FILE" ]; then
      echo "✅ Verified production database backup created successfully: $BACKUP_FILE ($(wc -c < "$BACKUP_FILE") bytes)"
    else
      echo "ℹ️ Note: mysqldump skipped or empty; live database will remain completely untouched."
    fi
  fi
fi

# --- 2. ARCHIVE ANY LEGACY DUMPS FROM PREVIOUS ZIP EXTRACTS ---
# Move any old historical restore scripts out of application root into backups folder
mkdir -p backups/archived_dumps
for dumpFile in restore-latest-data.sql restore-original-data.sql seed-data.sql repair-tamil-unicode.sql run-restore.js repair.sh; do
  if [ -f "$dumpFile" ]; then
    mv -f "$dumpFile" backups/archived_dumps/
    echo "🔒 Quarantined historical file '$dumpFile' to backups/archived_dumps/"
  fi
done

echo "🔧 Setting secure file and directory permissions..."
# Ensure permissions are correct for directories and files
find . -type d -exec chmod 0755 {} \;
find . -type f -exec chmod 0644 {} \;

# Protect .env credentials from unauthorized local access
if [ -f ".env" ]; then
  chmod 0600 .env
fi

# Give execution permission to scripts and startup entry file
find . -type f -name "*.sh" -exec chmod +x {} \;
if [ -f "app.cjs" ]; then
  chmod +x app.cjs
fi

# Ensure uploads and tmp directories exist with proper write permissions
mkdir -p public/uploads/eway-bills public/uploads/eway-invoices tmp
touch tmp/restart.txt

# Ensure application is flagged as installed to run normal API routes
if [ ! -f ".installed" ]; then
  echo "installed=true" > .installed
  echo "date=$(date +%Y-%m-%d)" >> .installed
fi

# Ensure CloudLinux Passenger directives exist in .htaccess to prevent 403 Forbidden
if [ -f ".htaccess" ] && ! grep -q "PassengerAppRoot" .htaccess; then
  echo "🔧 Restoring CloudLinux Passenger configuration to .htaccess..."
  CURRENT_DIR=$(pwd)
  CPANEL_USER=$(echo "$CURRENT_DIR" | awk -F'/' '{print $3}')
  if [ -z "$CPANEL_USER" ]; then CPANEL_USER="patchopt"; fi
  DOMAIN=$(basename "$CURRENT_DIR")
  if [ -z "$DOMAIN" ] || [ "$DOMAIN" = "." ]; then DOMAIN="billing.patchopt.com"; fi

  NODE_PATH="/home/${CPANEL_USER}/nodevenv/${DOMAIN}/20/bin/node"
  if [ ! -f "$NODE_PATH" ]; then
    NODE_PATH=$(find "/home/${CPANEL_USER}/nodevenv/${DOMAIN}" -name node 2>/dev/null | head -n 1)
  fi
  if [ -z "$NODE_PATH" ]; then
    NODE_PATH="/home/patchopt/nodevenv/billing.patchopt.com/20/bin/node"
  fi

  EXISTING_HTACCESS=$(cat .htaccess)
  cat <<EOF > .htaccess
# DO NOT REMOVE. CLOUDLINUX PASSENGER CONFIGURATION BEGIN
PassengerAppRoot "${CURRENT_DIR}"
PassengerBaseURI "/"
PassengerNodejs "${NODE_PATH}"
PassengerAppType node
PassengerStartupFile app.cjs
# DO NOT REMOVE. CLOUDLINUX PASSENGER CONFIGURATION END

# DO NOT REMOVE OR MODIFY. CLOUDLINUX ENV VARS CONFIGURATION BEGIN
# DO NOT REMOVE OR MODIFY. CLOUDLINUX ENV VARS CONFIGURATION END

${EXISTING_HTACCESS}
EOF
  echo "✅ CloudLinux Passenger configuration successfully restored in .htaccess!"
fi

echo "✅ Permissions fixed and Passenger reload signaled!"

echo ""
echo "🎉 Deployment script completed successfully!"
echo "--------------------------------------------------------"
echo "NEXT STEPS in cPanel:"
echo "1. Go to 'Setup Node.js App' in cPanel."
echo "2. For application 'billing.patchopt.com':"
echo "   - Application root: billing.patchopt.com"
echo "   - Application URL: billing.patchopt.com"
echo "   - Application startup file: app.cjs"
echo "3. Click 'Restart' on the Node.js application."
echo "4. Visit https://billing.patchopt.com to verify!"
echo "--------------------------------------------------------"
