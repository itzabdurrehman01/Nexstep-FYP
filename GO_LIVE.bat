@echo off
setlocal
title NexStep - Go live

rem Puts the LIVE project online from this laptop:
rem   website  https://nexstep-fyp.vercel.app  (hosted on Vercel)
rem   API      https://hydrant-wharf-showman.ngrok-free.dev  (this laptop, via ngrok)
rem It opens two windows: the backend (production mode) and the ngrok tunnel.
rem Keep both open. Closing either one takes the website and the APK offline.
rem
rem Do not run RUN_WEBSITE.bat or RUN_BACKEND.bat at the same time: they use the
rem same port (3001) for the development backend.

set "ROOT=%~dp0"
if "%ROOT:~-1%"=="\" set "ROOT=%ROOT:~0,-1%"

powershell -NoProfile -ExecutionPolicy Bypass -File "%ROOT%\deploy\start-laptop.ps1" -NgrokDomain hydrant-wharf-showman.ngrok-free.dev -SiteUrl https://nexstep-fyp.vercel.app
if errorlevel 1 (
  echo.
  echo [ERROR] NexStep could not go live. Read the message above.
)
echo.
pause
