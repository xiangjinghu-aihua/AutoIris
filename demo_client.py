"""本地联调样例。仅写入演示库，不需要摄像头或模型。"""
from pathlib import Path
from urllib.request import Request, urlopen
import json, uuid, os
from urllib.error import HTTPError

URL='http://127.0.0.1:'+os.environ.get('IRIS_PORT','8765')+'/api/demo/'
def post(endpoint, obj):
    if isinstance(obj,dict):
        body=json.dumps(obj).encode()
        mime='application/json'
    else:body,mime=obj
    try:
        with urlopen(Request(URL+endpoint,body,{'Content-Type':mime}),timeout=30) as res:
            result=json.load(res)
            print(endpoint,res.status,result)
            return result
    except HTTPError as err:
        print(err.read().decode())
        raise

def multipart(path,fields):
    boundary=uuid.uuid4().hex
    pieces=[]
    for key,value in fields.items():
        pieces.append(f'--{boundary}\r\nContent-Disposition: form-data; name="{key}"\r\n\r\n{value}\r\n'.encode())
    pieces.append(f'--{boundary}\r\nContent-Disposition: form-data; name="file"; filename="{path.name}"\r\nContent-Type: video/webm\r\n\r\n'.encode())
    pieces.extend((path.read_bytes(),f'\r\n--{boundary}--\r\n'.encode()))
    return b''.join(pieces),'multipart/form-data; boundary='+boundary

def main():
    device='SIM-900'
    post('vehicles',dict(device=device,alias='联调样车'))
    position=dict(device=device,location='北邮西门 · 联调位置',lat=39.965,lng=116.351)
    post('heartbeat',dict(**position,speed=27))
    sample=Path(__file__).parent/'samples'/'0.webm'
    record=post('upload',multipart(sample,position))
    # 这里替换为识别组的真实推理结果，当前数值仅用于测试接口。
    post('result',dict(id=record['id'],model='SIM-TEST',kind='压线行驶',score=0.93,offset_s=2.4))
if __name__=='__main__':main()
