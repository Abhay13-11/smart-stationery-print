@echo off
TITLE SmartPrint Local Windows Print Agent
COLOR 0A

echo ===================================================
echo     Smart Stationery & Print Management System
echo           Local Windows Print Agent
echo ===================================================
echo.

cd /d "%~dp0"

IF NOT EXIST .env (
    echo [WARNING] No .env file found in print-agent directory.
    echo Copying .env.example to .env ...
    copy .env.example .env
    echo Please edit print-agent\.env and configure your PRINT_AGENT_TOKEN!
    pause
)

echo Starting print agent with auto-restart protection...
echo Press CTRL+C twice to stop.
echo.

:LOOP
node index.js
echo.
echo [AGENT EXITED] Restarting in 5 seconds... (Press CTRL+C to terminate)
timeout /t 5 /nobreak >nul
goto LOOP
