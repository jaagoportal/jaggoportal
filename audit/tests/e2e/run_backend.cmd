@echo off
rem Isolated audit backend: audit_db.sqlite3, locmem email, DEBUG off, port 8010.
set PYTHONPATH=D:\jaggoportal
set DJANGO_SETTINGS_MODULE=audit.tests.api.audit_settings
set DEBUG=false
set DEMO_MODE=false
set CORS_ALLOWED_ORIGINS=http://localhost:8090
set RESEND_API_KEY=
cd /d D:\jaggoportal\backend
venv\Scripts\python.exe manage.py runserver 127.0.0.1:8010 --noreload
