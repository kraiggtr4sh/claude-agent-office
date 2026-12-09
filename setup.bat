@echo off
REM C:\Users\lamng\claude-agent-office\setup.bat
REM Windows Batch / setup.bat / cmd.exe / Windows 10/11
REM 1-click Windows installer for Agent Virtual Office (Rust).
setlocal
title Agent Virtual Office (Rust) — 1-Click Setup

set "BIN=%~dp0target\release\agent-office.exe"
if not exist "%BIN%" (
  where cargo >nul 2>nul
  if %errorlevel% neq 0 (
    echo [error] Rust/Cargo was not found on your PATH.
    echo Install Rust from https://rustup.rs/ and re-run setup.bat.
    echo.
    pause
    exit /b 1
  )
  pushd "%~dp0"
  cargo build --release
  set "BUILD_RC=%errorlevel%"
  popd
  if %BUILD_RC% neq 0 (
    echo [error] Build failed ^(code %BUILD_RC%^).
    pause
    exit /b %BUILD_RC%
  )
)

pushd "%~dp0"
"%BIN%" setup %*
set "EXIT_CODE=%errorlevel%"
popd

echo.
if %EXIT_CODE% neq 0 (
  echo Setup finished with errors ^(code %EXIT_CODE%^).
)
pause
exit /b %EXIT_CODE%
