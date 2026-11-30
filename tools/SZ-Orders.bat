@echo off
REM Double-click: copy new orders from the Google Sheet and show the report.
cd /d "%~dp0"
where py >nul 2>nul
if %errorlevel%==0 (py sz_orders.py %*) else (python sz_orders.py %*)
echo.
pause
