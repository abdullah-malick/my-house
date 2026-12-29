# Intel Open Image Denoise (built into Blender) over each baked light map
import bpy, numpy as np, os, sys, time
R=os.path.abspath(os.path.join(os.path.dirname(__file__),'..','work')); only=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []; names=[f'{p}_{g}' for g in ['sky','sun','spots','pendants','lampsB'] for p in range(4) if (g!='pendants' or p==0) and (not only or f'{p}_{g}' in only)]
sc=bpy.context.scene; sc.render.resolution_percentage=100; sc.view_settings.view_transform='Raw'; sc.render.image_settings.file_format='OPEN_EXR'; sc.render.image_settings.color_depth='32'
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
cd=bpy.data.cameras.new('c'); co=bpy.data.objects.new('c',cd); sc.collection.objects.link(co); sc.camera=co
t=bpy.data.node_groups.new('dn','CompositorNodeTree'); sc.compositing_node_group=t; t.interface.new_socket('Image',in_out='OUTPUT',socket_type='NodeSocketColor')
im=t.nodes.new('CompositorNodeImage'); dn=t.nodes.new('CompositorNodeDenoise'); out=t.nodes.new('NodeGroupOutput'); t.links.new(im.outputs[0],dn.inputs[0]); t.links.new(dn.outputs[0],out.inputs[0])
def hdr(d):
    for s in d.inputs:
        if s.name=='HDR': s.default_value=True
hdr(dn)
def run(a,S,n):
    i=bpy.data.images.new('i',S,S,float_buffer=True); i.colorspace_settings.name='Non-Color'; b=np.ones((S,S,4),np.float32); b[...,:3]=a; i.pixels.foreach_set(b.ravel()); i.update(); i.filepath_raw=f'{R}/tmp_{n}.exr'; i.file_format='OPEN_EXR'; i.save(); i2=bpy.data.images.load(f'{R}/tmp_{n}.exr',check_existing=False); i2.colorspace_settings.name='Linear Rec.709'; im.image=i2
    sc.render.resolution_x=sc.render.resolution_y=S; sc.render.filepath=f'{R}/out_{n}.exr'; bpy.ops.render.render(write_still=True)
    r=bpy.data.images.load(f'{R}/out_{n}.exr',check_existing=False); r.colorspace_settings.name='Linear Rec.709'; q=np.empty(S*S*4,np.float32); r.pixels.foreach_get(q)
    for x in (i,i2,r): bpy.data.images.remove(x)
    os.remove(f'{R}/tmp_{n}.exr'); os.remove(f'{R}/out_{n}.exr'); return q.reshape(S,S,4)[...,:3].copy()
dead={}; rect={}
def box(a,r):
    h,w=a.shape; c=np.zeros((h+1,w+1)); c[1:,1:]=a.cumsum(0).cumsum(1); y0=np.maximum(np.arange(h)-r,0); y1=np.minimum(np.arange(h)+r+1,h); x0=np.maximum(np.arange(w)-r,0); x1=np.minimum(np.arange(w)+r+1,w); return (c[y1][:,x1]-c[y0][:,x1]-c[y1][:,x0]+c[y0][:,x0])/((y1-y0)[:,None]*(x1-x0)[None])
for p in range(4): # where a face runs under a wall or a cupboard no light ever arrives: treat it as a gap, one pixel wider, and fill it from its neighbours
    # a trace of light leaking into a hairline gap does not count as lit: compare every pixel with its surroundings on the same wall, never with the next wall in the picture
    ch=np.fromfile(f'{R}/chart{p}.bin',np.int32); uv=np.fromfile(f'{R}/lmuv{p}.bin',np.float32).reshape(-1,3,2); V={g:np.load(f'{R}/lm{p}_{g}.npy').max(-1) for g in ['sky','sun','spots','lampsB']}; S=V['sky'].shape[0]
    o=np.argsort(ch,kind='stable'); cut=np.flatnonzero(np.diff(ch[o]))+1; st=np.r_[0,cut]; lo=np.floor(np.minimum.reduceat(uv[o].min(1),st)*S).astype(int)-2; hi=np.ceil(np.maximum.reduceat(uv[o].max(1),st)*S).astype(int)+2; lo=np.maximum(lo,0); hi=np.minimum(hi,S); live=np.zeros((S,S),bool)
    rect[p]=[(max(a[0]+2,0),max(a[1]+2,0),min(b[0]-2,S),min(b[1]-2,S)) for a,b in zip(lo,hi)]
    for (x0,y0),(x1,y1) in zip(lo,hi):
        for v in V.values():
            c=v[y0:y1,x0:x1]
            if c.size==0 or c.max()<=0: continue
            c=np.minimum(c,np.percentile(c[c>0],90)); live[y0:y1,x0:x1]|=(box(c,2)>np.maximum(box(c,20)*.08,c.mean()*.02))
    live=live; m=np.fromfile(f'{R}/mask{p}.bin',np.uint8).reshape(live.shape)>0; d=m&~live; q=d|~m; e=q[:-1,:-1]&q[1:,:-1]&q[:-1,1:]&q[1:,1:]; q=np.zeros_like(d); q[:-1,:-1]|=e; q[1:,:-1]|=e; q[:-1,1:]|=e; q[1:,1:]|=e; d&=q; w=d.copy()
    for _ in range(3): d=w.copy(); w[1:]|=d[:-1]; w[:-1]|=d[1:]; w[:,1:]|=d[:,:-1]; w[:,:-1]|=d[:,1:]
    w&=m; dead[p]=~m|w; (m&~w).astype(np.uint8).tofile(f'{R}/live{p}.bin'); print(f'[dn] page {p}: {d.sum()/m.sum()*100:.1f}% never lit',flush=True)
for n in names:
    t0=time.time(); a=np.load(f'{R}/lm{n}.npy'); S=a.shape[0]; empty=dead[int(n[0])]
    # fill the gaps between charts first, so the denoiser sees no black edges
    f=a.copy(); w=(~empty).astype(np.float32)
    lv=[(f*w[...,None],w)]
    while lv[-1][1].shape[0]>4:
        c,q=lv[-1]; h=c.shape[0]//2; lv.append((c.reshape(h,2,h,2,3).sum((1,3)),q.reshape(h,2,h,2).sum((1,3))))
    up=lv[-1][0]/np.maximum(lv[-1][1],1e-9)[...,None]
    for c,q in lv[-2::-1]:
        up=up.repeat(2,0).repeat(2,1); m=q>0; v=c/np.maximum(q,1e-9)[...,None]; up=np.where(m[...,None],v,up)
    # the denoiser judges noise against the brightness of the whole picture and leaves dim rooms grainy, so even out the brightness patch by patch first
    c,q=lv[4]; h=c.shape[0]; b=(up.reshape(h,16,h,16,3).sum((1,3))/256).max(-1); lit=q>0; b=np.where(lit,(c/np.maximum(q,1e-9)[...,None]).max(-1),b)
    P=np.pad(b,2,'edge'); b=sum(P[y:y+h,x:x+h]*w1 for y,x,w1 in [(a1,a2,[1,2,3,2,1][a1]*[1,2,3,2,1][a2]/81) for a1 in range(5) for a2 in range(5)]); t1=(np.arange(S)+.5)/16-.5; k=np.clip(np.floor(t1).astype(int),0,h-2); fr=np.clip(t1-k,0,1).astype(np.float32); r0=b[k]*(1-fr)[:,None]+b[k+1]*fr[:,None]; base=(r0[:,k]*(1-fr)+r0[:,k+1]*fr)[...,None]+1e-4
    # every wall is judged by its own brightness, not by that of whatever lies next to it in the picture
    own=(~empty).astype(np.float32); y=a.max(-1)
    for x0,y0,x1,y1 in rect[int(n[0])]:
        o=own[y0:y1,x0:x1]
        if o.size and o.any(): z=np.where(o>0,np.minimum(y[y0:y1,x0:x1],np.percentile(y[y0:y1,x0:x1][o>0],98)),0); k=box(o,14); base[y0:y1,x0:x1,0]=np.where(k>0,box(z,14)/np.maximum(k,1e-6),base[y0:y1,x0:x1,0])+1e-4
    q=run(run(np.minimum(up/base,12)*.4,S,n),S,n)/.4*base
    # whatever grain is left (single points that differ from their neighbours; a real shadow edge does not) gets blurred inside its own wall, more where there is more of it
    y=q.max(-1); st=np.stack([np.roll(y,(a1,a2),(0,1)) for a1 in(-1,0,1) for a2 in(-1,0,1)]); g=np.abs(y-np.median(st,0))/(base[...,0]+1e-3); tot=0.
    for x0,y0,x1,y1 in rect[int(n[0])]:
        o=own[y0:y1,x0:x1]
        if not o.size or not o.any(): continue
        k=box(o,5)+1e-6; nz=np.clip((box(g[y0:y1,x0:x1]*o,5)/k-.02)/.03,0,1)*o
        if nz.max()<=0: continue
        k2=box(box(o,3),3)+1e-6; tot+=float(nz.sum())
        for c in range(3): z=q[y0:y1,x0:x1,c]; z[...]=z*(1-nz)+box(box(z*o,3),3)/k2*nz
    share=tot/float(own.sum())
    np.save(f'{R}/dn{n}.npy',np.maximum(q,0).astype(np.float32))
    d=lambda z:float(np.abs(np.diff(z,axis=1))[~(empty[:,1:]|empty[:,:-1])].mean()); print(f'[dn] {n} blurred {share:.2f} mean {a[~empty].mean():.4f}->{q[~empty].mean():.4f} roughness {d(a):.5f}->{d(q):.5f} {time.time()-t0:.1f}s',flush=True)
