@echo off
setlocal
cd /d "%~dp0"

echo Starting PostgreSQL and Qdrant...
docker compose up -d
if errorlevel 1 (
  echo Docker Compose could not start. Make sure Docker Desktop is running.
  pause
  exit /b 1
)

echo Starting the backend and frontend...
start "MM CRM Backend" /D "%~dp0backend" cmd /k npm.cmd run start:dev
start "MM CRM Frontend" /D "%~dp0frontend" cmd /k npm.cmd run dev

echo Done. Open http://localhost:5173
