@echo off
title Update website photos
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0tools\update-site.ps1"
echo.
pause
