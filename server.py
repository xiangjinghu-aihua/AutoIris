"""车瞳本地联调服务。所有时间使用北京时间。"""
import hashlib, json, os, random, re, sqlite3, uuid, shutil, sys, webbrowser, threading
from contextlib import contextmanager
from datetime import datetime,timedelta,timezone
from pathlib import Path

import cv2
import numpy as np
import uvicorn
from starlette.applications import Starlette
from starlette.concurrency import run_in_threadpool
from starlette.datastructures import UploadFile
from starlette.exceptions import HTTPException
from starlette.middleware.trustedhost import TrustedHostMiddleware
from starlette.responses import FileResponse, JSONResponse
from starlette.routing import Route, Mount
from starlette.staticfiles import StaticFiles

ROOT=Path(__file__).resolve().parent
BASE=Path(os.environ.get('IRIS_DATA',ROOT/'data')).resolve()
LIMIT=100*1024*1024
TZ=timezone(timedelta(hours=8))
def now():
    return datetime.now(TZ).replace(tzinfo=None,microsecond=0)
def stamp(dt=None):
    return (dt or now()).isoformat(' ',timespec='seconds')
def check(condition,msg='参数不正确',code=400):
    if not condition: raise HTTPException(code,msg)
def field(d,key,size=80,required=True):
    x=d.get(key,'')
    check(isinstance(x,str) and len(x.strip())<=size and (x.strip() or not required),f'{key} 缺失或超过 {size} 字符')
    return x.strip()
def number(d,key,lo,hi):
    try: v=float(d.get(key))
    except (ValueError,TypeError): raise HTTPException(400,key+' 必须是数字')
    check(lo<=v<=hi,f'{key} 应在 {lo} 到 {hi} 之间')
    return v
def device(d):
    key=field(d,'device',32).upper()
    check(re.fullmatch(r'[A-Z0-9][A-Z0-9_-]{1,31}',key),'终端编号须为 2–32 位字母、数字、横线或下划线')
    return key
def space(r):
    s=r.path_params['space']
    check(s in ['demo','live'],'无此数据区',404)
    return BASE/s
@contextmanager
def db(folder):
    conn=sqlite3.connect(folder/'iris.db',timeout=8)
    conn.row_factory=sqlite3.Row
    conn.execute('pragma foreign_keys=on')
    try:
        with conn: yield conn
    finally: conn.close()
def rows(c,sql,*args):
    return [dict(x) for x in c.execute(sql,args)]
def get(c,sql,*args):
    row=c.execute(sql,args).fetchone()
    check(row is not None,'未找到记录，请检查编号',404)
    return dict(row)
def log(c,i,act,actor,note='',at=None):
    c.execute('insert into history(event,at,action,actor,note) values(?,?,?,?,?)',(i,at or stamp(),act,actor,note))
def digest(path):
    with path.open('rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
def seed(c):
    rng=random.Random(24)
    clock=now()
    places=['西土城路 · 学院桥南','北三环中路 · 北太平桥','中关村南大街 · 魏公村','学院南路 · 明光桥','知春路 · 蓟门桥','西直门北大街','北四环中路','西直门外大街','新街口外大街','西三环北路','德胜门外大街','清华东路']
    # Positions are illustrative, matched to the offline schematic.
    points=[(455,146),(709,214),(244,275),(493,311),(347,164),(547,376),(589,80),(352,405),(686,338),(88,257),(808,296),(279,43),(135,126),(828,114),(130,360),(636,450),(915,364),(544,223)]
    def loc(k):
        x,y=points[k%len(points)]
        return round(116.35+(x-500)*.000136,6),round(39.966+(250-y)*.000108,6)
    def name(k):return 'CT-%03d'%(k+1)
    for k in range(24):
        c.execute('insert into vehicles values(?,?,?)',(name(k),'采集车 %02d'%(k+1),stamp(clock-timedelta(days=10+k))))
        lng,lat=loc(k)
        for j in (2,1,0):
            c.execute('insert into positions(device,at,lng,lat,speed,location) values(?,?,?,?,?,?)',
              (name(k),stamp(clock-timedelta(seconds=15*j+2*k, hours=0 if k<18 else 6)),lng-.0007*j,lat,rng.randrange(8,58),places[k%12]))
    for k in range(4):
        p=ROOT/'samples'/f'{k}.webm'
        c.execute('insert into media values(?,?,?,?,?,?,?,?)',(k+1,'samples/'+p.name,f'samples/{k}.jpg',p.stat().st_size,digest(p),5,768,432))
    types=['压线行驶','违规停车','逆向行驶','违规变道']
    for day,total in enumerate([42,55,36,51,44,62,48][::-1]):
        offset=6-day
        for n in reversed(range(total)):
            t=clock-timedelta(days=offset)
            if offset:t=t.replace(hour=20,minute=56)
            t-=timedelta(seconds=int([49,214,493,780][n] if n<4 else 835+(n-4)*726))
            if t.date()!=(clock-timedelta(days=offset)).date():
                t=(clock-timedelta(days=offset)).replace(hour=0,minute=0,second=0)
            k=n if n<4 else rng.randrange(18)
            m=[0,2,3,1][n] if n<4 else rng.randrange(4)
            status='待复核' if not offset and n<12 else rng.choice(['已采纳']*4+['已排除'])
            i=c.execute("""insert into events(device,media,captured,received,location,lng,lat,kind,source,score,model,offset_s,status,seen)
              values(?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",(name(k),m+1,stamp(t),stamp(t),places[k%12],*loc(k),types[m],'模拟识别',rng.randrange(832,990)/1000,'SIM',2.4,status,int(offset>0 or n>=4))).lastrowid
            log(c,i,'模拟识别','演示终端',types[m],stamp(t))
            if status!='待复核':log(c,i,status,'演示复核员','模拟复核',stamp(t))
def initialize():
    for zone in ('demo','live'):
        folder=BASE/zone
        (folder/'media').mkdir(parents=True,exist_ok=True)
        with db(folder) as c:
            c.executescript((ROOT/'schema.sql').read_text('utf8'))
            c.execute('begin immediate')
            if not c.execute('pragma user_version').fetchone()[0]:
                for kind,content in [('压线行驶','查看标线是否连续可见，核对车轮与实线的位置变化。'),('违规停车','核对停留时段、现场标志及是否存在拥堵或临时避让。'),('逆向行驶','核对道路方向标志和车辆连续运动方向，排除画面镜像。'),('违规变道','检查变道前后轨迹、车道标线与周边车辆反应。'),('不礼让行人','查看人行横道、行人通行过程及车辆减速情况。')]:
                    c.execute('insert into rules(kind,content,reference,updated) values(?,?,?,?)',(kind,content,'项目复核提示，待补充正式依据',stamp()))
                if zone=='demo':seed(c)
                c.execute('pragma user_version=1')

def state(r):
    folder=space(r)
    with db(folder) as c:
        c.execute('begin')
        devices=rows(c,'''select v.*,p.at,p.lng,p.lat,p.speed,p.location from vehicles v
            left join positions p on p.seq=(select max(seq) from positions where device=v.id) order by v.id''')
        clock=now()
        for d in devices:
            d['online']=bool(d['at'] and (clock-datetime.fromisoformat(d['at'])).total_seconds()<=120)
            if folder.name=='demo' and re.fullmatch('CT-0(0[1-9]|1[0-8])',d['id']):
                d['online']=True
        return JSONResponse(dict(time=stamp(clock),vehicles=devices,
          events=rows(c,'''select e.*,m.seconds,m.bytes,m.width,m.height from events e join media m on e.media=m.id order by e.id desc'''),
          rules=rows(c,'select * from rules order by id')))
def history(r):
    with db(space(r)) as c:
        i=r.path_params['i']
        return JSONResponse(dict(media=get(c,'select m.digest,m.filename from events e join media m on m.id=e.media where e.id=?',i),
          history=rows(c,'select * from history where event=? order by id',i)))
def track(r):
    with db(space(r)) as c:
        return JSONResponse(rows(c,'select * from positions where device=? order by seq desc limit 30',r.path_params['device']))
def media(r):
    folder=space(r)
    with db(folder) as c:
        m=get(c,'select m.* from events e join media m on m.id=e.media where e.id=?',r.path_params['i'])
    name=m['preview' if r.path_params['mode']=='preview' else 'filename']
    path=(ROOT if name.startswith('samples/') else folder)/name
    check(path.is_file(),'文件不存在',404)
    return FileResponse(path,media_type={'.webm':'video/webm','.mp4':'video/mp4','.jpg':'image/jpeg','.png':'image/png'}[path.suffix])
def save(folder,d):
    dev=device(d)
    location=field(d,'location',96)
    kind=field(d,'kind',36,False)
    note=field(d,'note',500,False)
    lng=lat=None
    if d.get('lng') or d.get('lat'):lng,lat=number(d,'lng',-180,180),number(d,'lat',-90,90)
    try: captured=datetime.fromisoformat(d['captured']) if d.get('captured') else now()
    except (TypeError,ValueError):raise HTTPException(400,'采集时间格式错误')
    if captured.tzinfo:captured=captured.astimezone(TZ).replace(tzinfo=None)
    check(datetime(2000,1,1)<=captured<=now()+timedelta(minutes=5),'请检查采集时间')
    file=d.get('file')
    check(isinstance(file,UploadFile) and file.size and file.size<=LIMIT,'请选择 100 MB 以内的影像')
    ext=Path(file.filename or '').suffix.lower().replace('.jpeg','.jpg')
    check(ext in ('.webm','.mp4','.jpg','.png'),'支持 MP4、WebM、JPG 和 PNG')
    with db(folder) as c:get(c,'select * from vehicles where id=?',dev)
    uid=uuid.uuid4().hex
    path=folder/'media'/(uid+ext)
    preview=folder/'media'/(uid+'_preview.jpg')
    try:
        with path.open('xb') as f:shutil.copyfileobj(file.file,f)
        with path.open('rb') as f: sig=f.read(16)
        check({'.webm':sig.startswith(b'\x1aE\xdf\xa3'),'.mp4':sig[4:8]==b'ftyp','.jpg':sig.startswith(b'\xff\xd8\xff'),'.png':sig.startswith(b'\x89PNG\r\n\x1a\n')}[ext],'文件内容与扩展名不匹配')
        length=0
        if ext in ('.jpg','.png'):frame=cv2.imdecode(np.fromfile(path,dtype=np.uint8),cv2.IMREAD_COLOR)
        else:
            cap=cv2.VideoCapture(str(path),cv2.CAP_FFMPEG)
            try:
                fps=cap.get(cv2.CAP_PROP_FPS)
                count=cap.get(cv2.CAP_PROP_FRAME_COUNT)
                check(fps>0 and 0<count/fps<=7200,'无法读取时长或超过 2 小时')
                length=round(count/fps,3)
                cap.set(cv2.CAP_PROP_POS_FRAMES,int(count*.5))
                ok,frame=cap.read()
                if not ok:
                    cap.set(cv2.CAP_PROP_POS_FRAMES,0)
                    ok,frame=cap.read()
            finally:cap.release()
        check(frame is not None,'无法解码影像')
        h,w=frame.shape[:2]
        thumb=cv2.resize(frame,(448,max(1,int(h*448/w))),interpolation=cv2.INTER_AREA)
        cv2.imencode('.jpg',thumb)[1].tofile(preview)
        with db(folder) as c:
            mid=c.execute('insert into media(filename,preview,bytes,digest,seconds,width,height) values(?,?,?,?,?,?,?)',
              ('media/'+path.name,'media/'+preview.name,file.size,digest(path),length,w,h)).lastrowid
            i=c.execute('''insert into events(device,media,captured,received,location,lng,lat,kind,source,status,notes)
              values(?,?,?,?,?,?,?,?,?,?,?)''',(dev,mid,stamp(captured),stamp(),location,lng,lat,kind or '未分类','主动上报' if kind else '车端上传','待复核' if kind else '待分析',note)).lastrowid
            log(c,i,'接收影像',dev,note)
        return JSONResponse({'id':i,'status':'待复核' if kind else '待分析'},201)
    except Exception as e:
        path.unlink(missing_ok=True)
        preview.unlink(missing_ok=True)
        if isinstance(e,cv2.error): raise HTTPException(400,'影像解码失败')
        raise

async def upload(r):
    async with r.form(max_files=1,max_fields=12,max_part_size=4096) as data:
        return await run_in_threadpool(save,space(r),data)
async def update(r):
    try:d=await r.json()
    except ValueError: raise HTTPException(400,'请求需要 JSON')
    check(isinstance(d,dict))
    op=r.path_params['op']
    with db(space(r)) as c:
        c.execute('begin immediate')
        if op=='vehicles':
            dev=device(d)
            alias=field(d,'alias',36)
            c.execute('insert into vehicles values(?,?,?) on conflict(id) do update set alias=excluded.alias',(dev,alias,stamp()))
        elif op=='heartbeat':
            dev=device(d)
            get(c,'select * from vehicles where id=?',dev)
            c.execute('insert into positions(device,at,lng,lat,speed,location) values(?,?,?,?,?,?)',
              (dev,stamp(),number(d,'lng',-180,180),number(d,'lat',-90,90),number(d,'speed',0,500),field(d,'location',96)))
        elif op=='rules':
            c.execute('''insert into rules(kind,content,reference,updated) values(?,?,?,?)
             on conflict(kind) do update set content=excluded.content,reference=excluded.reference,updated=excluded.updated''',
             (field(d,'kind',36),field(d,'content',2000),field(d,'reference',300),stamp()))
        elif op=='read':
            last=int(number(d,'id',0,2**40))
            c.execute('update events set seen=1 where id<=? and status="待复核"',(last,))
        elif op in ['result','review','seen']:
            i=int(number(d,'id',1,2**40))
            ev=get(c,'select e.*,m.seconds from events e join media m on m.id=e.media where e.id=?',i)
            if op=='result':
                check(ev['status']=='待分析','此记录已处理，请刷新',409)
                kind=field(d,'kind',36)
                model=field(d,'model',60)
                score=number(d,'score',0,1)
                offset=number(d,'offset_s',0,ev['seconds']) if 'offset_s' in d else 0
                c.execute("""update events set kind=?,model=?,score=?,offset_s=?,source='模型识别',status='待复核',seen=0 where id=?""",(kind,model,score,offset,i))
                log(c,i,'模型识别',model,kind+' · '+str(round(score*100,1))+'%')
            elif op=='review':
                action=field(d,'status')
                check(action in ['已采纳','已排除','待复核'])
                check(ev['status']==d.get('previous') and action!=ev['status'],'状态已变化，请刷新',409)
                actor=field(d,'actor',32)
                note=field(d,'note',500)
                kind=field(d,'kind',36) if ev['status']=='待分析' else ev['kind']
                check(ev['status']=='待复核' and action!='待复核' or ev['status']!='待复核' and action=='待复核','请先转入待复核')
                c.execute('update events set status=?,seen=?,kind=? where id=?',(action,int(action!='待复核'),kind,i))
                log(c,i,action,actor,note)
            else:c.execute('update events set seen=1 where id=?',(i,))
        else: raise HTTPException(404,'接口不存在')
    return JSONResponse({'ok':True})
async def errors(request,exc):return JSONResponse({'error':exc.detail},status_code=exc.status_code)
api='/api/{space}/'
app=Starlette(routes=[
    Route(api+'state',state),Route(api+'events/{i:int}',history),Route(api+'track/{device}',track),
    Route(api+'media/{i:int}/{mode}',media),Route(api+'upload',upload,methods=['POST']),
    Route(api+'{op}',update,methods=['POST']),Mount('/',app=StaticFiles(directory=ROOT/'web',html=True))
],exception_handlers={HTTPException:errors})
app.add_middleware(TrustedHostMiddleware,allowed_hosts=['localhost','127.0.0.1'])
from starlette.middleware.base import BaseHTTPMiddleware
async def local_only(r,call_next):
    if r.method=='POST':
        if r.headers.get('origin',str(r.base_url).rstrip('/'))!=str(r.base_url).rstrip('/'):
            return JSONResponse({'error':'仅允许同源请求'},403)
        size=r.headers.get('content-length','')
        if not size.isdigit() or int(size)>(LIMIT+65536 if r.url.path.endswith('/upload') else 65536):
            return JSONResponse({'error':'请求过大或缺少长度'},413)
    response=await call_next(r)
    response.headers['Cache-Control']='no-store'
    response.headers['X-Content-Type-Options']='nosniff'
    response.headers['X-Frame-Options']='DENY'
    return response
app.add_middleware(BaseHTTPMiddleware,dispatch=local_only)
initialize()
if __name__=='__main__':
    port=int(os.environ.get('IRIS_PORT',8765))
    if '--open' in sys.argv:threading.Timer(1.4,webbrowser.open,args=(f'http://127.0.0.1:{port}/',)).start()
    uvicorn.run(app,host='127.0.0.1',port=port,access_log=False)
