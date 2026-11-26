@echo off
title Billing App - Maintenance Tool
color 0B

:menu
cls
echo ========================================================
echo        BILLING APP - MAINTENANCE ^& RECOVERY TOOL
echo ========================================================
echo.
echo Please select a maintenance task:
echo.
echo   [1] Standard Restart      (Fast: Stops/Starts services, keeps data/cache)
echo   [2] Deep Clean ^& Rebuild  (Slow: Clears UI cache, rebuilds deps, KEEPS DATA)
echo   [3] Exit
echo.

set /p choice="Enter your choice (1-3): "

if "%choice%"=="1" goto standard_restart
if "%choice%"=="2" goto deep_clean
if "%choice%"=="3" goto exit_script

echo Invalid choice. Please try again.
timeout /t 2 >nul
goto menu

:standard_restart
cls
echo ========================================================
echo   PERFORMING STANDARD RESTART (KEEPING ALL DATA)
echo ========================================================
echo [1/3] Stopping existing processes...
taskkill /F /IM node.exe /T >nul 2>&1
taskkill /F /IM mysqld.exe /T >nul 2>&1

echo [2/3] Starting MySQL (Data Intact)...
start "MySQL" /min C:\xampp\mysql_start.bat
timeout /t 10 /nobreak >nul

echo [3/3] Starting Application...
start "Billing Server" cmd /k "cd packages\server && npm run dev"
start "Billing Client" cmd /k "set VITE_MAINTENANCE_MODE=true&& cd packages\client && npm run dev"
goto finish

:deep_clean
cls
echo ========================================================
echo   PERFORMING DEEP CLEAN ^& REBUILD (KEEPING ALL DATA)
echo ========================================================
echo [1/5] Stopping existing processes...
taskkill /F /IM node.exe /T >nul 2>&1
taskkill /F /IM mysqld.exe /T >nul 2>&1

echo [2/5] Clearing caches and build folders...
if exist "packages\client\node_modules\.vite" rd /s /q "packages\client\node_modules\.vite"
if exist "packages\client\dist" rd /s /q "packages\client\dist"
if exist "packages\server\dist" rd /s /q "packages\server\dist"

echo [3/5] Re-installing dependencies...
call npm install
pushd packages\server
call npm install
popd
pushd packages\client
call npm install
popd

echo [4/5] Starting MySQL (Data Intact)...
start "MySQL" /min C:\xampp\mysql_start.bat
timeout /t 15 /nobreak >nul

echo [5/5] Starting Application (with forced cache rebuild)...
start "Billing Server" cmd /k "cd packages\server && npm run dev"
start "Billing Client" cmd /k "set VITE_MAINTENANCE_MODE=true&& cd packages\client && npm run dev -- --force"
goto finish

:finish
echo.
echo ========================================================
echo   TASKS COMPLETED! Waiting for services to boot...
echo ========================================================
timeout /t 5 /nobreak >nul
start http://localhost:5173
cmd /k
exit

:exit_script
exit
