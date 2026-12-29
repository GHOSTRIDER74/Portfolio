@echo off
rem Double-click to view the website at http://localhost:5500
rem Only this computer can open it. Close the window to stop.
cd /d "%~dp0"
title Portfolio website - close this window to stop

set "RUN="
py -3 --version >nul 2>&1 && set "RUN=py -3"
if not defined RUN python --version >nul 2>&1 && set "RUN=python"
if not defined RUN goto nopython

start "" http://localhost:5500
echo Your website is at http://localhost:5500
%RUN% -m http.server 5500 --bind 127.0.0.1
pause
exit /b

:nopython
echo Python was not found, so the website is opening as a file instead.
start "" "index.html"
pause
