@echo off
setlocal
cd /d "%~dp0" || goto fail
set "PYW="
if exist "%~dp0.venv\Scripts\pythonw.exe" set "PYW=%~dp0.venv\Scripts\pythonw.exe"
if not defined PYW if exist "C:\Python312\pythonw.exe" set "PYW=C:\Python312\pythonw.exe"
if not defined PYW for %%P in (pythonw.exe) do set "PYW=%%~$PATH:P"
if not defined PYW goto fail
if not exist "%~dp0launcher.pyw" goto fail
start "" "%PYW%" -B "%~dp0launcher.pyw"
if errorlevel 1 goto fail
exit /b 0
:fail
echo AutoIris could not start. Check Python 3.12 and launcher.pyw.
echo See README.md for installation steps.
pause
exit /b 1
