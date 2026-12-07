@echo off
setlocal
title Adlany's - Mise a jour depuis GitHub
echo.
echo  Telechargement de la derniere version d'Adlany's depuis GitHub...
set "TMPD=%TEMP%\adlanys-update"
if exist "%TMPD%" rmdir /s /q "%TMPD%"
mkdir "%TMPD%"
powershell -NoProfile -ExecutionPolicy Bypass -Command "$ProgressPreference='SilentlyContinue'; [Net.ServicePointManager]::SecurityProtocol=[Net.SecurityProtocolType]::Tls12; Invoke-WebRequest -UseBasicParsing 'https://github.com/redaadlany/adlany-s-extension/archive/refs/heads/main.zip' -OutFile '%TMPD%\a.zip'; Expand-Archive -Force '%TMPD%\a.zip' '%TMPD%'"
if not exist "%TMPD%\adlany-s-extension-main\INSTALL.bat" (
  echo  Le telechargement n'a pas marche. Verifie internet et reessaie.
  pause
  exit /b 1
)
call "%TMPD%\adlany-s-extension-main\INSTALL.bat"
