@echo off
cd /d "%~dp0"
if not exist venv\Scripts\python.exe (
  echo Run 1_install.bat first.
  pause
  exit /b 1
)
venv\Scripts\pyinstaller --noconfirm --clean --windowed --name MochiMemo --icon assets\app.ico --paths ..\shared --add-data "assets;assets" main.py
if not %errorlevel%==0 (
  echo Build failed.
  pause
  exit /b 1
)
echo Done: dist\MochiMemo\MochiMemo.exe
explorer dist\MochiMemo
pause
