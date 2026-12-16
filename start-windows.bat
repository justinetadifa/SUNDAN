@echo off
setlocal
cd /d "%~dp0"
set "PHP_EXE=php.exe"
if exist "C:\xampp\php\php.exe" set "PHP_EXE=C:\xampp\php\php.exe"
"%PHP_EXE%" -v >nul 2>&1
if errorlevel 1 (
    echo PHP was not found. Install PHP 8.1+ on PATH or use the PHP in C:\xampp\php.
    echo For setup instructions, open README.md.
    pause
    exit /b 1
)
echo Checking the SUNDAN database and local files...
"%PHP_EXE%" tests\check.php
if errorlevel 1 (
    echo Read README.md. Start MySQL, import the SQL once, then check app\config.local.php.
    pause
    exit /b 1
)
echo.
echo Open http://127.0.0.1:8000/ in your browser.
echo Keep this window open. Press Ctrl+C here to stop the app.
echo.
"%PHP_EXE%" -S 127.0.0.1:8000 -t public
if errorlevel 1 pause
