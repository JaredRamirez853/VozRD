@echo off
chcp 65001 >nul
title VozRD demostracion
cd /d "%~dp0demo"
where node >nul 2>nul
if errorlevel 1 (
  echo Falta Node.js. Descarga la version LTS desde https://nodejs.org, instalala y vuelve a abrir este archivo.
  pause
  exit /b 1
)
if not exist node_modules (
  echo Preparando la demostracion por primera vez, puede tardar un par de minutos...
  call npm install --no-audit --no-fund
  if errorlevel 1 (
    echo No se pudieron instalar las dependencias de la demostracion.
    pause
    exit /b 1
  )
)
node iniciar.mjs %*
echo.
pause
