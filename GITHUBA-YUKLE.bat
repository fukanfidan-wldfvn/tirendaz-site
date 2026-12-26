@echo off
chcp 65001 >nul
title Tirendâz - GitHub'a yükleme
cd /d "%~dp0"
git rev-parse --verify -q refs/remotes/yayin/main >nul 2>&1
if not errorlevel 1 goto yukle
echo.
echo  1. Şimdi tarayıcıda GitHub sayfası açılacak. Bilgiler dolu gelir.
echo  2. Hiçbir şeyi değiştirme, en alttaki yeşil "Create repository" düğmesine bas.
echo  3. Sonra bu pencereye dön.
echo.
start "" "https://github.com/new?name=tirendaz-site&visibility=public"
echo  Create repository düğmesine bastıysan devam etmek için bir tuşa bas.
pause >nul
:yukle
node github-yukle.mjs https://github.com/fukanfidan-wldfvn/tirendaz-site
echo.
echo  Pencereyi kapatmak için bir tuşa bas.
pause >nul
