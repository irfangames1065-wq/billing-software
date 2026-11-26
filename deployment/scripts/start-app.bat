@echo off
title Billing App Launcher
color 0A

echo ========================================================
echo             BILLING SOFTWARE LAUNCHER
echo ========================================================
echo.

set MARIADB_DIR=C:\Users\ELCOT\mariadb
set SERVER_DIR=%~dp0Billing-Software-Latest\Billing-Software-Latest\billing-main\packages\server

:: 1. Check & Start MariaDB
echo [1/3] Checking MariaDB database service...
tasklist /FI "IMAGENAME eq mysqld.exe" 2>NUL | find /I /N "mysqld.exe" >NUL
if "%ERRORLEVEL%"=="0" (
    echo MariaDB is already running.
) else (
    echo Starting MariaDB...
    start "MariaDB Database" /min "%MARIADB_DIR%\bin\mysqld.exe" --defaults-file="%MARIADB_DIR%\data\my.ini" --console
    timeout /t 3 /nobreak >nul
)

:: 2. Check & Start Billing Server
echo.
echo [2/3] Starting Billing App Server...
start "Billing App Server" cmd /k "cd /d ""%SERVER_DIR%"" && npx tsx src/index.ts"
timeout /t 3 /nobreak >nul

:: 3. Open Browser
echo.
echo [3/3] Opening App in your web browser...
start http://localhost:3005

echo.
echo ========================================================
echo   Billing App is running at: http://localhost:3005
echo.
echo   Default Admin Login:
echo     Username: admin
echo     Password: Admin@123
echo ========================================================
echo.
pause

