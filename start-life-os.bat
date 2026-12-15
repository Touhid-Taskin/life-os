@echo off
title LIFE OS Launcher
echo Starting LIFE OS Backend (FastAPI on port 8000)...
start "LIFE OS Backend" /D "%~dp0backend" cmd /k ".venv\Scripts\uvicorn.exe app.main:app --reload --port 8000"

echo Starting LIFE OS Frontend (Next.js on port 3000)...
start "LIFE OS Frontend" /D "%~dp0frontend" cmd /k "npm run dev"

echo Waiting for servers to initialize...
timeout /t 4 /nobreak >nul
start "" "http://localhost:3000"
