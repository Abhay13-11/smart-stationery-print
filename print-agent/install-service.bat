@echo off
TITLE SmartPrint Agent - Windows Service / Task Scheduler Setup
COLOR 0B

echo ===================================================
echo     SmartPrint Windows Startup & Service Setup
echo ===================================================
echo.
echo Choose an installation method for this Windows PC:
echo.
echo [1] Create Windows Scheduled Task (Runs at logon, no admin rights required)
echo [2] Install Windows Service via NSSM (Runs in background without user login)
echo [3] Run Diagnostics Check
echo [4] Exit
echo.

set /p choice="Enter choice (1-4): "

if "%choice%"=="1" goto TASK_SCHEDULER
if "%choice%"=="2" goto NSSM_SERVICE
if "%choice%"=="3" goto DIAGNOSTICS
goto EXIT

:TASK_SCHEDULER
echo.
echo Creating Scheduled Task 'SmartPrintAgent'...
schtasks /create /tn "SmartPrintAgent" /tr "\"%~dp0start-agent.bat\"" /sc onlogon /rl highest /f
if %ERRORLEVEL% equ 0 (
    echo [SUCCESS] Scheduled task created successfully! The agent will start whenever this PC logs in.
) else (
    echo [ERROR] Failed to create scheduled task. Try running this command prompt as Administrator.
)
pause
goto EXIT

:NSSM_SERVICE
echo.
echo NSSM Service Installation:
echo If you have downloaded nssm.exe:
echo   nssm.exe install SmartPrintAgent "%~dp0start-agent.bat"
echo   nssm.exe start SmartPrintAgent
echo.
pause
goto EXIT

:DIAGNOSTICS
cd /d "%~dp0"
node index.js --diagnose
pause
goto EXIT

:EXIT
exit /b
