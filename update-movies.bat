@echo off
title Update The Movies Hub
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0tools\update-movies.ps1"
echo.
pause
