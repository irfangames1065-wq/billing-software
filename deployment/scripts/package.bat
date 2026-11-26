@echo off
echo ==========================================
echo    Billing App cPanel Packager
echo ==========================================

echo [1/4] Building Client (Vite + React)...
cd packages\client
call npm run build
cd ..\..

echo [2/4] Building Server (Node + Fastify)...
cd packages\server
call npm run build
cd ..\..

echo [3/4] Preparing Release Folder...
if exist "release" rmdir /s /q "release"
mkdir release
mkdir release\public_html
mkdir release\backend

echo [4/4] Copying Files...
xcopy /E /I /Y "packages\client\dist\*" "release\public_html\"
xcopy /E /I /Y "packages\server\dist\*" "release\backend\dist\"
xcopy /Y "packages\server\package.json" "release\backend\"
xcopy /Y "packages\server\.env.example" "release\backend\.env"

echo ==========================================
echo Packaging Complete!
echo.
echo Your cPanel deployment files are ready in the "release" folder:
echo - Upload contents of "release\public_html" to your domain's public_html root.
echo - Upload "release\backend" to your Node.js App root and run 'npm install' via cPanel Terminal.
echo ==========================================
pause
