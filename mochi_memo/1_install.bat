@echo off
cd /d "%~dp0"
echo MozziMemo - step 1: install libraries
where py >nul 2>nul
if %errorlevel%==0 (set PY=py -3) else (set PY=python)
%PY% --version
if not %errorlevel%==0 (
  echo Python is not installed. Get it from https://www.python.org/downloads/
  pause
  exit /b 1
)
%PY% -m venv venv
venv\Scripts\python -m pip install --upgrade pip
venv\Scripts\python -m pip install -r requirements.txt pyinstaller
if not %errorlevel%==0 (
  echo Install failed. Check the internet connection.
  pause
  exit /b 1
)
echo Done. Run 2_run.bat
pause
