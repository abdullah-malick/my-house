# A sharper sky from the 8K scan: same turn, same brightness scale as 3-sky.py (light is baked to it), only the part above -11 degrees is kept.
import bpy, numpy as np, os, json, math
W=os.path.abspath(os.path.join(os.path.dirname(__file__),'..','work')); J=json.load(open(os.environ['SUN'])); L=np.array([.2126,.7152,.0722],np.float32); d=J['dir']
def load(f):
    i=bpy.data.images.load(f); w,h=i.size; a=np.empty(w*h*4,np.float32); i.pixels.foreach_get(a); return a.reshape(h,w,4)[...,:3]
def E(a):
    h,w,_=a.shape; el=((np.arange(h)+.5)/h-.5)*np.pi; k=np.maximum(np.sin(el),0)*np.cos(el)*(np.pi/h)*(2*np.pi/w); return (a*k[:,None,None]).sum((0,1))
def out(n,a,M):
    h=a.shape[0]; b=a[int(h*.4375):][::-1]; r=(np.clip(b/M,0,1)**(1/2.2)*255+.5).astype(np.uint8); r.tofile(f'{W}/{n}.rgb'); print(n,r.shape)
old=load(f'{W}/tex/kloofendal_38d_partly_cloudy_puresky.hdr'); h0,w0,_=old.shape; lum=old@L; x0=np.unravel_index(lum.argmax(),lum.shape)[1]; u=(math.atan2(d[2],d[0])/(2*math.pi)+.5)%1; turn=int(round(u*w0-x0)); cap=np.percentile(lum,99.6)
s=np.minimum(old,cap); s[:h0//2]=s[h0//2:h0//2+8].mean((0,1))*.55; k=1.35/(E(s)@L)
a=load(f'{W}/scan/sky8k/day.hdr'); n=a.shape[1]//w0; q=a[:,:].reshape(h0,n,w0,n,3).mean((1,3)); print('scale of the two scans',float(np.median((q@L)[h0//2+50:]/lum[h0//2+50:])),'turn',turn/w0*360)
a=np.minimum(np.roll(a,turn*n,1),cap)*k; out('sky8_day',a,J['day'])
du=load(f'{W}/tex/qwantani_dusk_2_puresky.hdr'); dl=du@L; du=np.minimum(du,np.percentile(dl,99.8)); h=du.shape[0]; f=du.copy(); f[:h//2]=f[h//2:h//2+8].mean((0,1))*.4; g=np.minimum(du,np.percentile(dl,99.8)); out('sky8_dusk',g*(1/(E(du)@L)),J['dusk'])
