@echo off
rem Frontend dev server for the audit, pointed at the isolated backend on 8010.
set VITE_BACKEND_URL=http://127.0.0.1:8010
cd /d D:\jaggoportal\frontend
npx vite dev --port 8090 --strictPort
