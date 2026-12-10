@echo off
rem DWG Kat PDF starter. Double-click it (or drop DWGs on it): it installs Python 3.13 if missing (winget, per user,
rem no admin), downloads or updates the program from the latest GitHub release, installs its libraries and opens
rem the window. ODA File Converter is the one thing to install by hand. Plain cmd, curl and tar: no PowerShell script.
setlocal
title DWG Kat PDF
set "HOME_=%LOCALAPPDATA%\DWG Kat PDF"
rem DWGKAT_URL is set only to try a release before it is published
if not defined DWGKAT_URL set "DWGKAT_URL=https://github.com/ApexTheMessiah/dwg-pdf/releases/latest/download"
set "PY313=%LOCALAPPDATA%\Programs\Python\Python313\python.exe"

set "PY="
for /f "delims=" %%p in ('py -3.13 -c "import sys; print(sys.executable)" 2^>nul') do set "PY=%%p"
if not defined PY if exist "%PY313%" set "PY=%PY313%"
if not defined PY (
  echo Python 3.13 kuruluyor / Installing Python 3.13 ...
  winget install -e --id Python.Python.3.13 --scope user --silent --accept-package-agreements --accept-source-agreements
  if exist "%PY313%" set "PY=%PY313%"
)
if not defined PY (
  echo.
  echo Python kurulamadi. Bilgi islem biriminden Python 3.13 kurmasini isteyin.
  echo Python could not be installed. Ask IT to install Python 3.13.
  pause
  exit /b 1
)

if not exist "C:\Program Files\ODA\" (
  echo ODA File Converter kurulu degil: DWG okumak icin kurun. Indirme sayfasi aciliyor.
  echo ODA File Converter is not installed: install it to read DWG files. Opening its download page.
  start "" "https://www.opendesign.com/guestfiles/oda_file_converter"
)

if not exist "%HOME_%" mkdir "%HOME_%"
cd /d "%HOME_%"
curl -fsSL -o latest.txt "%DWGKAT_URL%/version.txt"
if errorlevel 1 (
  if exist installed.txt goto run
  echo Program indirilemedi: internet baglantisini kontrol edin. / Could not download the program: check the internet connection.
  pause
  exit /b 1
)
fc /b latest.txt installed.txt >nul 2>&1 && goto run

echo Program indiriliyor / Downloading the program ...
curl -fsSL -o app.zip "%DWGKAT_URL%/app.zip" || goto failed
if exist app.new rmdir /s /q app.new
mkdir app.new
tar -xf app.zip -C app.new || goto failed
if not exist venv\Scripts\python.exe (
  "%PY%" -m venv venv || goto failed
)
echo Kutuphaneler kuruluyor, ilk seferde birkac dakika surer / Installing libraries, the first time takes a few minutes ...
venv\Scripts\python.exe -m pip install -q --disable-pip-version-check -r app.new\requirements.txt || goto failed
if exist app rmdir /s /q app
move app.new app >nul || goto failed
copy /y latest.txt installed.txt >nul
del app.zip

:run
start "" "%HOME_%\venv\Scripts\pythonw.exe" "%HOME_%\app\dwg_kat_pdf_app.pyw" %*
exit /b 0

:failed
echo.
echo Kurulum tamamlanamadi, yukaridaki hataya bakin. / Setup failed, see the error above.
pause
exit /b 1
