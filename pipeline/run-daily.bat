@echo off
cd /d C:\Claude_Projects\retail-radar\pipeline
node daily-run.js >> logs\daily.log 2>&1
