@echo off
setlocal

set "ROOT=%~dp0"

start "Branching Backend" cmd /k "cd /d "%ROOT%backend" && .\.venv\Scripts\python.exe -m uvicorn main:app --host 127.0.0.1 --port 8000"
start "Branching Frontend" cmd /k "cd /d "%ROOT%frontend" && npm run dev -- --host 127.0.0.1 --port 5173"

echo Backend:  http://127.0.0.1:8000
echo Frontend: http://127.0.0.1:5173
echo Editor:   http://127.0.0.1:5173/dev
echo Player:   http://127.0.0.1:5173/play/demo

endlocal
