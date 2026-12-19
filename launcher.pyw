"""AutoIris Windows launcher. The server belongs to this window only."""
from pathlib import Path
import ctypes
import http.client
import os
import queue
import socket
import subprocess
import sys
import threading
import time
import traceback

ROOT = Path(__file__).resolve().parent
LOG = ROOT / 'data' / 'launcher.log'
HOST = '127.0.0.1'
PORT = 8765
URL = f'http://{HOST}:{PORT}/'
events = queue.Queue()
stop = threading.Event()


def is_ready():
    """Check the actual application without passing local requests to a system proxy."""
    conn = http.client.HTTPConnection(HOST, PORT, timeout=0.6)
    try:
        conn.request('GET', '/')
        response = conn.getresponse()
        return response.status == 200 and b'AutoIris' in response.read(8192)
    except (OSError, http.client.HTTPException):
        return False
    finally:
        conn.close()


def run_service():
    engine = None
    worker = None
    try:
        if is_ready():
            events.put(('shared', '已连接到运行中的车瞳服务。'))
            return
        with socket.socket() as sock:
            try:
                sock.bind((HOST, PORT))
            except OSError:
                # A second double click may arrive while the first service starts.
                for _ in range(16):
                    if stop.wait(0.25):
                        return
                    if is_ready():
                        events.put(('shared', '已连接到运行中的车瞳服务。'))
                        return
                events.put(('error', '端口 8765 已被占用。请关闭旧的启动窗口后重试。'))
                return
        import uvicorn
        from server import app
        if stop.is_set():
            return
        config = uvicorn.Config(app, host=HOST, port=PORT, access_log=False,
                                use_colors=False, timeout_graceful_shutdown=8)
        engine = uvicorn.Server(config)
        worker = threading.Thread(target=engine.run, daemon=True)
        worker.start()
        for _ in range(100):
            if stop.wait(0.12):
                return
            if engine.started and is_ready():
                events.put(('ready', '平台已启动。使用期间请保留此窗口，可以最小化。'))
                break
            if not worker.is_alive():
                if is_ready():
                    events.put(('shared', '已连接到运行中的车瞳服务。'))
                    return
                raise RuntimeError('服务器未能启动，请查看日志。')
        else:
            raise RuntimeError('本机服务启动超时，请查看日志。')
        while not stop.wait(0.5):
            if not worker.is_alive():
                raise RuntimeError('服务意外停止，请查看日志。')
    except ModuleNotFoundError as exc:
        traceback.print_exc()
        events.put(('error', f'缺少 Python 组件 {exc.name}。请按 README.md 安装依赖。'))
    except Exception as exc:
        traceback.print_exc()
        events.put(('error', str(exc)[:110] or '启动失败，请查看日志。'))
    finally:
        if engine is not None and worker is not None and worker.is_alive():
            engine.should_exit = True
            worker.join(timeout=10)
        events.put(('done', ''))


def open_page():
    # Use a known browser directly, even if the Windows HTTP association is broken.
    choices = [
        ('ProgramFiles(x86)', r'Microsoft\Edge\Application\msedge.exe'),
        ('ProgramFiles', r'Microsoft\Edge\Application\msedge.exe'),
        ('ProgramFiles', r'Google\Chrome\Application\chrome.exe'),
        ('LOCALAPPDATA', r'Google\Chrome\Application\chrome.exe'),
    ]
    for key, suffix in choices:
        if not os.environ.get(key):
            continue
        path = Path(os.environ[key]) / suffix
        if path.is_file():
            try:
                subprocess.Popen([str(path), '--new-window', URL],
                                 stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL,
                                 stderr=subprocess.DEVNULL)
                return
            except OSError:
                traceback.print_exc()
    try:
        os.startfile(URL)
    except OSError:
        traceback.print_exc()
        events.put(('notice', '浏览器未能打开。请复制下方地址，粘贴到浏览器地址栏。'))


def main():
    os.chdir(ROOT)
    os.environ['IRIS_DATA'] = str(LOG.parent)
    LOG.parent.mkdir(exist_ok=True)
    sys.stdout = sys.stderr = LOG.open('a', encoding='utf-8', buffering=1)
    print(time.strftime('\n%Y-%m-%d %H:%M:%S'), 'AutoIris', sys.executable)
    import tkinter as tk
    try:
        ctypes.windll.shcore.SetProcessDpiAwareness(1)
    except Exception:
        pass
    root = tk.Tk()
    root.title('车瞳 AutoIris · 本地服务')
    root.configure(bg='white')
    root.resizable(False, False)
    font = 'Microsoft YaHei UI'
    blue = '#245ef3'
    box = tk.Frame(root, bg='white', padx=28, pady=23)
    box.pack(fill='both', expand=True)
    tk.Label(box, text='车瞳   AutoIris', font=(font, 17, 'bold'), fg=blue, bg='white').pack(anchor='w')
    status = tk.Label(box, text='正在启动平台，请稍候…', fg='#223454', bg='white',
                      font=(font, 11), wraplength=460, justify='left', anchor='w')
    status.pack(fill='x', pady=(15, 11))
    tk.Label(box, text=URL, font=('Consolas', 13), bg='#eff5ff', fg='#334e77',
             anchor='w', padx=12, pady=10).pack(fill='x')
    buttons = tk.Frame(box, bg='white')
    buttons.pack(fill='x', pady=(19, 0))

    def copy_url():
        root.clipboard_clear()
        root.clipboard_append(URL)
        status.config(text='地址已复制，可粘贴到浏览器地址栏。')

    def close():
        if stop.is_set():
            return
        stop.set()
        status.config(text='正在关闭，请稍候…')
        if not thread.is_alive():
            root.destroy()

    def button(text, action, accent=False):
        b = tk.Button(buttons, text=text, command=action, font=(font, 10),
                      fg='white' if accent else '#234881', bg=blue if accent else '#edf2fd',
                      activebackground='#dbe8ff', relief='flat', padx=14, pady=7,
                      cursor='hand2', disabledforeground='#b7cdff')
        b.pack(side='left', padx=(0, 9))
        return b

    launch = button('打开平台', open_page, True)
    launch.config(state='disabled')
    button('复制地址', copy_url)
    leave = button('关闭服务', close)
    root.protocol('WM_DELETE_WINDOW', close)

    def update():
        while not events.empty():
            state, msg = events.get_nowait()
            if state == 'done':
                if stop.is_set():
                    root.destroy()
                    return
                continue
            if stop.is_set():
                continue
            status.config(text=msg, fg='#c2392d' if state == 'error' else '#223454')
            if state in ('ready', 'shared'):
                launch.config(state='normal')
                if state == 'shared':
                    leave.config(text='关闭此窗口')
                root.after(120, open_page)
            elif state == 'error':
                launch.config(text='查看日志', state='normal', command=lambda: os.startfile(str(LOG)))
                leave.config(text='关闭此窗口')
        if stop.is_set() and not thread.is_alive():
            root.destroy()
            return
        root.after(100, update)

    thread = threading.Thread(target=run_service, daemon=True)
    thread.start()
    root.after(100, update)
    root.mainloop()


if __name__ == '__main__':
    try:
        main()
    except Exception as exc:
        if sys.stderr:
            traceback.print_exc()
        ctypes.windll.user32.MessageBoxW(0, f'车瞳启动失败\n{exc}\n请检查 Python 3.12 环境及项目目录。',
                                        'AutoIris', 16)

