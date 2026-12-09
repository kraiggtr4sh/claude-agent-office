@echo off
REM C:\Users\lamng\claude-agent-office\start-office.bat
REM Windows Batch / start-office.bat / cmd.exe / Windows 10/11
REM Launches Agent Virtual Office (Rust) silently and opens a frameless Edge/Chrome window.
setlocal

set "BIN=%~dp0target\release\agent-office-app.exe"
if not exist "%BIN%" (
  echo Building Agent Virtual Office ^(Rust release^)...
  pushd "%~dp0"
  cargo build --release
  set "RC=%errorlevel%"
  popd
  if %RC% neq 0 (
    echo [error] cargo build --release failed ^(code %RC%^).
    pause
    exit /b %RC%
  )
)

start "" "%BIN%"
exit /b 0
