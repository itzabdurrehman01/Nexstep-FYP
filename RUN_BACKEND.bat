@echo off
setlocal
title NexStep API

set "FYP=%~dp0"
if "%FYP:~-1%"=="\" set "FYP=%FYP:~0,-1%"
set "API=%FYP%\nexstep-backend-main\nexstep-backend-main"
set "DOTENV_CONFIG_PATH=%FYP%\nexstep-backend-main\.env"
set "NODE_OPTIONS=--require=dotenv/config"

if not exist "%API%\package.json" (
  echo [ERROR] Backend folder not found: %API%
  pause
  exit /b 1
)
if not exist "%DOTENV_CONFIG_PATH%" (
  echo [ERROR] Backend environment file not found: %DOTENV_CONFIG_PATH%
  pause
  exit /b 1
)

cd /d "%API%" || exit /b 1
npm run dev
