@echo off
setlocal EnableExtensions
title Ultimate Chess - Share Online
cd /d "%~dp0"
set "PORT=3011"

echo.
echo   ============================================
echo    ULTIMATE CHESS - SHARE ONLINE
echo   ============================================
echo.

if not exist "runtime\cloudflared.exe" (
  echo   runtime\cloudflared.exe is missing.
  echo   Download it from https://github.com/cloudflare/cloudflared/releases
  echo   and put it in the runtime folder.
  pause
  exit /b 1
)

rem Start the game server if it is not already running.
powershell -NoProfile -ExecutionPolicy Bypass -Command "try { Invoke-WebRequest -UseBasicParsing -TimeoutSec 2 'http://localhost:%PORT%/api/health' | Out-Null; exit 0 } catch { exit 1 }"
if errorlevel 1 (
  echo   Starting the game server...
  start "Ultimate Chess Server" cmd /c "node server\src\index.js"
  powershell -NoProfile -ExecutionPolicy Bypass -Command "$d=(Get-Date).AddSeconds(60); while((Get-Date) -lt $d){ try { Invoke-WebRequest -UseBasicParsing -TimeoutSec 2 'http://localhost:%PORT%/api/health' | Out-Null; exit 0 } catch {}; Start-Sleep -Milliseconds 500 }; exit 1"
  if errorlevel 1 (
    echo   The server did not start. Check the "Ultimate Chess Server" window.
    pause
    exit /b 1
  )
)

echo.
echo   Creating a public link. Keep this window open while friends play.
echo   The address below works from any device, anywhere.
echo   Press Ctrl+C to close the link.
echo.
runtime\cloudflared.exe tunnel --url http://localhost:%PORT% --no-autoupdate
pause
