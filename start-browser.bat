@echo off
setlocal

set "ROOT=%~dp0"

cd /d "%ROOT%frontend"
call npm run build
if errorlevel 1 (
  echo No se pudo compilar el frontend.
  exit /b 1
)

cd /d "%ROOT%backend"
.\.venv\Scripts\python.exe -m uvicorn main:app --host 127.0.0.1 --port 8000

endlocal
