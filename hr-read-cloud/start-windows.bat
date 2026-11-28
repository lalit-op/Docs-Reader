@echo off
cd /d "%~dp0"
where py >nul 2>nul || (echo Install Python 3.10 or newer from python.org. & pause & exit /b 1)
if not exist .venv\Scripts\python.exe py -m venv .venv
.venv\Scripts\python.exe -c "import pypdfium2, PIL" >nul 2>nul || (.venv\Scripts\python.exe -m pip install -r desktop\requirements.txt || (pause & exit /b 1))
if exist "C:\Program Files\LibreOffice\program\soffice.exe" set "PATH=C:\Program Files\LibreOffice\program;%PATH%"
.venv\Scripts\python.exe desktop\server.py
pause
