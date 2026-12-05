@echo off
title Claude Agent Virtual Office
set PORT=3847
set URL=http://127.0.0.1:%PORT%

REM Check if server is already listening on port 3847
powershell -NoProfile -Command "try { $r = Invoke-WebRequest -UseBasicParsing -Uri '%URL%/api/state' -TimeoutSec 1; exit 0 } catch { exit 1 }"
if %errorlevel% neq 0 (
  echo Starting Agent Virtual Office server...
  start /min "Agent Office Server" cmd /c "cd /d %~dp0 && node server.mjs"
  timeout /t 1 /nobreak >nul
)

REM Open in frameless app window (Edge or Chrome), fallback to default browser
set EDGE="C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
set CHROME="C:\Program Files\Google\Chrome\Application\chrome.exe"

if exist %EDGE% (
  start "" %EDGE% --app=%URL% --window-size=1180,760
) else if exist %CHROME% (
  start "" %CHROME% --app=%URL% --window-size=1180,760
) else (
  start "" %URL%
)
