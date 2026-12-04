@echo off
setlocal

cd /d "%~dp0"

where java >nul 2>&1
if errorlevel 1 (
  echo ERROR: Java 17 or newer is required and must be on PATH.
  exit /b 1
)

where mvn >nul 2>&1
if errorlevel 1 (
  echo ERROR: Maven 3.9 or newer is required and must be on PATH.
  exit /b 1
)

where npm >nul 2>&1
if errorlevel 1 (
  echo ERROR: Node.js 20 or newer, including npm, is required and must be on PATH.
  exit /b 1
)

echo Installing frontend dependencies...
pushd "%~dp0frontend"
if errorlevel 1 (
  echo ERROR: Could not open the frontend directory.
  exit /b 1
)
call npm install --no-audit --no-fund
if errorlevel 1 (
  echo ERROR: Frontend dependency installation failed.
  popd
  exit /b 1
)

echo Building frontend...
call npm run build
if errorlevel 1 (
  echo ERROR: Frontend build failed.
  popd
  exit /b 1
)
popd

echo Building backend and packaging the frontend...
pushd "%~dp0backend"
if errorlevel 1 (
  echo ERROR: Could not open the backend directory.
  exit /b 1
)
call mvn -B -DskipTests package
if errorlevel 1 (
  echo ERROR: Backend build failed.
  popd
  exit /b 1
)

echo.
echo VV Foods is starting at http://localhost:8080
echo Press Ctrl+C to stop the service.
call java -jar target\vv-foods-api-2.0.0.jar
set "APP_EXIT_CODE=%ERRORLEVEL%"
popd
exit /b %APP_EXIT_CODE%
