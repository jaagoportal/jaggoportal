@echo off
cd /d "%~dp0backend"
if not exist .venv\Scripts\python.exe (
 echo Run Start.cmd once first.
 pause
 exit /b 1
)
.venv\Scripts\python.exe configure_brevo.py
pause
