@echo off
cd /d "%~dp0"
where.exe node.exe >nul 2>nul
if errorlevel 1 (
  echo Singularity needs Node.js 24. Install it and open this launcher again.
  pause
  exit /b 1
)
node.exe scripts\serve.mjs --open
if errorlevel 1 pause
