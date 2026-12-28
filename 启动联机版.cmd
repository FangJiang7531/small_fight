@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0"
where.exe node >nul 2>&1
if errorlevel 1 (
  echo 联机版需要 Node.js 24，离线游玩可双击 index.html。
  pause
  exit /b 1
)
node "%~dp0server.mjs" --lan --open --port 4173
if errorlevel 1 (
  echo 如果服务已经启动，可直接打开 http://127.0.0.1:4173/phone
  pause
)
endlocal
