// Building kit. Sizes are in feet: x left to right, z back (0) to street (90), y up.
// Holds the materials (surface textures are generated on the graphics card from noise)
// and helpers that add solid pieces to a group such as 'gf', 'gf:plan' or 'gf:mark'.
import * as THREE from './lib/three.module.min.js';
export const T = THREE;
let seed = 7;
export const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
export const reseed = n => { seed = n; };

// ---------- Surface textures ----------
// One shader paints colour + height, a second one turns height into a normal map and roughness.
const NOISE = `
float h1(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.y*(p.x+7.1));}
vec2 h2(vec2 p){return vec2(h1(p),h1(p+17.7));}
float vn(vec2 p,vec2 r){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);
 #define H(o) h1(mod(i+o,r)+r*.013)
 return mix(mix(H(vec2(0,0)),H(vec2(1,0)),f.x),mix(H(vec2(0,1)),H(vec2(1,1)),f.x),f.y);}
float fbm(vec2 u,vec2 r,int o){float s=0.,a=.5,t=0.;for(int i=0;i<8;i++){if(i>=o)break;s+=a*vn(u*r,r);t+=a;r*=2.;a*=.52;}return s/t;}
vec3 cell(vec2 u,vec2 r){vec2 p=u*r,i=floor(p),f=fract(p);float a=9.,b=9.;vec2 id;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),q=mod(i+g,r),o=.15+.7*h2(q);float d=length(g+o-f);if(d<a){b=a;a=d;id=q;}else if(d<b)b=d;}return vec3(a,b,h1(id+3.));}
`;
const PAINT = `precision highp float;varying vec2 u;uniform int k;uniform vec3 a,b,c;uniform vec4 q;
${NOISE}
void main(){vec3 col=a;float h=.5,r=q.w;float m=fbm(u,vec2(5.),6),f=fbm(u+.3,vec2(48.),3);
if(k==0){ // trowelled plaster
 float t=fbm(u+vec2(m*.12,0.),vec2(9.,14.),6),p=smoothstep(.62,.8,fbm(u,vec2(90.),2));
 col=mix(a,b,smoothstep(.3,.72,t));col=mix(col,c,smoothstep(.55,.8,m)*.45);col*=.95+.1*f-.06*p;h=t*.55+f*.25-p*.12;r=q.w-.1*t;}
else if(k==1){ // painted wall
 h=fbm(u,vec2(60.),4)*.5+m*.25;col=mix(a,b,m*.7);}
else if(k==2){ // solid timber, grain along u
 vec2 g=vec2(u.x+.015*vn(u*vec2(4.,3.),vec2(4.,3.)),u.y+.05*fbm(u,vec2(2.,5.),3));
 float w=vn(g*vec2(2.,26.),vec2(2.,26.)),fi=vn(g*vec2(5.,210.),vec2(5.,210.)),ri=.5+.5*sin(6.2832*(u.y*7.+2.2*fbm(u,vec2(2.,4.),4)));
 col=mix(a,b,w*.55+.3*ri);col=mix(col,c,smoothstep(.5,1.,fi)*.26);h=.5-.2*smoothstep(.55,1.,fi)+.05*w;r=q.w+.1*fi;}
else if(k==3){ // timber floor boards
 float n=q.y,row=floor(u.y*n),ox=h1(vec2(row,5.)),x=u.x*q.x+ox,bd=floor(x),id=h1(vec2(row,mod(bd,q.x)+9.));
 vec2 l=vec2(fract(x),fract(u.y*n)),e=min(l,1.-l)*vec2(8./q.x*n/8.,1.);
 float gw=vn(vec2(u.x*3.+id*7.,u.y*n*7.),vec2(3000.)),fi=vn(vec2(u.x*14.+id*30.,u.y*n*46.),vec2(9000.)),ri=.5+.5*sin(u.y*n*9.+id*40.+5.*vn(vec2(u.x*4.+id*9.,u.y*n*1.5),vec2(3000.)));
 col=mix(a,b,.55*id+.3*gw+.15*ri);col=mix(col,c,.34*smoothstep(.55,1.,fi)+.12*ri);float gap=smoothstep(0.,.035,min(e.x*2.2,e.y));col*=.45+.55*gap;h=.6*gap+.12*(1.-fi)+.05*id;r=q.w+.14*fi+.1*(id-.5)+.3*(1.-gap);}
else if(k==4){ // tile. q.xy tiles across and down, q.z half offset and hand made wobble
 vec2 p=u*q.xy;float row=floor(p.y);p.x+=(q.z>1.?.5:0.)*mod(row,2.);vec2 i=vec2(mod(floor(p.x),q.x),row),l=fract(p);float id=h1(i+2.),wob=fract(q.z);
 vec2 sz=vec2(1.,q.x/q.y),e=min(l,1.-l)*sz;float d=min(e.x,e.y),g=wob<.09?smoothstep(.005,.013,d):smoothstep(.018,.045,d);
 vec2 tl=(h2(i+8.)-.5)*wob;col=mix(a,b,id);col=mix(col,c,smoothstep(.45,.8,m)*.35);col*=.93+.14*fbm(u+id,q.xy*3.,3);
 col=mix(vec3(.62,.58,.52)*(.4+.6*max(a,b)),col,g);h=g*.6+dot(l-.5,tl)*.6+.06*m+.1*wob*fbm(u,q.xy*2.,3);r=mix(.9,q.w+.12*id*wob+.1*(m-.5),g);}
else if(k==5){ // woven cloth
 vec2 p=u*q.x;float w=.5+.5*sin(p.x*6.2832),v=.5+.5*sin(p.y*6.2832),ck=mod(floor(p.x)+floor(p.y),2.);h=mix(w,v,ck)*.7+.3*f;col=mix(a,b,.6*fbm(u,vec2(20.),4)+.35*h);col*=.86+.2*h;r=.95;}
else if(k==6){ // lawn
 float t=fbm(u,vec2(120.,150.),3);col=mix(a,b,smoothstep(.2,.8,t));col=mix(col,c,smoothstep(.5,.75,fbm(u,vec2(6.),4))*.6);col*=.65+.6*t;h=t;r=.95;}
else if(k==7){ // pebbles
 vec3 v=cell(u,vec2(q.x));float d=smoothstep(0.,.34,v.y-v.x);col=mix(a,b,v.z);col=mix(col,c,step(.82,v.z));col*=.35+.65*d;h=d*(1.-v.x*.6);r=q.w;}
else if(k==8){ // woven cane
 vec2 p=u*q.x,l=fract(p)-.5;float s=max(smoothstep(.2,.12,abs(l.x)),smoothstep(.2,.12,abs(l.y)));s=max(s,.7*max(smoothstep(.12,.05,abs(l.x+l.y)),smoothstep(.12,.05,abs(l.x-l.y))));col=mix(c,mix(a,b,f),s);h=s;r=.7;}
else if(k==9){ // stone top with soft veins
 float v=abs(fbm(u+.2*m,vec2(3.),6)-.5);col=mix(b,a,smoothstep(0.,.05,v));col*=.97+.05*f;h=.5;r=q.w;}
else if(k==10){ // asphalt and ground
 vec3 v=cell(u,vec2(110.));col=mix(a,b,v.z*.6+.4*m);col=mix(col,c,smoothstep(.4,.8,m)*.5);h=.4*(1.-v.x)+.3*f;r=.95;}
else if(k==11){ // rug: borders and a quiet pattern
 vec2 p=u*q.x;float w=.5+.5*sin(p.y*6.2832);float z=step(.5,fract(u.x*4.+.25*sin(u.y*6.2832*4.)));col=mix(a,b,z*.8);col=mix(col,c,.35*f);col*=.8+.3*w;h=w*.6+.4*f;r=.97;}
gl_FragColor=vec4(pow(clamp(col,0.,1.),vec3(.4545)),h);}`;
const RELIEF = `precision highp float;varying vec2 u;uniform sampler2D t;uniform float px,s;
void main(){float o=px,l=texture2D(t,u-vec2(o,0)).a,r=texture2D(t,u+vec2(o,0)).a,d=texture2D(t,u-vec2(0,o)).a,p=texture2D(t,u+vec2(0,o)).a;gl_FragColor=vec4(normalize(vec3((l-r)*s,(d-p)*s,1.))*.5+.5,1.);}`;
const VS = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';
let R = null, aniso = 4;
const quad = new T.Mesh(new T.PlaneGeometry(2, 2)), qs = new T.Scene(), qc = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); quad.frustumCulled = false; qs.add(quad);
export function blit(material, target) { quad.material = material; R.setRenderTarget(target); R.render(qs, qc); }
const lin = h => { const c = new T.Color(h); return new T.Vector3(c.r, c.g, c.b); };
// kind, colours a b c, params x y z, roughness, feet covered by one repeat, relief strength, size
function bake([kind, a, b, c, q, rough, feet, relief, size = 512]) {
  const opt = { type: T.HalfFloatType, magFilter: T.NearestFilter, minFilter: T.NearestFilter, depthBuffer: false };
  const tmp = new T.WebGLRenderTarget(size, size, opt); tmp.texture.wrapS = tmp.texture.wrapT = T.RepeatWrapping; tmp.texture.magFilter = tmp.texture.minFilter = T.LinearFilter;
  const p = new T.ShaderMaterial({ vertexShader: VS, fragmentShader: PAINT, uniforms: { k: { value: kind }, a: { value: lin(a) }, b: { value: lin(b) }, c: { value: lin(c) }, q: { value: new T.Vector4(...q, rough) } }, depthTest: false, depthWrite: false });
  blit(p, tmp);
  const mk = () => { const t = new T.WebGLRenderTarget(size, size, { type: T.UnsignedByteType, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, depthBuffer: false }); t.texture.wrapS = t.texture.wrapT = T.RepeatWrapping; t.texture.anisotropy = aniso; t.texture.repeat.set(1 / feet, 1 / feet); return t; };
  const alb = mk(), nor = mk(), rgh = mk();
  // colour is stored gamma coded and opened up again in the material (see DECODE)
  blit(new T.ShaderMaterial({ vertexShader: VS, fragmentShader: 'varying vec2 u;uniform sampler2D t;void main(){gl_FragColor=vec4(texture2D(t,u).rgb,1.);}', uniforms: { t: { value: tmp.texture } }, depthTest: false }), alb);
  blit(new T.ShaderMaterial({ vertexShader: VS, fragmentShader: RELIEF, uniforms: { t: { value: tmp.texture }, px: { value: 1 / size }, s: { value: relief } }, depthTest: false }), nor);
  p.fragmentShader = PAINT.replace('gl_FragColor=vec4(pow(clamp(col,0.,1.),vec3(.4545)),h);', 'gl_FragColor=vec4(0.,clamp(r,.04,1.),0.,1.);'); p.needsUpdate = true; blit(p, rgh);
  tmp.dispose(); return { map: alb.texture, normalMap: nor.texture, roughnessMap: rgh.texture };
}

// ---------- Materials ----------
const O = [0, 0, 0];
export const SPEC = {
  ext: { t: [0, '#d9cdb9', '#d1c4af', '#e0d6c5', O, .95, 9, 2.4, 1024], macro: .05 },
  int: { t: [1, '#f1e9dc', '#ede4d6', '#ffffff', O, .9, 6, .5], macro: .02 },
  accent: { t: [0, '#bda388', '#b4997d', '#c7ae95', O, .92, 7, 1.6], macro: .04 },
  cope: { t: [0, '#e2dacb', '#d9cfbd', '#eae3d6', O, .7, 5, 2] },
  top: { t: [9, '#eee8dc', '#cfc4b1', '#fff', O, .22, 6, 0] },
  oak: { t: [2, '#bb9a70', '#a98860', '#7f6140', O, .5, 4, 2], grain: 1 },
  walnut: { t: [2, '#76583f', '#634731', '#3d2a1b', O, .46, 4, 2], grain: 1 },
  timber: { t: [2, '#977354', '#836044', '#553b27', O, .6, 4, 2.2], grain: 1 },
  // the blocks round the stair and every timber screen share one warm brown, taken from her photo
  brick: { t: [0, '#957152', '#8b6749', '#9f7b5c', O, .85, 4, 1.8] }, brick2: { t: [0, '#8c684a', '#825f42', '#957153', O, .85, 4, 1.8] },
  mint: { t: [4, '#a9c2a5', '#9ab694', '#c6d6c0', [15, 5, .9], .14, 2.5, 5] }, stone: { t: [0, '#a39a8b', '#958b7b', '#b0a798', O, .8, 5, 2.4] }, clay: { t: [1, '#d3c0a5', '#ccb799', '#dccbb2', O, .9, 6, .6] }, cream: { t: [1, '#e9dcc6', '#e3d5bd', '#f0e6d4', O, .9, 6, .6] },
  verde: { t: [9, '#3d5a48', '#7d9a85', '#2d4437', O, .18, 3, 0] }, ink: { color: '#2b3136', r: .5 }, fwinep: { color: '#5c2320', r: .22, coat: 1 }, onion: { color: '#9a4f4b', r: .4 }, potato: { color: '#b3905c', r: .85 }, opal: { color: '#fbead0', r: .5, glow: .55 }, mesh: { color: '#7a5a40', r: .9, glass: .1, cloth: 1 }, terrav: { t: [4, '#b98a70', '#a9785e', '#cba68f', [15, 5, .9], .16, 2.5, 5] }, drape: { t: [5, '#ddd0bf', '#cdbfac', '#fff', [70, 0, 0], .95, 2, 1.4], leaf: 1 }, fbeige: { t: [5, '#d6c8b0', '#c6b698', '#fff', [44, 0, 0], .95, 2, 2] },
  honey: { t: [2, '#b08c61', '#9c784f', '#6f5033', O, .5, 4, 2], grain: 1 },
  cane: { t: [8, '#cdb48c', '#b99e74', '#75583a', [26, 0, 0], .7, 2, 3] },
  floorwood: { t: [3, '#b99872', '#a07f5a', '#6e5138', [2, 14, 0], .38, 8, 3.2, 1024] },
  floortile: { t: [4, '#d6cbb7', '#cfc3ad', '#ddd3c1', [4, 4, .06], .3, 8, 2.2, 1024] },
  plaintile: { t: [4, '#cbc7be', '#c4c0b6', '#d3cfc7', [4, 4, .02], .34, 8, 1.6, 1024] },
  bathfloor: { t: [4, '#d9d2c4', '#cbc2b1', '#e4ded2', [8, 8, .2], .42, 4, 2.4] },
  terrace: { t: [4, '#b98468', '#a87357', '#c79a80', [6, 6, .35], .62, 4, 3, 1024], macro: .08 },
  rooftile: { t: [4, '#c09a80', '#b38a70', '#caa991', [8, 16, 1.3], .85, 6, 3.4, 1024], macro: .1 },
  pave: { t: [4, '#b9b4aa', '#aeA89d', '#c2bdb3', [4, 4, .12], .8, 9, 3, 1024], macro: .08 },
  green: { t: [4, '#3f6a55', '#2f5644', '#6b8f79', [5, 15, .9], .14, 2.5, 5] },
  blue: { t: [4, '#385c78', '#28475f', '#6d8ca2', [10, 10, .9], .14, 3.3, 5] },
  rust: { t: [4, '#a96a4e', '#94563c', '#bd8469', [5, 15, .9], .18, 2.5, 5] },
  sand: { t: [4, '#c9b08a', '#b89b72', '#d8c4a2', [10, 10, .9], .2, 3.3, 5] },
  terra: { t: [0, '#b27d60', '#a26e52', '#c09077', O, .85, 4, 3] },
  lawn: { t: [6, '#6b7f46', '#8a9b5e', '#94955f', O, .95, 7, 5, 1024], macro: .14, leaf: 1 },
  gravel: { t: [7, '#b5a88f', '#d3c8b2', '#80735e', [30, 0, 0], .9, 5, 6, 1024] },
  soil: { t: [10, '#4a3526', '#38271b', '#5b4433', O, .95, 4, 4] },
  road: { t: [10, '#5a5957', '#4a4948', '#66645f', O, .95, 9, 3] },
  ground: { t: [10, '#cbc6bb', '#c4beb2', '#d2cdc3', O, .97, 24, 1.2], macro: .05, leaf: 1 },
  linen: { t: [5, '#ece5d8', '#ddd4c3', '#fff', [44, 0, 0], .95, 2, 1.6] }, fgreen: { t: [5, '#65785f', '#54684f', '#fff', [44, 0, 0], .95, 2, 2] },
  frust: { t: [5, '#aa7056', '#985e46', '#fff', [44, 0, 0], .95, 2, 2] }, fblue: { t: [5, '#667a88', '#56697a', '#fff', [44, 0, 0], .95, 2, 2] },
  fmust: { t: [5, '#c0a06a', '#ae8d57', '#fff', [44, 0, 0], .95, 2, 2] }, fsand: { t: [5, '#c2ae8d', '#b09a78', '#fff', [44, 0, 0], .95, 2, 2] },
  rug: { t: [11, '#a06a52', '#b98d6f', '#74452f', [60, 0, 0], .97, 6, 3] }, fwine: { t: [5, '#7a3630', '#692b27', '#fff', [44, 0, 0], .95, 2, 2] }, folive: { t: [5, '#7d7c55', '#6b6a47', '#fff', [44, 0, 0], .95, 2, 2.6] }, fmoss: { t: [5, '#a39c88', '#8d8672', '#fff', [30, 0, 0], .95, 2, 3.4] }, rug3: { t: [11, '#d8ccb6', '#8f8671', '#efe7d8', [60, 0, 0], .97, 6, 3] }, rug2: { t: [11, '#b9a585', '#cdbd9f', '#8b7656', [60, 0, 0], .97, 6, 3] },
  scr: { color: '#cbbda6', r: .82 },
  white: { color: '#f2efe9', r: .16, coat: 1 }, dark: { color: '#2a2622', r: .42, m: .35 }, steel: { color: '#b9bcbd', r: .26, m: .95 }, brass: { color: '#b08a4e', r: .3, m: .9 }, black: { color: '#141312', r: .5 }, mirror: { color: '#dfe6e8', r: .03, m: 1 },
  sheer: { color: '#f4efe6', r: .95, glass: .62, cloth: 1 }, lamp: { color: '#fff3dc', r: .9, glow: .9 }, screen: { color: '#0d0f12', r: .08, coat: 1 },
  leaf1: { color: '#5a7f42', r: .55, leaf: 1 }, leaf2: { color: '#7b9f56', r: .55, leaf: 1 }, leaf3: { color: '#48693c', r: .5, leaf: 1 }, leaf4: { color: '#93ab68', r: .6, leaf: 1 }, bloom: { color: '#dfa596', r: .7, leaf: 1 }, bark: { color: '#6b5139', r: .95, leaf: 1 },
  car1: { color: '#c9c7c1', r: .32, m: .55, coat: 1, leaf: 1 }, car2: { color: '#4a2f27', r: .3, m: .5, coat: 1, leaf: 1 }, carglass: { color: '#0c1013', r: .05, coat: 1, leaf: 1 }, tyre: { color: '#191817', r: .85, leaf: 1 }, lightw: { color: '#ffffff', r: .1, glow: .35, leaf: 1 }, lightr: { color: '#8d1512', r: .15, coat: 1, leaf: 1 },
  hin: { color: '#39a7dd', r: .5, glow: .55, leaf: 1, free: 1 }, hout: { color: '#ee7f3a', r: .5, glow: .5, leaf: 1, free: 1 }, hpipe: { color: '#f2bf2c', r: .5, glow: .6, leaf: 1, free: 1 }, hdrain: { color: '#2456c4', r: .5, glow: .6, leaf: 1, free: 1 }, hduct: { color: '#8fd3f2', r: .6, glow: .4, leaf: 1, free: 1 }, hlid: { color: '#cfeaf5', r: .8, glass: .3, cloth: 1, free: 1 },
  glass: { color: '#f3f8f8', r: .03, glass: .055 }, flute: { color: '#dfe9e2', r: .28, glass: .5 }, flutec: { color: '#f3f7f4', r: .2, glass: .13 }
};
export const world = new T.Group(), G = {}, CUT = {}, cutOn = { value: 0 }, pocheCol = { value: new T.Color('#5a5049') };
for (const k of ['gf', 'ff', 'roof', 'site']) { G[k] = new T.Group(); world.add(G[k]); CUT[k] = [new T.Plane(new T.Vector3(0, -1, 0), 1e4), new T.Plane(new T.Vector3(0, 0, -1), 1e4)]; }
const baked = {}, mats = {};
export const allMats = () => Object.values(mats);
export const lampsOn = v => { for (const id in mats) if (/(lamp|opal)$/.test(id)) mats[id].emissiveIntensity = v ? 2.6 : id.endsWith('opal') ? .3 : .55; };
// every lamp in the model: group, place, strength in lumen, 1 = shines down only
export const LAMPS = []; export const reg = (g, x, y, z, lm, down = 0) => LAMPS.push([g, x, y, z, lm, down]);
export function init(renderer) { R = renderer; aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy()); }
export async function bakeAll(progress) {
  const list = Object.keys(SPEC).filter(k => SPEC[k].t); let i = 0;
  for (const k of list) { baked[k] = bake(SPEC[k].t); progress(++i / list.length); if (i % 3 === 0) await new Promise(r => setTimeout(r)); }
  R.setRenderTarget(null);
}
// Daylight map: one small tile per floor, season and time. lsel = tile offset of time A, time B, blend, on/off
export const DAY = { lmap: { value: null }, lsel: { value: new T.Vector4(0, 0, 0, 0) }, lbase: { value: new T.Vector2(0, 18) }, lgain: { value: 1 }, lpow: { value: .27 }, lart: { value: new T.Vector3(90, 91, 0) } };
const LIGHT = `varying vec3 vA;uniform sampler2D lmap;uniform vec4 lsel;uniform vec2 lbase;uniform float lgain,lpow;uniform vec3 lart;
vec2 lt(float t,vec2 q){vec2 o=vec2(mod(t,15.),floor(t/15.+.001))*vec2(58.,164.);return texture2D(lmap,(o+clamp(q,vec2(.5),vec2(57.5,163.5)))/vec2(870.,1148.)).rg;}
vec2 lv(vec2 q){float b=vA.y>13.3?lbase.y:lbase.x;return mix(lt(b+lsel.x,q),lt(b+lsel.y,q),lsel.z);}
`;
const LBEGIN = `float inM=0.;vec3 inC=vec3(0.);float inL=1.;
#if !defined(FLAT_SHADED)
 if(lsel.w>.5&&vA.y>2.1&&vA.y<25.4){vec3 wn=inverseTransformDirection(normalize(vNormal),viewMatrix);vec2 q=(vA.xz+wn.xz*1.2-3.)*2.;vec2 c=lv(q);inM=smoothstep(.45,.75,c.y);
  if(inM>0.){vec2 g=vec2(lv(q+vec2(2.5,0.)).x-lv(q-vec2(2.5,0.)).x,lv(q+vec2(0.,2.5)).x-lv(q-vec2(0.,2.5)).x)*17.;float s=c.x*17.-1.,wm=0.;if(lart.z>.01){float ar=lt(vA.y>13.3?lart.y:lart.x,q).r*17.-1.,ta=exp2(ar)*lart.z,td=exp2(s);s=log2(ta+td);wm=ta/(ta+td);}
   float f=1.+clamp(dot(wn.xz,g)*.3,-.4,.55)+wn.y*.13;inL=exp2((s-13.55)*lpow)*lgain;inC=mix(vec3(1.,.955,.89),vec3(1.,.985,.955),clamp((s-7.)/6.,0.,1.))*mix(vec3(1.),vec3(1.05,.93,.79),wm)*inL*f;}}
#endif
`;
const BEGIN = T.ShaderChunk.lights_fragment_begin.replace('directionalLight = directionalLights[ i ];', 'directionalLight = directionalLights[ i ];\n if(UNROLLED_LOOP_INDEX==1) directionalLight.color*=1.-inM;');
const LEND = `\n#if defined(RE_IndirectDiffuse)\n irradiance*=1.-inM;iblIrradiance=mix(iblIrradiance,inC*PI,inM);\n#endif\n#if defined(RE_IndirectSpecular)\n radiance=mix(radiance,radiance*min(inL*1.3,1.),inM);\n#endif\n`;
const DECODE = '#ifdef USE_MAP\n vec4 sd=texture2D(map,vMapUv); diffuseColor.rgb*=sd.rgb*sd.rgb*(sd.rgb*.305+.682)+.012*sd.rgb;\n#endif\n';
function mat(g, name) {
  const id = g + name; if (mats[id]) return mats[id];
  const s = SPEC[name], P = { roughness: s.r === undefined ? 1 : s.r, metalness: s.m || 0, clippingPlanes: s.free ? null : CUT[g], clipShadows: true };
  if (s.t) Object.assign(P, baked[name], { roughness: 1 }); else P.color = new T.Color(s.color);
  if (s.coat) Object.assign(P, { clearcoat: 1, clearcoatRoughness: .06 });
  if (s.glow) Object.assign(P, { emissive: new T.Color(s.color), emissiveIntensity: s.glow });
  const m = s.coat || s.glass ? new T.MeshPhysicalMaterial(P) : new T.MeshStandardMaterial(P);
  if (s.glass) { m.transparent = true; m.opacity = s.glass; m.depthWrite = false; m.side = T.DoubleSide; if (!s.cloth) { m.specularIntensity = 1; m.ior = 1.6; } }
  else { m.side = T.DoubleSide; m.shadowSide = T.DoubleSide; }
  m.onBeforeCompile = sh => {
    sh.uniforms.cutOn = cutOn; sh.uniforms.pocheCol = pocheCol; Object.assign(sh.uniforms, DAY); sh.uniforms.grpOff = { value: G[g].position };
    // shadows and daylight always come from the complete house, even when a floor is moved aside or cut open for viewing
    sh.vertexShader = 'varying vec3 vA;uniform vec3 grpOff;\n' + sh.vertexShader.replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n vA=(modelMatrix*vec4(transformed,1.)).xyz-grpOff;\n#ifdef USE_SHADOWMAP\n worldPosition.xyz-=grpOff;\n#endif');
    let f = LIGHT + 'uniform float cutOn;uniform vec3 pocheCol;\n' + sh.fragmentShader.replace('#include <lights_fragment_begin>', LBEGIN + BEGIN).replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>' + LEND).replace('#include <map_fragment>', DECODE);
    if (s.macro) { // large, slow colour drift so that surfaces don't look tiled
      sh.vertexShader = 'varying vec3 wp;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n wp=(modelMatrix*vec4(position,1.)).xyz;');
      f = 'varying vec3 wp;\nfloat mh(vec3 p){return fract(sin(dot(p,vec3(12.9,78.2,37.7)))*43758.5);}\nfloat mn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(mh(i),mh(i+vec3(1,0,0)),f.x),mix(mh(i+vec3(0,1,0)),mh(i+vec3(1,1,0)),f.x),f.y),mix(mix(mh(i+vec3(0,0,1)),mh(i+vec3(1,0,1)),f.x),mix(mh(i+vec3(0,1,1)),mh(i+vec3(1,1,1)),f.x),f.y),f.z);}\n' + f.replace('#include <color_fragment>', `#include <color_fragment>\n diffuseColor.rgb*=1.+${s.macro.toFixed(2)}*(mn(wp*.22)+.6*mn(wp*.9)+.3*mn(wp*3.1)-.95);`);
    }
    // The inside of a solid shows only where it is cut: paint it flat, like a section drawing.
    if (!s.leaf && !s.glass) f = f.replace('#include <dithering_fragment>', '#include <dithering_fragment>\n bool cf=cutOn>.5&&!gl_FrontFacing; if(cf) gl_FragColor=vec4(pocheCol,1.);\n gl_FragDepth=cf?gl_FragCoord.z-.012/(vViewPosition.z*vViewPosition.z):gl_FragCoord.z;');
    sh.fragmentShader = f;
  };
  m.customProgramCacheKey = () => ['day', !!s.t, s.macro || 0, !s.leaf && !s.glass, !!s.coat].join();
  return mats[id] = m;
}

// ---------- Collecting geometry ----------
const batch = {};
const INSIDE = {
  gf: [[4.2, 9.1, 15.6, 52.3], [9.4, 52, 15.6, 70.4], [4.2, 52.9, 8.85, 64.8], [16.6, 4.2, 30.8, 20.1], [18.4, 20.2, 28.8, 33.2], [15.5, 20.2, 18, 33.2], [16.1, 33.8, 30.8, 68.8]],
  ff: [[4.1, 4.2, 15.3, 37.15], [15.8, 8.95, 30.8, 42.85], [9.85, 24.45, 15.6, 53.8], [15.5, 44.4, 17.85, 58.6], [14.1, 50.7, 17.9, 58.6], [18.4, 50.1, 30.8, 71.3], [9.4, 54.4, 20, 83.8], [19.8, 71.9, 22.15, 83.8]],
  roof: [[4.2, 18, 15.6, 37.3], [4.2, 38, 9, 43.4]], site: []
};
const indoors = (g, x, z) => INSIDE[g].some(r => x > r[0] && x < r[2] && z > r[1] && z < r[3]);
const bucket = (g, m) => batch[g + '/' + m] || (batch[g + '/' + m] = { p: [], n: [], u: [] });
// raw triangle, used by plants and cloth
export function tri(g, m, a, b, c, na, nb, nc) { const q = bucket(g, m); q.p.push(...a, ...b, ...c); q.n.push(...na, ...nb, ...nc); q.u.push(a[0], a[2], b[0], b[2], c[0], c[2]); }
const nm = new T.Matrix3(), va = new T.Vector3(), vn = new T.Vector3();
export function add(g, m, geo, mx) {
  if (geo.index) geo = geo.toNonIndexed();
  const grp = g.split(':')[0], P = geo.attributes.position, N = geo.attributes.normal, U = geo.userData.uv ? geo.attributes.uv : null, n = P.count, p = new Float32Array(n * 3), w = new Float32Array(n * 3);
  if (mx) nm.getNormalMatrix(mx);
  if (m === 'lamp') { geo.computeBoundingBox(); const b = geo.boundingBox.clone(); if (mx) b.applyMatrix4(mx); const c = b.getCenter(new T.Vector3()), d = b.getSize(new T.Vector3()), dn = d.y < .09; reg(g, c.x, dn ? b.min.y - .03 : c.y, c.z, dn ? 1300 : 380, dn ? 1 : 0); }
  for (let i = 0; i < n; i++) { va.fromBufferAttribute(P, i); vn.fromBufferAttribute(N, i); if (mx) { va.applyMatrix4(mx); vn.applyMatrix3(nm).normalize(); } p.set([va.x, va.y, va.z], i * 3); w.set([vn.x, vn.y, vn.z], i * 3); }
  for (let i = 0; i < n; i += 3) {
    let name = m; const o = i * 3;
    if (m === 'wall') { if (Math.abs(w[o + 1]) > .5) name = 'int'; else { const x = (p[o] + p[o + 3] + p[o + 6]) / 3 + w[o] * .3, z = (p[o + 2] + p[o + 5] + p[o + 8]) / 3 + w[o + 2] * .3; name = indoors(grp, x, z) ? 'int' : 'ext'; } }
    const q = bucket(g, name);
    for (let k = 0; k < 3; k++) {
      const j = o + k * 3, x = p[j], y = p[j + 1], z = p[j + 2], ax = Math.abs(w[j]), ay = Math.abs(w[j + 1]), az = Math.abs(w[j + 2]);
      q.p.push(x, y, z); q.n.push(w[j], w[j + 1], w[j + 2]);
      if (U) q.u.push(U.getX(i + k), U.getY(i + k)); else if (ay >= ax && ay >= az) q.u.push(x, z); else if (ax > az) q.u.push(z, y); else q.u.push(x, y);
    }
  }
}
const geoOf = q => { const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(q.p, 3)); geo.setAttribute('normal', new T.Float32BufferAttribute(q.n, 3)); geo.setAttribute('uv', new T.Float32BufferAttribute(q.u, 2)); return geo; };
export function flush() {
  for (const key in batch) {
    const [g, name] = key.split('/'), [grp, sub] = g.split(':'), mesh = new T.Mesh(geoOf(batch[key]), mat(grp, name)), glass = !!SPEC[name].glass;
    mesh.castShadow = !glass && !SPEC[name].free; mesh.receiveShadow = true; if (glass) mesh.renderOrder = 2;
    let parent = G[grp]; if (sub) { parent = G[g] || (G[g] = new T.Group()); if (!parent.parent) G[grp].add(parent); }
    parent.add(mesh); delete batch[key];
  }
}
export function capture(m, fn) { // build into a separate geometry instead of the house
  const keep = {}; for (const k in batch) { keep[k] = batch[k]; delete batch[k]; } fn('cap'); const q = batch['cap/' + m]; for (const k in batch) delete batch[k]; Object.assign(batch, keep); return geoOf(q);
}
export const matFor = mat;
export const at = (x, y, z, ry = 0, rx = 0, rz = 0) => new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), new T.Vector3(1, 1, 1));
export const mul = (...m) => m.reduce((a, b) => new T.Matrix4().multiplyMatrices(a, b));

// Box with a fine rounded edge that catches the light
const SHARP = { wall: 1, ext: 1, int: 1, floorwood: 1, floortile: 1, plaintile: 1, bathfloor: 1, terrace: 1, rooftile: 1, pave: 1, lawn: 1, gravel: 1, soil: 1, road: 1, green: 1, blue: 1, mint: 1, terrav: 1, brick: 1, brick2: 1, clay: 1, cream: 1, rust: 1, sand: 1, glass: 1, flute: 1, flutec: 1, accent: 1 };
export function bevel(w, h, d, b, grain) {
  const H = [w / 2, h / 2, d / 2], p = [], n = [], u = [], L = w >= h && w >= d ? 0 : h >= d ? 1 : 2, ou = rnd() * 9, ov = rnd() * 9;
  const pt = (a, s) => { const v = [0, 0, 0], no = [0, 0, 0]; for (let i = 0; i < 3; i++) v[i] = s[i] * (i === a ? H[i] : H[i] - b); no[a] = s[a]; return [v, no, a]; };
  const uv = (v, a) => { const o = [0, 1, 2].filter(i => i !== a), U = o.includes(L) ? L : o[0], V = o.find(i => i !== U); return [v[U] + ou, v[V] + ov]; };
  const T3 = (A, B, C) => { const e = [0, 1, 2].map(i => B[0][i] - A[0][i]), f = [0, 1, 2].map(i => C[0][i] - A[0][i]), cr = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]], s = [0, 1, 2].reduce((t, i) => t + cr[i] * (A[1][i] + B[1][i] + C[1][i]), 0); for (const q of s >= 0 ? [A, B, C] : [A, C, B]) { p.push(...q[0]); n.push(...q[1]); u.push(...uv(q[0], q[2])); } };
  const Q = (A, B, C, D) => { T3(A, B, C); T3(A, C, D); }, S = [-1, 1];
  for (let a = 0; a < 3; a++) for (const s of S) { const [i, j] = [0, 1, 2].filter(k => k !== a), f = (x, y) => { const v = []; v[a] = s; v[i] = x; v[j] = y; return pt(a, v); }; Q(f(-1, -1), f(1, -1), f(1, 1), f(-1, 1)); }
  if (b > 0) {
    for (let c = 0; c < 3; c++) { const [i, j] = [0, 1, 2].filter(k => k !== c); for (const x of S) for (const y of S) { const f = (a, z) => { const v = []; v[c] = z; v[i] = x; v[j] = y; return pt(a, v); }; Q(f(i, -1), f(i, 1), f(j, 1), f(j, -1)); } }
    for (const x of S) for (const y of S) for (const z of S) T3(pt(0, [x, y, z]), pt(1, [x, y, z]), pt(2, [x, y, z]));
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); g.userData.uv = !!grain; return g;
}
export function bx(g, m, w, h, d, mx, b) { const k = Math.min(w, h, d); add(g, m, bevel(w, h, d, SHARP[m] ? 0 : b === undefined ? Math.min(.035, k * .22) : Math.min(b, k * .45), SPEC[m] && SPEC[m].grain), mx); }
export function box(g, m, x0, y0, z0, x1, y1, z1, ry) { bx(g, m, Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0), at((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, ry || 0)); }
export function cyl(g, m, x, y0, z, r, h, r2, n) { add(g, m, new T.CylinderGeometry(r2 === undefined ? r : r2, r, h, n || 32), at(x, y0 + h / 2, z)); }
export function lathe(g, m, pts, mx, n = 32) { let ar = 0; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; ar += a[0] * b[1] - b[0] * a[1]; } if (ar < 0) pts = [...pts].reverse(); const geo = new T.LatheGeometry(pts.map(p => new T.Vector2(...p)), n); add(g, m, geo, mx); }
export function tube(g, m, pts, r, n = 24) { add(g, m, new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p))), n, r, 8)); }
// Padded shape for cushions, mattresses and sofas
export function pad(g, m, x0, y0, z0, x1, y1, z1, mx, e = .28, e2 = .22) {
  const A = [(x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2], C = [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], nu = 28, nv = 14, p = [], n = [], ix = [], sg = (v, k) => Math.sign(v) * Math.pow(Math.abs(v), k);
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const f = -Math.PI / 2 + Math.PI * j / nv, t = i / nu * Math.PI * 2, cf = Math.cos(f), sf = Math.sin(f), ct = Math.cos(t), st = Math.sin(t); p.push(A[0] * sg(cf, e) * sg(ct, e2), A[1] * sg(sf, e), A[2] * sg(cf, e) * sg(st, e2)); const v = new T.Vector3(sg(cf, 2 - e) * sg(ct, 2 - e2) / A[0], sg(sf, 2 - e) / A[1], sg(cf, 2 - e) * sg(st, 2 - e2) / A[2]).normalize(); n.push(v.x, v.y, v.z); if (i < nu && j < nv) { const a = j * (nu + 1) + i, b = a + nu + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); } }
  const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(p, 3)); geo.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); geo.setIndex(ix); add(g, m, geo, mx ? mul(mx, at(...C)) : at(...C));
}

// ---------- Walls and openings ----------
export function slab(g, m, shape, axis, fixed, thick, seg) { const geo = new T.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: false, curveSegments: seg || 16 }); add(g, m, geo, axis === 'x' ? at(0, 0, fixed) : new T.Matrix4().makeRotationY(-Math.PI / 2).premultiply(at(fixed + thick, 0, 0))); }
export const rectShape = (a0, b0, a1, b1) => { const s = new T.Shape(); s.moveTo(a0, b0); s.lineTo(a1, b0); s.lineTo(a1, b1); s.lineTo(a0, b1); s.closePath(); return s; };
export const hole = (s, a0, b0, a1, b1) => { const p = new T.Path(); p.moveTo(a0, b0); p.lineTo(a0, b1); p.lineTo(a1, b1); p.lineTo(a1, b0); p.closePath(); s.holes.push(p); };
export const archHole = (s, a0, b0, a1, b1) => { const p = new T.Path(), r = (a1 - a0) / 2; p.moveTo(a0, b0); p.lineTo(a0, b1 - r); p.absarc((a0 + a1) / 2, b1 - r, r, Math.PI, 0, true); p.lineTo(a1, b0); p.closePath(); s.holes.push(p); };
// walls are split just above the floor so that a cut looks into a clean solid
export function wall(g, y0, y1, list) { const f = y0 < 3 ? 2.504 : y0 < 14 ? 14.004 : 0; for (const [x0, z0, x1, z1] of list) { if (f) box(g, 'wall', x0, y0, z0, x1, f, z1); box(g, 'wall', x0, f || y0, z0, x1, y1, z1); } }
export function win(g, x0, z0, x1, z1, F, sill, head, top, o = {}) {
  const alongX = (x1 - x0) > (z1 - z0), L = alongX ? x1 - x0 : z1 - z0, c = (alongX ? (z0 + z1) / 2 : (x0 + x1) / 2) + (o.out || 0), s0 = alongX ? x0 : z0;
  const P = (m, a0, b0, a1, b1, d, e) => alongX ? box(g, m, a0, b0, c - d, a1, b1, c + (e || d)) : box(g, m, c - d, b0, a0, c + (e || d), b1, a1);
  if (sill > .05 && !o.bare) box(g, 'wall', x0, o.base === undefined ? F : o.base, z0, x1, F + sill, z1);
  if (top > F + head && !o.bare) box(g, 'wall', x0, F + head, z0, x1, top, z1);
  const a = F + sill, b = F + head, f = .13; if (sill > .5 && !o.bare) P('cope', s0 - .08, a - .1, s0 + L + .08, a + .02, .48);
  const n = o.n || Math.max(1, Math.round(L / 3)), W = (L) / n;
  P('dark', s0, a, s0 + L, a + .1, .17); P('dark', s0, b - .1, s0 + L, b, .17); P('dark', s0, a, s0 + .1, b, .17); P('dark', s0 + L - .1, a, s0 + L, b, .17);
  for (let i = 0; i < n; i++) { // each sash slightly set off from the next one, like a real slider
    const u0 = s0 + W * i + (i ? -.04 : .06), u1 = s0 + W * (i + 1) - (i < n - 1 ? -.04 : .06), off = o.fixed ? 0 : (i % 2 ? .07 : -.07), Q = (m, p0, q0, p1, q1, d) => alongX ? box(g, m, p0, q0, c + off - d, p1, q1, c + off + d) : box(g, m, c + off - d, q0, p0, c + off + d, q1, p1);
    Q('dark', u0, a + .08, u0 + f, b - .08, .055); Q('dark', u1 - f, a + .08, u1, b - .08, .055); Q('dark', u0, a + .08, u1, a + .08 + f, .055); Q('dark', u0, b - .08 - f, u1, b - .08, .055); Q(o.glass || 'glass', u0 + f, a + .2, u1 - f, b - .2, .02);
  }
}
export function door(g, x0, z0, x1, z1, F, head, top, hinge, side, deg, o = {}) {
  const alongX = (x1 - x0) > (z1 - z0), s0 = alongX ? x0 : z0, s1 = alongX ? x1 : z1, c = alongX ? (z0 + z1) / 2 : (x0 + x1) / 2, y1 = F + head, j = .12, half = Math.abs(alongX ? z1 - z0 : x1 - x0) / 2 + .035;
  if (top > y1 && !o.noframe) box(g, 'wall', x0, y1, z0, x1, top, z1);
  const m = o.mat || 'oak', P = (a0, b0, a1, b1) => alongX ? box(g, m, a0, b0, c - half, a1, b1, c + half) : box(g, m, c - half, b0, a0, c + half, b1, a1);
  if (!o.noframe) { P(s0, F, s0 + j, y1); P(s1 - j, F, s1, y1); P(s0, y1 - j, s1, y1); }
  const leaf = (h, dir, len) => {
    const A = deg * Math.PI / 180, al = Math.cos(A) * dir, sd = Math.sin(A) * side, dx = alongX ? al : sd, dz = alongX ? sd : al, ry = Math.atan2(-dz, dx), face = c + side * (half - .1), hx = alongX ? h : face, hz = alongX ? face : h, H = head - j - .05;
    const bit = (mm, u0, v0, u1, v1, t) => bx(g, mm, u1 - u0, v1 - v0, t, at(hx + dx * (u0 + u1) / 2, F + .04 + (v0 + v1) / 2, hz + dz * (u0 + u1) / 2, ry));
    if (o.cane || o.jali) { const M = at(hx, F + .04, hz, ry), q = o.jali ? .08 : .4, r = o.jali ? .02 : Math.min(.42, (len - 2 * q) / 2 - .02), y0 = o.jali ? .12 : .6, y9 = H - (o.jali ? .1 : .45), s = rectShape(0, 0, len, H), rr = (a, b, c, d, e) => { const k = new T.Path(); k.moveTo(a + e, b); k.absarc(a + e, b + e, e, -Math.PI / 2, Math.PI, true); k.absarc(a + e, d - e, e, Math.PI, Math.PI / 2, true); k.absarc(c - e, d - e, e, Math.PI / 2, 0, true); k.absarc(c - e, b + e, e, 0, -Math.PI / 2, true); k.closePath(); return k; };
      s.holes.push(rr(q, y0, len - q, y9, r)); const fd = o.jali ? .07 : .14; add(g, m, new T.ExtrudeGeometry(s, { depth: fd, bevelEnabled: false, curveSegments: 14 }), mul(M, at(0, 0, -fd / 2)));
      if (o.cane) { const k = new T.Shape(); const pp = rr(q - .09, y0 - .09, len - q + .09, y9 + .09, r + .09); k.curves = pp.curves; k.currentPoint = pp.currentPoint; k.holes.push(rr(q, y0, len - q, y9, r)); add(g, m, new T.ExtrudeGeometry(k, { depth: .22, bevelEnabled: false, curveSegments: 14 }), mul(M, at(0, 0, -.11))); bit(o.panel || 'cane', q - .06, y0 - .06, len - q + .06, y9 + .06, .05); for (const z of [-1, 1]) { add(g, 'verde', new T.SphereGeometry(1, 18, 12), mul(M, at(len - .2, 3.3, z * .11), new T.Matrix4().makeScale(.12, .46, .07))); add(g, 'brass', new T.SphereGeometry(.07, 14, 10), mul(M, at(len - .2, 3.3, z * .2))); } }
      else { // very thin jali: slim frame, fine wires, nothing heavy in the way
        bit('mesh', q, y0, len - q, y9, .008); const n = Math.round((len - 2 * q) / .15), c = Math.round((y9 - y0) / .15), t = .0055; for (let i = 1; i < n; i++) bit(m, q + (len - 2 * q) * i / n - t, y0, q + (len - 2 * q) * i / n + t, y9, .016); for (let i = 1; i < c; i++) bit(m, q, y0 + (y9 - y0) * i / c - t, len - q, y0 + (y9 - y0) * i / c + t, .014); bit('brass', len - .06, 3.05, len - .025, 3.4, .13); } return; }
    if (o.slat) { bit(m, 0, 0, len, H, .12); for (let u = .1; u < len - .1; u += .17) bit(m, u, .1, u + .085, H - .1, .2); }
    else if (o.glazed) { bit('dark', 0, 0, .18, H, .13); bit('dark', len - .18, 0, len, H, .13); bit('dark', .18, 0, len - .18, .7, .13); bit('dark', .18, H - .18, len - .18, H, .13); bit('dark', .18, 3, len - .18, 3.1, .13); bit('flute', .18, .7, len - .18, H - .18, .04); }
    else { bit(m, 0, 0, len, H, .13); if (!o.flat) for (const [a, b] of [[.45, 2.9], [3.25, H - .45]]) { bit(m, .4, a, len - .4, b, .17); bit(m, .55, a + .15, len - .55, b - .15, .13); } }
    bit('brass', len - .34, 3.02, len - .28, 3.6, .3);
  };
  if (o.double) { const L = (s1 - s0) / 2 - j; leaf(s0 + j, 1, L); leaf(s1 - j, -1, L); } else { const L = s1 - s0 - 2 * j; hinge === 'a' ? leaf(s0 + j, 1, L) : leaf(s1 - j, -1, L); }
}
