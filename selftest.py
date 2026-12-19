"""Run a temporary instance and test the full HTTP workflow without touching user data."""
import json, socket, sys, os, tempfile, time, sqlite3, subprocess, hashlib
from pathlib import Path
from contextlib import closing
from urllib.request import urlopen,Request
from urllib.error import HTTPError
from demo_client import multipart
ROOT=Path(__file__).resolve().parent

def verify(base,folder):
    demo=base+'demo/'
    live=base+'live/'
    def get(path):
        with urlopen(path,timeout=10) as response:return json.load(response)
    def send(op,data,status=200,origin=None):
        if isinstance(data,dict):
            data=json.dumps(data).encode(),'application/json'
        req=Request(live+op,data[0],{'Content-Type':data[1]})
        if origin:req.add_header('Origin',origin)
        try:
            with urlopen(req,timeout=15) as response:
                assert response.status==status
                return json.load(response)
        except HTTPError as exc:
            assert status==exc.code, (op,exc.code,exc.read())
    before=get(demo+'state')
    assert before['events'] and not get(live+'state')['events']
    print('PASS 1   database isolation')
    dev={'device':'UNIT-001','alias':'匿名样车'}
    send('vehicles',dev,403,'http://example.invalid')
    send('vehicles',dev)
    send('heartbeat',dict(device=dev['device'],speed=28,lat=95,lng=116,location='路口'),400)
    send('heartbeat',dict(device=dev['device'],speed=28,lat=39.97,lng=116.35,location='路口'))
    assert get(live+'state')['vehicles'][0]['online']
    assert len(get(live+'track/UNIT-001'))==1
    print('PASS 2   registration, coordinates and heartbeat')
    sample=ROOT/'samples'/'0.webm'
    record=send('upload',multipart(sample,dict(device='UNIT-001',location='测试路段')),201)
    i=record['id']
    assert record['status']=='待分析'
    info=get(live+f'events/{i}')
    assert info['media']['digest']==hashlib.sha256(sample.read_bytes()).hexdigest()
    with urlopen(Request(live+f'media/{i}/original',headers={'Range':'bytes=0-511'})) as r:
        assert r.status==206 and r.read()==sample.read_bytes()[:512]
    with urlopen(live+f'media/{i}/preview') as r:assert r.read().startswith(b'\xff\xd8')
    print('PASS 3   video upload, preview, hash and range playback')
    model=dict(id=i,kind='压线行驶',model='模拟',offset_s=2.1,score=.91)
    send('result',dict(model,score=1.5),400)
    send('result',model)
    send('result',model,409)
    review=dict(id=i,previous='待复核',status='已采纳',actor='测试',note='模拟采纳')
    send('review',review)
    send('review',review,409)
    send('review',dict(review,previous='已采纳',status='待复核'))
    send('review',dict(review,status='已排除'))
    assert len(get(live+f'events/{i}')['history'])==5
    print('PASS 4   model callback, repeated submission, review history')
    send('rules',dict(kind='测试',content='说明',reference='自测'))
    photo=send('upload',multipart(ROOT/'samples'/'0.jpg',dict(device='UNIT-001',location='测试路段',kind='测试')),201)
    assert photo['status']=='待复核'
    send('read',{'id':photo['id']})
    after=get(live+'state')
    assert after['events'][0]['seen'] and after['rules'][-1]['kind']=='测试'
    assert get(demo+'state')['events']==before['events']
    with closing(sqlite3.connect(Path(folder)/'live'/'iris.db')) as c:
        assert not c.execute('pragma foreign_key_check').fetchall()
        assert c.execute('pragma integrity_check').fetchone()[0]=='ok'
    print('PASS 5   photo, notifications, rules, integrity')
if __name__=='__main__':
    with tempfile.TemporaryDirectory() as folder:
        with socket.socket() as sock:
            sock.bind(('127.0.0.1',0))
            port=sock.getsockname()[1]
        base=f'http://127.0.0.1:{port}/api/'
        proc=subprocess.Popen([sys.executable,'-B',str(ROOT/'server.py')],env=dict(os.environ,IRIS_DATA=folder,IRIS_PORT=str(port)))
        try:
            for _ in range(75):
                if proc.poll() is not None:raise RuntimeError('Startup failed')
                try:
                    with urlopen(base+'live/state',timeout=1) as res:break
                except OSError:time.sleep(.15)
            verify(base,folder)
        finally:
            proc.terminate()
            proc.wait(timeout=10)
