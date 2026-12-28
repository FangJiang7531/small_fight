@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0"
node server.mjs --stop --port 4173
pause
endlocal
