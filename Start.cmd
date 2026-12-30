@echo off
setlocal
cd /d "%~dp0"
set "PATH=%LocalAppData%\Programs\Python\Python313;%ProgramFiles%\nodejs;%PATH%"
python -c "import sys;sys.exit(sys.version_info[:2] != (3,13))" 2>nul && goto nodecheck
py -3.13 -c "import sys" 2>nul && goto launcher
winget install --id Python.Python.3.13 -e --source winget --scope user || goto fail
:launcher
set "PY=py -3.13"
if exist "%LocalAppData%\Programs\Python\Python313\python.exe" set "PY=python"
:nodecheck
if not defined PY set "PY=python"
node -e "process.exit(Number(process.versions.node.split('.')[0])>=24?0:1)" 2>nul && goto run
winget install --id OpenJS.NodeJS.LTS -e --source winget || goto fail
:run
%PY% setup_local.py && exit /b 0
:fail
echo Setup stopped. If tools were just installed, reopen Start.cmd.
echo If winget is unavailable, install Python 3.13 and Node.js 24 LTS manually.
pause
