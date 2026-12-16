@echo off
setlocal
cd /d "%~dp0" || exit /b 1
git rev-parse --show-toplevel >nul 2>&1 || goto failed
git branch --show-current | findstr /x main >nul || goto failed
git remote get-url origin | findstr /i /l /x "https://github.com/guseoh/ChatNav.git" >nul || goto failed
git diff --quiet HEAD -- || goto failed
git pull --ff-only origin main || goto failed
echo Reload ChatNav at chrome://extensions and refresh your ChatGPT tabs.
pause
exit /b 0
:failed
echo Update stopped. Check Git, origin, main, local changes and network.
pause
exit /b 1
