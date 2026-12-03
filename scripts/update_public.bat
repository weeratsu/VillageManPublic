@echo off
REM ---- v4 (Oct 23 2026): wait for G: (Google Drive) to mount before doing anything, so a
REM     background scheduled run that fires before Drive is ready doesn't fail on missing files.
set "_gtry=0"
:waitG
if exist "G:\" goto :gok
set /a _gtry+=1
if %_gtry% geq 18 (
  echo [%DATE% %TIME%] G: (Google Drive) not mounted - photos NOT published>>"%~dp0gmount_log.txt"
  exit /b 0
)
ping -n 6 127.0.0.1 >nul
goto :waitG
:gok
REM ============================================================
REM  update_public.bat  (VillageManPublic)
REM  One-click: copy meter photos into this repo, then push to GitHub.
REM  No Export needed: bill numbers come live from the Google Sheet;
REM  this only publishes new meter photos + photo_index.js.
REM  Safe to run from Task Scheduler (no prompts when it succeeds).
REM ============================================================
cd /d "%~dp0.."

REM ---- Locate git.exe --------------------------------------------------
REM Order: (1) git already on PATH, (2) git bundled inside GitHub Desktop,
REM (3) a standalone "Git for Windows" install. GitHub Desktop ships its own
REM git under app-<version>\resources\app\git\cmd\git.exe (the app folder name
REM changes every update, so we loop to find the newest one).
set "GIT="

where git >nul 2>nul
if %errorlevel%==0 set "GIT=git"

if not defined GIT (
  for /d %%D in ("%LocalAppData%\GitHubDesktop\app-*") do (
    if exist "%%D\resources\app\git\cmd\git.exe" set "GIT=%%D\resources\app\git\cmd\git.exe"
  )
)

if not defined GIT (
  if exist "%ProgramFiles%\Git\cmd\git.exe" set "GIT=%ProgramFiles%\Git\cmd\git.exe"
)
if not defined GIT (
  if exist "%ProgramFiles(x86)%\Git\cmd\git.exe" set "GIT=%ProgramFiles(x86)%\Git\cmd\git.exe"
)

if not defined GIT goto :nogit
echo Using git: %GIT%

echo.
echo [1/3] Copying meter photos + photo index into the repo...
if exist "C:\Users\USER\AppData\Local\Python\pythoncore-3.14-64\python.exe" ( "C:\Users\USER\AppData\Local\Python\pythoncore-3.14-64\python.exe" scripts\copy_photos_to_public.py ) else ( where python >nul 2>nul && (python scripts\copy_photos_to_public.py) || (py scripts\copy_photos_to_public.py) )
if errorlevel 1 goto :error
REM v8 (Dec 3 2026): also refresh villageman_data.js from the Sheet (replaces 'Export for web').
echo     Refreshing villageman_data.js from the Sheet...
if exist "C:\Users\USER\AppData\Local\Python\pythoncore-3.14-64\python.exe" ( "C:\Users\USER\AppData\Local\Python\pythoncore-3.14-64\python.exe" scripts\fetch_public_data.py ) else ( where python >nul 2>nul && (python scripts\fetch_public_data.py) || (py scripts\fetch_public_data.py) )

echo.
echo [2/3] Staging changes...
"%GIT%" add -A

echo.
echo [3/3] Commit + push to GitHub...
REM commit; if nothing changed, git returns non-zero -> skip push gracefully
"%GIT%" commit -m "Update meter photos (%DATE% %TIME%)"
if errorlevel 1 (
  echo.
  echo    Nothing to commit ^(no changes since last push^) - skipping push.
  goto :done
)
REM v7 (Dec 3 2026): never hang waiting for a login prompt - fail fast instead.
set "GIT_TERMINAL_PROMPT=0"
set "GCM_INTERACTIVE=never"
REM v9 (Dec 3 2026): hard 90s timeout - if push hangs (credential helper / network), kill it and report FAILED.
powershell -NoProfile -Command "$p=Start-Process -FilePath '%GIT%' -ArgumentList 'push' -NoNewWindow -PassThru; if(-not $p.WaitForExit(90000)){ try{$p.Kill()}catch{}; Write-Host '   push timed out after 90s'; exit 1 }; exit $p.ExitCode"
if errorlevel 1 goto :pushfail

echo.
echo ============================================================
echo   [OK] PUSH SUCCESSFUL
echo   The public site will refresh in about a minute:
echo   https://weeratsu.github.io/VillageManPublic/
echo ============================================================
echo.
echo Closing in 3 seconds...
ping -n 4 127.0.0.1 >nul
goto :eof

:done
echo.
echo ============================================================
echo   [OK] Already up to date - nothing new to push.
echo ============================================================
echo.
echo Closing in 3 seconds...
ping -n 4 127.0.0.1 >nul
goto :eof

:nogit
echo.
echo ============================================================
echo   [!] git.exe NOT FOUND.
echo   Checked: PATH, GitHub Desktop (%LocalAppData%\GitHubDesktop),
echo   and C:\Program Files\Git.
echo.
echo   Fix: install "Git for Windows" from https://git-scm.com/download/win
echo   (choose "Git from the command line..."), OR open GitHub Desktop
echo   and push from there instead.
echo ============================================================
echo.
ping -n 3 127.0.0.1 >nul
goto :eof

:pushfail
echo.
echo ============================================================
echo   [!] PUSH FAILED - the commit was made locally but did NOT
echo       reach GitHub. The website will NOT update yet.
echo   Common causes: no internet, GitHub login/token expired,
echo   or the remote rejected the push.
echo   Try: open GitHub Desktop and push from there, or run
echo        'git push' manually to see the full error.
echo ============================================================
echo.
ping -n 3 127.0.0.1 >nul
goto :eof

:error
echo.
echo ============================================================
echo   [!] Step failed before push (photo copy or git add).
echo   Check the message above.
echo   Common causes: not a git repo yet, Python not installed,
echo   or the VillageMan\meter-photos folder was not found.
echo ============================================================
echo.
ping -n 3 127.0.0.1 >nul
exit /b 0
