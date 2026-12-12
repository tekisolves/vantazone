# tiny GLB reader: returns json, bin, and helpers to read accessors (numpy)
import json,struct,numpy as np
CT={5120:np.int8,5121:np.uint8,5122:np.int16,5123:np.uint16,5125:np.uint32,5126:np.float32}
NC={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}
def load(p):
    b=open(p,'rb').read();n=struct.unpack('<I',b[12:16])[0];J=json.loads(b[20:20+n]);o=20+n
    bl=struct.unpack('<I',b[o:o+4])[0];B=b[o+8:o+8+bl];return J,B
def acc(J,B,i):
    a=J['accessors'][i];v=J['bufferViews'][a['bufferView']];dt=CT[a['componentType']];nc=NC[a['type']]
    off=v.get('byteOffset',0)+a.get('byteOffset',0);st=v.get('byteStride',0);it=np.dtype(dt).itemsize*nc
    if st and st!=it:
        raw=np.frombuffer(B,np.uint8,count=st*(a['count']-1)+it,offset=off);raw=np.lib.stride_tricks.as_strided(raw,(a['count'],it),(st,1)).copy()
        x=raw.view(dt).reshape(a['count'],nc)
    else:x=np.frombuffer(B,dt,count=a['count']*nc,offset=off).reshape(a['count'],nc)
    if a.get('normalized'):x=np.maximum(x.astype(np.float32)/np.iinfo(dt).max,-1)
    return x.copy()
