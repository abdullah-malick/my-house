import * as T from 'three'; import { AIR } from './common.js';
// Trees, shrubs and grass from scans. Close trees are crossed cards of real leaf clusters on a real trunk; everything farther is a photograph of the whole tree that turns with you.
// Both carry the direction every leaf faces and how much sky it sees, so they take the light of the hour instead of a painted one.
const LEAF = `uniform sampler2D pc,pn;${AIR}
vec3 leafLight(vec3 c,vec3 n,float sky,float green,vec3 w,float sh){vec3 v=normalize(w-cameraPosition);float d=dot(n,sun),lit=clamp(d*.7+.3,0.,1.)*sh,thru=green*sh*(.10+.34*pow(max(dot(v,sun),0.),3.));
return c*(sunlight()*(lit+thru*vec3(1.,.95,.42))+skylight(n.y)*(.05+1.1*sky*sky+.1*sky)+lamps(w,n));}`;
const opts = un => ({ side: T.DoubleSide, forceSinglePass: true, alphaToCoverage: true, uniforms: un });
const CUT = 'float cutout(float a,vec2 t){vec2 s=max(abs(dFdx(t)),abs(dFdy(t)))*2048.;a*=1.+max(0.,log2(max(s.x,s.y)))*.22;return clamp((a-.45)/max(fwidth(a),.06)+.5,0.,1.);}'; // smaller copies of a picture lose leaves, so give the cover back

export function trees(un, a, list) { // list: x y z height yaw tint(3)
  const g = a.g; g.instanceCount = list.length; g.setAttribute('at', new T.InstancedBufferAttribute(Float32Array.from(list.flatMap(q => q.slice(0, 4))), 4)); g.setAttribute('turn', new T.InstancedBufferAttribute(Float32Array.from(list.flatMap(q => [Math.cos(q[4]), Math.sin(q[4]), q[8] || 1])), 3)); g.setAttribute('tint', new T.InstancedBufferAttribute(Float32Array.from(list.flatMap(q => q.slice(5, 8))), 3));
  const m = new T.Mesh(g, new T.ShaderMaterial({ ...opts({ ...un, pc: { value: a.c }, pn: { value: a.n }, R: { value: a.R } }), vertexShader: `attribute vec2 ext;attribute vec4 at;attribute vec3 turn,tint;uniform float R,time;varying vec3 n,c,w;varying vec2 t,x,r;
vec3 spin(vec3 p){return vec3(turn.x*p.x+turn.y*p.z,p.y,-turn.y*p.x+turn.x*p.z);}void main(){vec3 p=position*R;p.xz*=turn.z;float q=at.x*.37+at.z*.73,b=max(p.y,0.);w=spin(p)*at.w+at.xyz;w.xz+=b*b*at.w*vec2(.010,.006)*(sin(time*1.1+q)+.4*sin(time*2.6+q*3.+position.x*9.));w+=ext.y*at.w*.0035*sin(time*vec3(2.3,2.9,2.1)+position.yzx*40.+q);
n=spin(normal);c=tint;t=uv;x=ext;r=turn.xy;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`, fragmentShader: `varying vec3 n,c,w;varying vec2 t,x,r;${LEAF}${CUT}void main(){vec4 k=texture2D(pc,t);vec3 v=normalize(w-cameraPosition),N=normalize(n);
if(x.y>.5){k.a*=smoothstep(.04,.34,abs(dot(N,v)));float f=cutout(k.a,t);if(f<.12)discard;vec4 b=texture2D(pn,t);vec3 o=b.xyz*2.-1.;o=normalize(vec3(r.x*o.x+r.y*o.z,o.y,-r.y*o.x+r.x*o.z));float g=smoothstep(-.02,.05,k.g-k.r*.82);gl_FragColor=vec4(haze(leafLight(k.rgb*mix(vec3(.8),c,g),o,b.a,g,w,(.12+.88*(shade1(w+o*.4+sun*.8)*.5+shade1(w+o*.4+sun*2.2)*.5))*smoothstep(.02,.5,b.a)),w)*gain,f);}
else{if(dot(N,v)>0.)N=-N;gl_FragColor=vec4(haze(k.rgb*1.1*(sunlight()*max(dot(N,sun),0.)*shade1(w+N*.35+sun*.35)+skylight(N.y)*(.2+.8*x.x)+lamps(w,N)),w)*gain,1.);}}` }));
  m.frustumCulled = false; m.matrixAutoUpdate = false; return m;
}

export function photos(un, far, list, eye) { // list: slot x y z height widen yaw(fixed) or null tint(3); sorted so that near ones hide far ones cheaply
  list.sort((p, q) => Math.hypot(p[1] - eye[0], p[3] - eye[2]) - Math.hypot(q[1] - eye[0], q[3] - eye[2])); const n = list.length, at = new Float32Array(n * 4), sz = new Float32Array(n * 4), tn = new Float32Array(n * 4), ro = new Float32Array(n * 4);
  list.forEach((q, i) => { const s = far.slots[q[0]], h = q[4], face = q[6] ?? Math.atan2(eye[0] - q[1], eye[2] - q[3]), psi = face - s[2]; at.set([q[1], q[2], q[3], h], i * 4); sz.set([s[3] * h * q[5], s[4] * h, s[5] * h, q[6] === null ? 1 : 0], i * 4); ro.set([Math.cos(psi), Math.sin(psi), face, s[1]], i * 4); tn.set([q[7], q[8], q[9], q[10] ?? 1], i * 4); });
  const g = new T.InstancedBufferGeometry(); g.instanceCount = n; g.setAttribute('position', new T.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); for (const [k, a] of [['at', at], ['sz', sz], ['ro', ro], ['tint', tn]]) g.setAttribute(k, new T.InstancedBufferAttribute(a, 4));
  const m = new T.Mesh(g, new T.ShaderMaterial({ ...opts({ ...un, pc: { value: far.c }, pn: { value: far.n } }), vertexShader: `attribute vec4 at,sz,ro,tint;uniform float time;varying vec3 w;varying vec4 c;varying vec2 t;varying vec3 r;varying float edge;void main(){vec2 d=cameraPosition.xz-at.xz;d=sz.w>.5?normalize(d):vec2(sin(ro.z),cos(ro.z));vec3 U=vec3(d.y,0.,-d.x);float y=position.y,q=at.x*.31+at.z*.47;
w=at.xyz+U*position.x*sz.x+vec3(0.,mix(sz.y,sz.z,y),0.);w+=U*y*y*at.w*.011*(sin(time*1.1+q)+.4*sin(time*2.7+q*2.));vec2 k=vec2(mod(ro.w+.5,8.)-.5,floor((ro.w+.5)/8.));t=(floor(k+.5)+.5+vec2(position.x,1.-2.*y)*.492)/8.;c=tint;r=vec3(sin(ro.z),cos(ro.z),at.w);if(sz.w<.5){vec3 e=normalize(cameraPosition-w);edge=smoothstep(.08,.45,abs(dot(vec3(sin(ro.z),0.,cos(ro.z)),e)));}else edge=1.;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
    fragmentShader: `varying vec3 w,r;varying vec4 c;varying vec2 t;varying float edge;${LEAF}${CUT}void main(){vec4 k=texture2D(pc,t);k.a*=edge;float f=cutout(k.a,t);if(f<.12)discard;vec4 b=texture2D(pn,t);vec3 o=vec3(b.xy*2.-1.,0.);o.z=sqrt(max(.02,1.-dot(o.xy,o.xy)));o=normalize(vec3(r.y*o.x+r.x*o.z,o.y+.09*o.z,-r.x*o.x+r.y*o.z));float g=smoothstep(-.02,.05,k.g-k.r*.82);gl_FragColor=vec4(haze(leafLight(k.rgb*mix(vec3(.8),c.rgb,g),o,b.a*c.a,g,w,(.06+.94*b.z)*shade1(w+sun*(1.+r.z*.3))),w)*gain,f);}` }));
  m.frustumCulled = false; m.matrixAutoUpdate = false; return m;
}
