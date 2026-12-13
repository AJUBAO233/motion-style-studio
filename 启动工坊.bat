@echo off
chcp 65001 >nul
title 阿聚动效导演工作台 · Motion Director Studio v2
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo [错误] 未检测到 Node.js，请先安装 Node.js 20+。
  pause
  exit /b 1
)

if not exist "node_modules" (
  echo [首次运行] 正在安装前端构建依赖...
  call npm install
)

if not exist "web\dist\index.html" (
  echo [首次运行] 正在构建工作台前端界面...
  call npm run build
)

echo ============================================================
echo   阿聚动效导演工作台 v2 · Remotion AI 包装工作台
echo   访问地址: http://127.0.0.1:4173
echo   关闭本窗口将自动停止后台服务与预览进程
echo ============================================================
echo.

start "" cmd /c "timeout /t 1 /nobreak >nul && start http://127.0.0.1:4173"
node server\index.mjs
pause
