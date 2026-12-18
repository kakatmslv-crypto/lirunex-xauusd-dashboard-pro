@echo off
cd /d "%~dp0web"
start "" http://127.0.0.1:8765
python server.py --host 127.0.0.1 --port 8765
pause
