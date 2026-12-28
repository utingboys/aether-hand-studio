@echo off
title AETHER - 3D Hand Tracking Studio
echo Starting AETHER local server at http://localhost:8181 ...
start "" http://localhost:8181
python -m http.server 8181 --directory "%~dp0"
pause
