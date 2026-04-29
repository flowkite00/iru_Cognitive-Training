@echo off
cd /d %~dp0
echo Attention collector: http://127.0.0.1:5177/
echo Close this window to stop the collector server.
python -m http.server 5177 --bind 127.0.0.1
pause
