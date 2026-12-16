@echo off
setlocal EnableExtensions DisableDelayedExpansion
set "reason=Cannot open the ChatNav folder."
cd /d "%~dp0" || goto failed
set "reason=Git is missing from PATH."
git --version >nul || goto failed
set "reason=This folder is not a Git checkout."
git rev-parse --show-toplevel >nul || goto failed
set "reason=Switch to the main branch first."
git branch --show-current | findstr /x /l /c:"main" >nul || goto failed
set "reason=Check origin with git remote -v. Expected guseoh/ChatNav on GitHub via HTTPS or SSH."
git remote get-url origin | findstr /i /x /l /c:"https://github.com/guseoh/ChatNav" /c:"https://github.com/guseoh/ChatNav.git" /c:"git@github.com:guseoh/ChatNav" /c:"git@github.com:guseoh/ChatNav.git" /c:"ssh://git@github.com/guseoh/ChatNav" /c:"ssh://git@github.com/guseoh/ChatNav.git" >nul || goto failed
set "reason=Cannot inspect local changes."
git diff --quiet HEAD --
if errorlevel 2 goto failed
if errorlevel 1 (
  git status --short
  set "reason=Tracked files have local changes. Commit or stash them first."
  goto failed
)
set "reason=Fast-forward pull failed. See the Git error above."
(
  git pull --ff-only origin main || goto failed
  echo Reload ChatNav at chrome://extensions and refresh your ChatGPT tabs.
  pause
  exit /b 0
)
:failed
echo Update stopped. %reason%
pause
exit /b 1
