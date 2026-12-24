@echo off
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0ABRIR-CHROMIUM.ps1"
if errorlevel 1 pause
