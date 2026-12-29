// Picture pipeline. While the camera moves: one quick frame with ambient occlusion.
// When it stops: many frames are averaged, each with a slightly different sun and sky direction,
// which gives soft shadows, light falling off into corners, and clean edges.
import { T, blit } from './kit.js';
const VS = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';
const SKY = `varying vec3 d;uniform vec3 sun;uniform float env;
float h(vec2 p){p=fract(p*vec2(.1031,.103));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.y);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
float fb(vec2 p){float s=0.,a=.5;for(int i=0;i<6;i++){s+=a*n(p);p=p*2.03+7.1;a*=.5;}return s;}
void main(){vec3 v=normalize(d);float y=max(v.y,0.),mu=max(dot(v,sun),0.);
 vec3 c=mix(vec3(.60,.77,.94),vec3(.14,.34,.74),pow(y,.45));c+=vec3(1.,.72,.42)*(.16*pow(mu,6.)+.35*pow(mu,48.));
 if(v.y>.0){vec2 q=v.xz/(v.y+.16)*1.25;float k=fb(q+fb(q*1.7)*.35),s=fb(q*1.02+sun.xz*.12);float m=smoothstep(.5,.78,k)*smoothstep(0.,.16,v.y);c=mix(c,mix(vec3(.74,.77,.82),vec3(1.25,1.2,1.13),smoothstep(.25,.0,s-k+.12)),m*.78);}
 if(env>.5){c+=vec3(1.,.9,.74)*26.*smoothstep(.9992,.9998,mu);if(v.y<0.)c=mix(vec3(.60,.77,.94),vec3(.62,.60,.56),smoothstep(0.,.12,-v.y));}
 else if(v.y<0.)c=vec3(.60,.77,.94);
 gl_FragColor=vec4(c,1.);}`;
const AO = `precision highp float;varying vec2 u;uniform sampler2D dep;uniform mat4 ip,pr;uniform vec2 px;uniform float seed,rad;
vec3 P(vec2 q){float z=texture2D(dep,q).r;vec4 v=ip*vec4(vec3(q,z)*2.-1.,1.);return v.xyz/v.w;}
void main(){float z0=texture2D(dep,u).r;if(z0>=.99999){gl_FragColor=vec4(1.);return;}
 vec3 p=P(u),a=P(u+vec2(px.x,0.))-p,b=p-P(u-vec2(px.x,0.)),c=P(u+vec2(0.,px.y))-p,e=p-P(u-vec2(0.,px.y));vec3 n=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(e.z)?c:e));
 float r0=fract(52.9829189*fract(dot(gl_FragCoord.xy+seed*5.588238,vec2(.06711056,.00583715)))),R=rad*pr[1][1]/-p.z*.5;R=min(R,.22);float s=0.,w=0.;
 for(int i=0;i<14;i++){float t=(float(i)+fract(r0*7.13+seed*.618))/14.,g=float(i)*2.39996+r0*6.2832;vec2 q=u+vec2(cos(g)*px.x/px.y,sin(g))*R*t*t+vec2(cos(g),sin(g))*px*1.5;vec3 v=P(q)-p;float d2=dot(v,v),k=smoothstep(rad*rad*1.6,0.,d2);s+=max(0.,dot(v,n)-.012-.0009*-p.z)/(sqrt(d2)+.02)*k;w+=1.;}
 float o=clamp(1.-1.55*s/w,0.,1.);gl_FragColor=vec4(vec3(o),1.);}`;
const MIX = `precision highp float;varying vec2 u;uniform sampler2D col,ao,dep;uniform vec2 px;uniform float blur,str;uniform float alpha;
void main(){vec3 c=texture2D(col,u).rgb;float o=0.,w=0.,z=texture2D(dep,u).r;if(blur>.5){for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){vec2 q=u+vec2(x,y)*px;float k=exp(-abs(texture2D(dep,q).r-z)*9000.);o+=texture2D(ao,q).r*k;w+=k;}o/=max(w,.001);}else o=texture2D(ao,u).r;
 o=mix(1.,o,str);c*=mix(vec3(o),pow(vec3(o),vec3(.82,.95,1.05)),.6);gl_FragColor=vec4(min(c,vec3(24.)),alpha);}`;
const OUT = `precision highp float;varying vec2 u;uniform sampler2D a,b;uniform float k,ex;uniform vec2 res;
vec3 tm(vec3 x){x*=ex;x=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*x;vec3 p=x*(x+.0245786)-.000090537,q=x*(.983729*x+.432951)+.238081;x=p/q;return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*x,0.,1.);}
void main(){vec3 c=mix(texture2D(a,u).rgb,texture2D(b,u).rgb,k);vec2 v=(u-.5);c*=1.-.32*dot(v,v);c=tm(c);c=mix(vec3(dot(c,vec3(.2126,.7152,.0722))),c,1.06);
 c=mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));float n=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453);gl_FragColor=vec4(c+(n-.5)/255.,1.);}`;
const fs = (f, u, o = {}) => new T.ShaderMaterial({ vertexShader: VS, fragmentShader: f, uniforms: Object.fromEntries(Object.entries(u).map(([k, v]) => [k, { value: v }])), depthTest: false, depthWrite: false, ...o });
const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };

export class Pipe {
  constructor(renderer, scene, cam) {
    this.r = renderer; this.scene = scene; this.cam = cam; this.sunDir = new T.Vector3(-.42, .8, .55).normalize(); this.n = 0; this.N = 48; this.scale = 1; this.exposure = 1; this.dome = .5; this.lens = { c: new T.Vector3(), r: 60 };
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = true; this.sunK = 1; renderer.localClippingEnabled = true; renderer.toneMapping = T.NoToneMapping; renderer.outputColorSpace = T.LinearSRGBColorSpace;
    const light = (c, i, s, rad) => { const l = new T.DirectionalLight(c, i); l.castShadow = true; l.shadow.mapSize.set(s, s); l.shadow.bias = -.0004; l.shadow.normalBias = .05; l.shadow.radius = rad; l.shadow.autoUpdate = false; scene.add(l, l.target); return l; };
    this.sun = light(0xffe9cc, 4.1, 4096, 2.2); this.skyL = light(0xdfeaff, 0, 2048, 3);
    this.lamp = new T.PointLight(0xffe6c8, 0, 40, 1.6); this.hemi = new T.HemisphereLight(0xfff8ef, 0xd2c5b2, 0); scene.add(this.lamp, this.hemi); const sk = env => new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, uniforms: { sun: { value: this.sunDir }, env: { value: env } }, vertexShader: 'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.);gl_Position=p.xyww;}', fragmentShader: SKY });
    this.sky = new T.Mesh(new T.SphereGeometry(100, 48, 32), sk(0)); this.sky.frustumCulled = false; this.sky.renderOrder = -10; scene.add(this.sky);
    const es = this.es = new T.Scene(), em = new T.Mesh(new T.SphereGeometry(100, 64, 48), new T.ShaderMaterial({ side: T.BackSide, uniforms: { sun: { value: this.sunDir }, env: { value: 1 } }, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: SKY })); es.add(em);
    const pm = this.pm = new T.PMREMGenerator(renderer); this.skyRT = pm.fromScene(es, .01, 1, 300); this.skyEnv = scene.environment = this.skyRT.texture;
    // reflections used inside rooms: pale walls, a warm ceiling light and two windows instead of open sky
    { const rs = new T.Scene(), M = (c, k = 1) => new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k), side: T.BackSide }), q = (x, y, z, a, b, c, m) => { const o = new T.Mesh(new T.BoxGeometry(a, b, c), m); m.side = T.DoubleSide; o.position.set(x, y, z); rs.add(o); }; rs.add(new T.Mesh(new T.BoxGeometry(16, 9, 16), [M('#d8d1c6', .62), M('#d8d1c6', .55), M('#efeae2', .72), M('#a98f70', .34), M('#d8d1c6', .6), M('#d8d1c6', .5)])); q(0, 4.3, 0, 2.4, .1, 2.4, M('#fff6e8', 4)); q(-7.9, .4, 1, .1, 4, 5, M('#eef4f8', 3)); q(2, .4, 7.9, 5, 4, .1, M('#eef4f8', 2.4)); this.roomEnv = pm.fromScene(rs, .02, .1, 60).texture; } scene.fog = new T.Fog(new T.Color(.60, .77, .94), 230, 440);
    this.ao = fs(AO, { dep: null, ip: new T.Matrix4(), pr: new T.Matrix4(), px: new T.Vector2(), seed: 0, rad: 2.2 }); this.mix = fs(MIX, { col: null, ao: null, dep: null, px: new T.Vector2(), blur: 1, str: .85, alpha: 1 }, { transparent: true, blending: T.CustomBlending, blendSrc: T.SrcAlphaFactor, blendDst: T.OneMinusSrcAlphaFactor, blendEquation: T.AddEquation }); this.out = fs(OUT, { a: null, b: null, k: 0, ex: 1, res: new T.Vector2() });
  }
  // A hidden copy of the complete house (same geometry, nothing cut or moved) that only casts shadows
  caster(world, G, visible) {
    this.sh = new T.Scene(); this.shCam = new T.OrthographicCamera(-1, 1, 1, -1, 1, 2); this.shCam.position.set(0, -1e5, 0); this.tiny = new T.WebGLRenderTarget(1, 1); this.world = world; this.G = G; this.casts = visible; this.copies = [];
    const m = new T.MeshBasicMaterial({ side: T.DoubleSide, shadowSide: T.DoubleSide }), key = o => { let k = null, top = null; while (o) { for (const g in G) if (G[g] === o) { k = k || g; top = g; } o = o.parent; } return [k, top]; };
    world.traverse(o => { if (!o.isMesh || !o.castShadow) return; const c = new T.Mesh(o.geometry, m); c.castShadow = true; c.matrixAutoUpdate = false; const [k, top] = key(o); this.sh.add(c); this.copies.push([c, o, k, G[top]]); });
    const twin = l => { const t = new T.DirectionalLight(0xffffff, 1); t.castShadow = true; t.shadow.mapSize.copy(l.shadow.mapSize); t.shadow.bias = l.shadow.bias; t.shadow.radius = l.shadow.radius; t.shadow.autoUpdate = false; this.sh.add(t, t.target); l.twin = t; }; twin(this.sun); twin(this.skyL);
  }
  refresh() { this.world.updateMatrixWorld(true); const off = new T.Matrix4(); for (const [c, o, k, g] of this.copies) { c.visible = this.casts(k); if (c.visible) { c.matrix.copy(off.makeTranslation(-g.position.x, -g.position.y, -g.position.z)).multiply(o.matrixWorld); c.matrixWorldNeedsUpdate = true; } } }
  castShadows(...lights) { for (const l of lights) { const t = l.twin; this.place(t, l.dirNow); t.shadow.needsUpdate = true; } this.r.setRenderTarget(this.tiny); this.r.render(this.sh, this.shCam); for (const l of lights) { l.shadow.map = l.twin.shadow.map; l.shadow.matrix.copy(l.twin.shadow.matrix); } }
  resky() { const old = this.skyRT, on = this.scene.environment === this.skyEnv; this.skyRT = this.pm.fromScene(this.es, .01, 1, 300); this.skyEnv = this.skyRT.texture; if (on) this.scene.environment = this.skyEnv; old.dispose(); }
  size(w, h, dpr) { this.w = w; this.h = h; this.dpr = dpr; this.alloc(); }
  alloc() {
    for (const k of ['A', 'B', 'aoA', 'aoB', 'base', 'acc']) if (this[k]) { if (this[k].depthTexture) this[k].depthTexture.dispose(); this[k].dispose(); }
    const mk = (s, depth, samples) => { const W = Math.max(2, Math.round(this.w * this.dpr * s)), H = Math.max(2, Math.round(this.h * this.dpr * s)), t = new T.WebGLRenderTarget(W, H, { type: T.HalfFloatType, depthBuffer: !!depth, samples: samples || 0 }); if (depth) { t.depthTexture = new T.DepthTexture(W, H, T.UnsignedIntType); } return t; };
    this.A = mk(this.scale, 1, 4); this.aoA = mk(this.scale); this.base = mk(this.scale); this.B = mk(1, 1, 0); this.aoB = mk(1); this.acc = mk(1);
    const c = this.acc.texture; c.minFilter = c.magFilter = T.LinearFilter;
  }
  place(l, dir) { l.dirNow = dir; const { c, r } = this.lens, k = l.shadow.camera; l.target.position.copy(c); l.position.copy(c).addScaledVector(dir, 220); k.left = k.bottom = -r; k.right = k.top = r; k.near = 60; k.far = 380; k.updateProjectionMatrix(); l.target.updateMatrixWorld(); l.updateMatrixWorld(); }
  place0(l) { this.place(l, new T.Vector3(0, 1, .01).normalize()); return l; }
  pass(rt, aoRT, target, alpha, blur, seed) {
    const r = this.r, cam = this.cam; r.setRenderTarget(rt); r.clear(); r.render(this.scene, cam); const A = this.ao.uniforms, px = [1 / rt.width, 1 / rt.height]; A.dep.value = rt.depthTexture; A.ip.value.copy(cam.projectionMatrixInverse); A.pr.value.copy(cam.projectionMatrix); A.px.value.set(...px); A.seed.value = seed; blit(this.ao, aoRT);
    const M = this.mix.uniforms; M.col.value = rt.texture; M.ao.value = aoRT.texture; M.dep.value = rt.depthTexture; M.px.value.set(...px); M.blur.value = blur; M.alpha.value = alpha; r.autoClear = false; blit(this.mix, target); r.autoClear = true;
  }
  move(shadows) { // one quick frame
    this.n = 0; this.scene.environmentIntensity = 1; this.skyL.intensity = 0; this.place(this.sun, this.sunDir); if (shadows) { this.refresh(); this.castShadows(this.sun, ...(this.skyL.shadow.map ? [] : [this.place0(this.skyL)])); } this.cam.clearViewOffset(); this.pass(this.A, this.aoA, this.base, 1, 1, 0); this.show(0);
  }
  settle() { // add one more averaged frame; returns false when done
    if (this.n >= this.N) return false; const i = ++this.n, d = this.sunDir, a = halton(i, 2) * 6.2832, q = Math.sqrt(halton(i, 3)) * .022, s1 = new T.Vector3(d.z, 0, -d.x).normalize(), s2 = new T.Vector3().crossVectors(d, s1);
    this.place(this.sun, d.clone().addScaledVector(s1, Math.cos(a) * q).addScaledVector(s2, Math.sin(a) * q).normalize());
    const u = (i - .5) / this.N, ph = i * 2.39996, y = 1 - u * .96, s = Math.sqrt(1 - y * y); this.place(this.skyL, new T.Vector3(Math.cos(ph) * s, y, Math.sin(ph) * s)); this.castShadows(this.sun, this.skyL); this.skyL.intensity = Math.PI * 2 * .52 * this.dome; this.scene.environmentIntensity = 1 - this.dome;
    this.cam.setViewOffset(this.w, this.h, halton(i, 2) - .5, halton(i, 5) - .5, this.w, this.h); this.pass(this.B, this.aoB, this.acc, 1 / i, 0, i); this.cam.clearViewOffset(); this.show(Math.min(1, Math.max(0, (i - 3) / 9))); return true;
  }
  show(k) { const o = this.out.uniforms; o.a.value = this.base.texture; o.b.value = this.acc.texture; o.k.value = k; o.ex.value = this.exposure; blit(this.out, null); }
}
