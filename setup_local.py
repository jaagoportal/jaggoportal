from pathlib import Path
import os, subprocess, secrets, shutil, webbrowser, time, socket
root = Path(__file__).resolve().parent
back, front = root/'backend', root/'frontend'
os.chdir(back)
os.environ.update(DEBUG='true', USE_SQLITE='true', DEMO_MODE='false',
                  ALLOWED_HOSTS='localhost,127.0.0.1', CACHE_REDIS_URL='')
for port in [8000,8080]:
    with socket.socket() as s:
        s.bind(('127.0.0.1',port))
py = back/'.venv/Scripts/python.exe'
def run(*args, cwd=back):
    subprocess.run(args, cwd=cwd, check=True)
if not py.exists():
    import venv
    venv.create('.venv',with_pip=True)
env = Path('.env')
if not env.exists():
    env.write_text('SECRET_KEY='+secrets.token_hex(48)+'\nDEBUG=true\nUSE_SQLITE=true\nDEMO_MODE=false\n',encoding='ascii')
npm = shutil.which('npm.cmd')
if not npm:
    raise RuntimeError('Reopen Start.cmd after installing Node.js')
marker = Path('.installed')
if not marker.exists() or not (front/'node_modules/.bin/vite.cmd').exists():
    run(py,'-m','pip','install','-r','requirements.txt')
    run(npm,'ci',cwd=front)
    marker.touch()
run(py,'manage.py','check')
run(py,'manage.py','migrate','--noinput')
if not Path('.seeded').exists():
    run(py,'manage.py','seed_demo_data')
    Path('.seeded').touch()
def launch(folder,*args):
    subprocess.Popen(['cmd.exe','/k',*args],cwd=folder,creationflags=subprocess.CREATE_NEW_CONSOLE)
launch(back,r'.venv\Scripts\python.exe','manage.py','runserver','127.0.0.1:8000')
launch(front,'npm.cmd','run','dev','--','--host','127.0.0.1','--port','8080','--strictPort')
for port in [8000,8080]:
    for attempt in range(90):
        try:
            socket.create_connection(('127.0.0.1',port),1).close()
            break
        except OSError:
            time.sleep(1)
    else:
        raise RuntimeError(f'Check server window for port {port}')
webbrowser.open('http://localhost:8080')
