@echo off
chcp 65001 >nul
title 阿聚动效导演工作台 · Motion Director Studio
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo [错误] 未检测到 Node.js，请先安装 Node.js 18+。
  pause
  exit /b 1
)

echo ============================================================
echo   阿聚动效导演工作台 · 本地服务启动中...
echo   访问地址: http://127.0.0.1:4173
echo   关闭本窗口将自动停止后台服务与预览进程
echo ============================================================
echo.

start "" cmd /c "timeout /t 1 /nobreak >nul && start http://127.0.0.1:4173"
node server\index.mjs
pause
