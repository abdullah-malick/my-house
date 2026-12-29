# Turns the scanned sky so its sun stands where Rawalpindi's sun is on a summer morning, and splits the sun off as its own light.
import bpy, numpy as np, os, json, math
R=os.path.abspath(os.path.join(os.path.dirname(__file__),'..','work')); L=np.array([.2126,.7152,.0722])
def load(n):
    i=bpy.data.images.load(f'{R}/tex/{n}.hdr'); w,h=i.size; a=np.empty(w*h*4,np.float32); i.pixels.foreach_get(a); return a.reshape(h,w,4)[...,:3]
def E(a):
    h,w,_=a.shape; el=((np.arange(h)+.5)/h-.5)*np.pi; k=np.maximum(np.sin(el),0)*np.cos(el)*(np.pi/h)*(2*np.pi/w); return (a*k[:,None,None]).sum((0,1))
r=math.pi/180; hr=8.0; dec=23.44*r; H=(hr+(-4*(75-73.12)-1.6)/60-12)*15*r; l=33.5*r; sh=math.sin(l)*math.sin(dec)+math.cos(l)*math.cos(dec)*math.cos(H); al=math.asin(sh)
az=math.atan2(-math.cos(dec)*math.sin(H),math.sin(dec)*math.cos(l)-math.cos(dec)*math.cos(H)*math.sin(l)); d=[math.cos(al)*math.cos(az-120*r),sh,math.cos(al)*math.cos(az-210*r)]
a=load('kloofendal_38d_partly_cloudy_puresky'); h,w,_=a.shape; lum=a@L; y,x=np.unravel_index(lum.argmax(),lum.shape); print('hdri sun el',((y+.5)/h-.5)*180,'real el',al/r,'az',az/r,'max',lum.max())
u=(math.atan2(d[2],d[0])/(2*math.pi)+.5)%1; a=np.roll(a,int(round(u*w-x)),1)
sky=np.minimum(a,np.percentile(lum,99.6)); sky[:h//2]=sky[h//2:h//2+8].mean((0,1))*.55
e=E(sky); sky=sky*(1.35/(e@L)); print('sky E',E(sky),'max',sky.max())
def exr(n,q):
    H_,W_,_=q.shape; i=bpy.data.images.new(n,W_,H_,float_buffer=True); i.colorspace_settings.name='Non-Color'; b=np.ones((H_,W_,4),np.float32); b[...,:3]=q; i.pixels.foreach_set(b.ravel()); i.filepath_raw=f'{R}/{n}.exr'; i.file_format='OPEN_EXR'; i.save()
half=sky.reshape(h//4,4,w//4,4,3).mean((1,3)); exr('sky',np.roll(half,half.shape[1]//2,1))
def web(n,q,M): (np.clip(q[::-1]/M,0,1)**(1/2.2)*255+.5).astype(np.uint8).tofile(f'{R}/{n}.rgb'); return M
du=load('qwantani_dusk_2_puresky'); dl=du@L; du=np.minimum(du,np.percentile(dl,99.8)); du=du*(1/(E(du)@L)); du[:h//2]=du[h//2:h//2+8].mean((0,1))*.4
json.dump({'dir':d,'E':8.2,'color':[1,.93,.82],'el':al/r,'w':w,'h':h,'day':web('sky_day',sky,float(sky.max())),'dusk':web('sky_dusk',du,float(du.max()))},open(f'{R}/sun.json','w'))
