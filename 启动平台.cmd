@echo off
setlocal
cd /d "%~dp0"
set "PYTHONDONTWRITEBYTECODE=1"
set "IRIS_PORT=8765"
set "IRIS_DATA=%~dp0data"
set "PY=python"
if exist ".venv\Scripts\python.exe" set "PY=.venv\Scripts\python.exe"
%PY% -c "import cv2, numpy, uvicorn, starlette, python_multipart" >nul 2>&1
if errorlevel 1 (
 echo Python 3.12 and packages required. See README.md.
 pause
 exit /b 1
)
%PY% -c "import urllib.request as r; assert r.urlopen('http://127.0.0.1:8765/logo.svg',timeout=2).status==200" >nul 2>&1
if not errorlevel 1 (
 start "" "http://127.0.0.1:8765/"
 exit /b
)
echo AutoIris - http://127.0.0.1:8765/
echo Keep this window open. Press Ctrl+C to stop.
%PY% server.py --open
if errorlevel 1 pause
