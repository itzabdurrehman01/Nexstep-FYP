@echo off
setlocal
title NexStep API

rem Starts the backend API (backend\). Its settings are in backend\.env.
set "ROOT=%~dp0"
if "%ROOT:~-1%"=="\" set "ROOT=%ROOT:~0,-1%"
set "API=%ROOT%\backend"

if not exist "%API%\package.json" (
  echo [ERROR] Backend folder not found: %API%
  pause
  exit /b 1
)
if not exist "%API%\.env" (
  echo [ERROR] Backend settings file not found: %API%\.env
  echo Copy backend\.env.example to backend\.env and fill it in.
  pause
  exit /b 1
)

cd /d "%API%" || exit /b 1
npm run dev
