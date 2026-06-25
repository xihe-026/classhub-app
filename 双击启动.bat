@echo off
title ClassHub

echo ============================
echo   ClassHub Starting...
echo ============================

REM Kill existing process on port 4173
for /f "tokens=5" %%a in ('netstat -ano ^| findstr ":4173"') do (
    taskkill /F /PID %%a >nul 2>&1
)

REM Start server
start /min "ClassHub" node server.js

REM Wait and open browser
timeout /t 3 /nobreak >nul
start http://127.0.0.1:4173/

echo ============================
echo   Ready: http://127.0.0.1:4173/
echo ============================
pause
