@echo off
setlocal
title Adlany's - Installation
echo.
echo  ==========================================
echo    Adlany's - installation / mise a jour
echo  ==========================================
echo.
echo  Ferme Photoshop, Illustrator et After Effects avant de continuer.
pause
set "SRC=%~dp0"
if not exist "%SRC%extension\CSXS\manifest.xml" (
  echo  Le dossier "extension" est introuvable a cote de ce fichier.
  echo  Lance UPDATE.bat pour telecharger la derniere version depuis GitHub.
  pause
  exit /b 1
)
set "DEST=%APPDATA%\Adobe\CEP\extensions\Adlanys"
set "ADDONS=%USERPROFILE%\Documents\Adlany's\Add-ons"
echo.
echo  [1/4] Copie de l'extension...
if not exist "%DEST%" mkdir "%DEST%"
robocopy "%SRC%extension" "%DEST%" /E /NFL /NDL /NJH /NJS /NP >nul
echo  [2/4] Copie des add-ons (tes Brand Kit, Templates et Textures ne sont pas touches)...
if not exist "%ADDONS%" mkdir "%ADDONS%"
robocopy "%SRC%add-ons" "%ADDONS%" /E /NFL /NDL /NJH /NJS /NP >nul
echo  [3/4] Autorisation des extensions non signees (Adobe CEP)...
for %%V in (9 10 11 12) do reg add "HKCU\Software\Adobe\CSXS.%%V" /v PlayerDebugMode /t REG_SZ /d 1 /f >nul 2>&1
echo  [4/4] Nettoyage du cache d'After Effects...
for /d %%D in ("%TEMP%\cep_cache\AEFT_*_com.adlanys.cep.panel") do rmdir /s /q "%%D" >nul 2>&1
echo.
echo  C'est fait. Ouvre Photoshop, Illustrator ou After Effects :
echo  Fenetre ^> Extensions ^> Adlany's
echo.
pause
