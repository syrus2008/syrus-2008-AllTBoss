@echo off
setlocal ENABLEEXTENSIONS ENABLEDELAYEDEXPANSION

echo ===============================================
echo   SPT Server Auto-Restart Runner
echo ===============================================
echo.
echo This script will search for your SPT root (folder containing SPT.Server.exe)
echo and keep the server running in a restart loop.
echo.

REM Prompt for drive letter to search (default D)
set "DRIVE="
set /p DRIVE=Enter drive letter to search (e.g. D) [default D]: 
if "%DRIVE%"=="" set "DRIVE=D"
set "DRIVE=%DRIVE::=%"
set "DRIVE=%DRIVE:~0,1%"
if not exist "%DRIVE%:\" (
  echo [ERROR] Drive %DRIVE%: not found.
  pause
  exit /b 1
)

echo [INFO] Searching %DRIVE%:\ for SPT.Server.exe (this may take a moment)...
set "SERVER_EXE="
for /f "delims=" %%F in ('dir /s /b "%DRIVE%:\SPT.Server.exe" 2^>nul') do (
  set "SERVER_EXE=%%F"
  goto :found
)

:found
if not defined SERVER_EXE (
  echo [ERROR] SPT.Server.exe not found on %DRIVE%:\
  echo Tip: Ensure the server is extracted and the drive letter is correct.
  pause
  exit /b 1
)

set "SPT_ROOT=%SERVER_EXE:\SPT.Server.exe=%"
REM Normalize trailing backslash
if not "%SPT_ROOT:~-1%"=="\" set "SPT_ROOT=%SPT_ROOT%\"

set "CONFIG_PATH=%SPT_ROOT%user\mods\syrus2008-AllTBoss\config\config.json"

echo [INFO] Found server: "%SERVER_EXE%"
echo [INFO] SPT root : "%SPT_ROOT%"
echo [INFO] Config   : "%CONFIG_PATH%"
echo.

pushd "%SPT_ROOT%" >nul 2>&1
if errorlevel 1 (
  echo [ERROR] Failed to change directory to "%SPT_ROOT%"
  pause
  exit /b 1
)

:loop
  echo [INFO] Starting server at %DATE% %TIME% ...
  echo [INFO] Launching: "%SERVER_EXE%"
  "%SERVER_EXE%"
  set "EC=%ERRORLEVEL%"
  echo [WARN] Server exited with code %EC% at %DATE% %TIME%.
  echo [INFO] Restarting in 2 seconds... Press Ctrl+C to stop.
  timeout /t 2 /nobreak >nul
  goto loop

:exit
popd >nul 2>&1
exit /b 0
