# blender -b --factory-startup -P 4-bake.py -- <size> <samples>
import bpy, numpy as np, json, sys, math, time, os
R=os.path.abspath(os.path.join(os.path.dirname(__file__),'..','work')); size,spp=[int(v) for v in sys.argv[sys.argv.index('--')+1:][:2]]; T0=time.time()
say=lambda *a: print(f'[{time.time()-T0:6.1f}s]',*a,flush=True)
f=lambda n,s: np.fromfile(f'{R}/{n}.bin',np.float32).reshape(-1,3,s); P=f('pos2',3); N=f('nrm2',3)
cls,mat=[np.fromfile(f'{R}/{n}.bin',np.uint8) for n in ('cls','mat')]; NP=4; B=json.load(open(f'{R}/bake.json'))
bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene; sc.render.engine='CYCLES'; C=sc.cycles
pr=bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type='METAL'; pr.get_devices()
for d in pr.devices: d.use=d.type=='METAL'
C.device='GPU'; say('gpu',[d.name for d in pr.devices if d.use])
b3=lambda A: np.stack([A[...,0],-A[...,2],A[...,1]],-1)
# ---- materials: flat average colours, so bounced light carries the right tint
imgs=[bpy.data.images.new(f'LM{p}',size,size,alpha=False,float_buffer=True) for p in range(NP)]; mats=[]; tex=[]
for i in imgs: i.colorspace_settings.name='Non-Color'
for m in B['mats']:
    k=bpy.data.materials.new(m['name']); k.use_nodes=True; t=k.node_tree; t.nodes.clear(); out=t.nodes.new('ShaderNodeOutputMaterial'); d=t.nodes.new('ShaderNodeBsdfDiffuse')
    c=[min(.85,v) for v in m['color']]; d.inputs['Color'].default_value=(*c,1); sh=d.outputs[0]
    if m['glass'] and m['name'] in('glass','flute','flutec'):
        g=t.nodes.new('ShaderNodeBsdfTransparent'); v=.9 if m['name']=='glass' else .75; g.inputs[0].default_value=(v,v,v,1); sh=g.outputs[0]
    elif m['lamp'] or m['name'] in('drape',) or m['name'].startswith('leaf'):
        tr=t.nodes.new('ShaderNodeBsdfTransparent') if m['lamp'] else t.nodes.new('ShaderNodeBsdfTranslucent'); mx=t.nodes.new('ShaderNodeMixShader')
        if m['lamp']: lp=t.nodes.new('ShaderNodeLightPath'); t.links.new(lp.outputs['Is Shadow Ray'],mx.inputs[0])
        else: tr.inputs[0].default_value=(*c,1); mx.inputs[0].default_value=.35
        t.links.new(d.outputs[0],mx.inputs[1]); t.links.new(tr.outputs[0],mx.inputs[2]); sh=mx.outputs[0]
    t.links.new(sh,out.inputs[0]); n=t.nodes.new('ShaderNodeTexImage'); n.image=imgs[0]; tex.append(n); t.nodes.active=n; mats.append(k)
def build(name,ids,P=P,N=N):
    p=b3(P[ids]).reshape(-1,3); me=bpy.data.meshes.new(name); n=len(ids)
    me.vertices.add(n*3); me.vertices.foreach_set('co',p.astype(np.float32).ravel()); me.loops.add(n*3); me.loops.foreach_set('vertex_index',np.arange(n*3,dtype=np.int32)); me.polygons.add(n); me.polygons.foreach_set('loop_start',np.arange(0,n*3,3,dtype=np.int32))
    for k in mats: me.materials.append(k)
    me.polygons.foreach_set('material_index',mat[ids].astype(np.int32)); me.update(calc_edges=True); me.polygons.foreach_set('use_smooth',np.ones(n,bool))
    if name not in('HID','REST'): me.normals_split_custom_set(np.nan_to_num(b3(N[ids])).reshape(-1,3).tolist())
    o=bpy.data.objects.new(name,me); sc.collection.objects.link(o); assert len(me.polygons)==n; return o
LMi=[np.fromfile(f'{R}/lmi{p}.bin',np.uint32).astype(np.int64) for p in range(NP)]; IN,FR=[np.fromfile(f'{R}/{n}.bin',np.uint8) for n in('inside','front')]; PB=f('posb',3); NB=f('nrmb',3); VXi=np.nonzero((cls==2)&(IN==0))[0]; INi=[np.nonzero(IN==k)[0] for k in(1,2,3,4)]; HI=np.nonzero((cls==0)|(cls==3))[0]
LM=[build(f'LM{p}',LMi[p]) for p in range(NP)]; VX=build('VX',VXi); HIDo=build('HID',HI); REST=build('REST',np.nonzero((IN==0)&(FR==0))[0]); INo=[build(f'IN{k}',i,PB,NB) for k,i in enumerate(INi)]; say('meshes',[len(i) for i in LMi],len(VXi),len(HI))
for p in range(NP):
    uv=LM[p].data.uv_layers.new(name='LM'); a=np.fromfile(f'{R}/lmuv{p}.bin',np.float32); assert len(a)==len(LMi[p])*6; uv.data.foreach_set('uv',a)
np.concatenate([VXi,*INi]).astype(np.uint32).tofile(f'{R}/vxi.bin')
# ---- lights. Unit: 1 = 10,000 lux for daylight, 1 = 100 lux for lamps
w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; t=w.node_tree; bg=next(n for n in t.nodes if n.type=='BACKGROUND'); env=t.nodes.new('ShaderNodeTexEnvironment'); h=bpy.data.images.load(f'{R}/sky.exr'); h.colorspace_settings.name='Linear Rec.709'; env.image=h; t.links.new(env.outputs[0],bg.inputs[0])
S=json.load(open(f'{R}/sun.json')); sd=S['dir']; from mathutils import Vector
sl=bpy.data.lights.new('sun','SUN'); sl.energy=S['E']; sl.angle=.0095; sl.color=S['color']; so=bpy.data.objects.new('sun',sl); sc.collection.objects.link(so); so.rotation_euler=Vector((sd[0],-sd[2],sd[1])).to_track_quat('Z','Y').to_euler()
F=14; groups={'spots':[],'pendants':[],'lampsB':[]}
def lamp(g,x,y,z,lm,down,r=.12):
    l=bpy.data.lights.new('l','AREA' if down else 'POINT'); l.energy=lm*.1076; 
    if down: l.shape='DISK'; l.size=.3; l.spread=math.radians(130)
    else: l.shadow_soft_size=r
    o=bpy.data.objects.new('l',l); o.location=(x,-z,y); sc.collection.objects.link(o); o.hide_render=True; groups[g].append(o)
for g,x,y,z,lm,d in B['lamps']:
    live=y>13.4 and 15.2<x<31 and 11.8<z<30.3
    if 'tablelamp' in g: lamp('lampsB',x,y+.1,z,700,0,.15); continue
    if live and not d and abs(x-24.6)<.1: lamp('pendants',x,22.65,z,2600,0,.5); continue
    if live and not d and abs(x-26)<.1: continue
    lamp('spots' if d else 'lampsB',x,y-.06,z,lm*.8,d)
for u,v,r in [[-2,.15,.3],[-1,-.25,.38],[0,.1,.32],[1,-.3,.4],[2,.1,.3]]: lamp('pendants',26+u,19.4+v,25.5,440,0,r*.8)
lamp('lampsB',28.5,F+4.25,21.9,900,0,.2); say({k:len(v) for k,v in groups.items()})
C.samples=spp; C.use_adaptive_sampling=False; C.max_bounces=14; C.diffuse_bounces=12; C.transparent_max_bounces=16; C.sample_clamp_indirect=6; C.use_light_tree=True; C.caustics_reflective=C.caustics_refractive=False

for o in [VX,*INo]: o.data.attributes.active_color=o.data.attributes.new('L','FLOAT_COLOR','CORNER')
bk=sc.render.bake; bk.use_pass_color=False; bk.margin=6; bk.margin_type='EXTEND'
def bake(name,sky,sun,grp,direct=True):
    bg.inputs[1].default_value=1. if sky else 0.; so.hide_render=not sun
    for k,l in groups.items():
        for o in l: o.hide_render=k!=grp
    bk.use_pass_direct=direct; bk.use_pass_indirect=True; flt={'INDIRECT'}|({'DIRECT'} if direct else set())
    parts=[]
    for k in [*([0] if grp=='pendants' else range(NP)),'VX',*INo]:
        ins=k in INo
        for q in [*LM,VX,HIDo]: q.hide_render=ins
        REST.hide_render=not ins
        for q in INo: q.hide_render=q is not k
        o=k if ins else VX if k=='VX' else LM[k]
        if ins: k='VX'
        for q in bpy.context.selected_objects: q.select_set(False)
        if k!='VX':
            for n in tex: n.image=imgs[k]
        o.select_set(True); bpy.context.view_layer.objects.active=o; C.samples=max(1,int(spp*.75)) if k=='VX' else spp; bpy.ops.object.bake(type='DIFFUSE',pass_filter=flt,target='VERTEX_COLORS' if k=='VX' else 'IMAGE_TEXTURES',margin=6,use_clear=True)
        if k!='VX': q=np.empty(size*size*4,np.float32); imgs[k].pixels.foreach_get(q); q=q.reshape(size,size,4)[...,:3]; np.save(f'{R}/lm{k}_{name}.npy',q.astype(np.float32))
        else: q=np.empty(len(o.data.loops)*4,np.float32); o.data.attributes['L'].data.foreach_get('color',q); q=q.reshape(-1,4)[:,:3].astype(np.float32); parts.append(q)
        say(name,o.name,'mean',q.reshape(-1,3).mean(0).round(4).tolist(),'nan',int(np.isnan(q).sum()),'max',float(q.max()) if len(q) else 0)
    np.concatenate(parts).tofile(f'{R}/vx_{name}.bin')
only=[v for v in sys.argv[sys.argv.index('--')+3:] if not v.startswith('-')]
for n,a in {'sky':(1,0,None),'sun':(0,1,None,False),**{g:(0,0,g) for g in groups}}.items():
    if not only or n in only: bake(n,*a)
if '--blend' in sys.argv: bpy.ops.wm.save_as_mainfile(filepath=f'{R}/bake.blend')
