@echo off
setlocal EnableExtensions
title Ultimate Chess Launcher
cd /d "%~dp0"

set "PORT=3011"
set "SHARED_URL="

echo.
echo   ============================================
echo    ULTIMATE CHESS
echo   ============================================
echo.

rem ---------------------------------------------------------------
rem 1. If server-url.txt contains a URL, join that shared server.
rem ---------------------------------------------------------------
if exist "server-url.txt" (
  for /f "usebackq eol=# delims=" %%u in ("server-url.txt") do if not defined SHARED_URL set "SHARED_URL=%%u"
)
if defined SHARED_URL (
  echo   Shared server: %SHARED_URL%
  start "" "%SHARED_URL%"
  echo   Opened in your browser. You can close this window.
  timeout /t 3 >nul
  exit /b 0
)

rem ---------------------------------------------------------------
rem 2. Find Node: the bundled portable runtime first, then the system.
rem ---------------------------------------------------------------
set "NODE=node"
if exist "runtime\node.exe" set "NODE=runtime\node.exe"

if "%NODE%"=="node" (
  where node >nul 2>nul
  if errorlevel 1 (
    echo   Node.js was not found on this computer.
    echo.
    echo   Install it from https://nodejs.org  ^(choose the LTS version^),
    echo   then double-click PLAY.cmd again.
    echo   Or use the "portable" package, which includes its own runtime.
    echo.
    start "" "https://nodejs.org"
    pause
    exit /b 1
  )
)

rem ---------------------------------------------------------------
rem 3. First run: install dependencies and build the game.
rem ---------------------------------------------------------------
if not exist "node_modules" (
  echo   First run: installing dependencies. This can take a few minutes...
  call npm install
  if errorlevel 1 (
    echo.
    echo   Installation failed. Check your internet connection and try again.
    pause
    exit /b 1
  )
)

if not exist "client\dist\index.html" (
  echo   First run: building the game...
  call npm run build
  if not exist "client\dist\index.html" (
    echo.
    echo   The build failed. Run "npm run build" to see the details.
    pause
    exit /b 1
  )
)

rem ---------------------------------------------------------------
rem 4. Start the server in its own window.
rem ---------------------------------------------------------------
if not exist "server\data" mkdir "server\data"
start "Ultimate Chess Server" cmd /c ""%NODE%" server\src\index.js"
echo   Server window opened. Waiting for it to come online...

powershell -NoProfile -ExecutionPolicy Bypass -Command "$deadline=(Get-Date).AddSeconds(90); while((Get-Date) -lt $deadline){ try { $r=Invoke-WebRequest -UseBasicParsing -TimeoutSec 2 'http://localhost:%PORT%/api/health'; if($r.StatusCode -eq 200){ exit 0 } } catch {}; Start-Sleep -Milliseconds 500 }; exit 1"
if errorlevel 1 (
  echo.
  echo   The server did not start. Look at the "Ultimate Chess Server" window
  echo   for the error, then try again.
  pause
  exit /b 1
)

rem ---------------------------------------------------------------
rem 5. Open the game.
rem ---------------------------------------------------------------
start "" "http://localhost:%PORT%"
echo.
echo   Ultimate Chess is running at http://localhost:%PORT%
echo.
echo   - The game stays open while the "Ultimate Chess Server" window is open.
echo   - Close that server window to stop the game.
echo   - You can close THIS window now.
echo.
timeout /t 8 >nul
exit /b 0
