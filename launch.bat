@echo off
title [SYSTEM] Solo Leveling Self-Improvement HUD
cd /d "%~dp0"
echo [SYSTEM] Initializing Hunter Status Window...
python server.py --port 8765
pause
