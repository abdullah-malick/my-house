import * as T from 'three'; import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js'; import { MeshoptDecoder } from 'meshoptimizer/decoder';
// What the hills, the neighbours and the street share: files, light and air, and one still picture of the morning shadows.
const B = import.meta.env.BASE_URL + 'assets/', NEAR = ['phulai', 'sheesham', 'olive'], LAYERS = ['grass', 'soil', 'dry', 'asphalt', 'tuff', 'tile'];
const get = async (u, k = 'arrayBuffer') => { const r = await fetch(B + 'scenery/' + u); if (!r.ok) throw new Error(u); return r[k](); }, files = {}; // the download starts with the page, next to the house files
for (const n of ['far', ...NEAR, ...LAYERS]) for (const k of ['_c', '_n']) (files[n + k] = get(n + k + '.ktx2')).catch(() => {}); const info = get('scenery.json', 'json'), bin = get('trees.bin'); info.catch(() => {}); bin.catch(() => {});

export async function assets(renderer) {
  const kl = new KTX2Loader().setTranscoderPath(B + 'basis/').detectSupport(renderer), an = renderer.capabilities.getMaxAnisotropy(), ktx = async n => { const b = await files[n]; return new Promise((d, x) => kl.parse(b, d, x)); };
  const pic = async (n, a) => { const t = await ktx(n); t.colorSpace = n.endsWith('_c') ? T.SRGBColorSpace : T.NoColorSpace; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.anisotropy = Math.min(a, an); t.needsUpdate = true; return t; };
  const stack = async s => { const l = await Promise.all(LAYERS.map(n => ktx(n + s))), f = l[0], mips = f.mipmaps.map((m, i) => { const z = m.data.byteLength, o = new Uint8Array(z * l.length); l.forEach((t, k) => { const d = t.mipmaps[i].data; o.set(new Uint8Array(d.buffer, d.byteOffset, z), k * z); }); return { data: o, width: m.width, height: m.height }; }), t = new T.CompressedArrayTexture(mips, f.image.width, f.image.height, l.length, f.format, f.type); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.anisotropy = Math.min(8, an); t.colorSpace = s === '_c' ? T.SRGBColorSpace : T.NoColorSpace; t.needsUpdate = true; l.forEach(x => x.dispose()); return t; };
  const [meta, buf, sc, sn, far, ...near] = await Promise.all([info, bin, stack('_c'), stack('_n'), Promise.all([pic('far_c', 2), pic('far_n', 1)]), ...NEAR.map(n => Promise.all([pic(n + '_c', 4), pic(n + '_n', 1)])), MeshoptDecoder.ready]), trees = {};
  NEAR.forEach((n, q) => { const t = meta.trees[n], v = new Uint8Array(t.n * 16), x = new Uint8Array(t.i * 4), g = new T.InstancedBufferGeometry(); MeshoptDecoder.decodeVertexBuffer(v, t.n, 16, new Uint8Array(buf, ...t.v)); MeshoptDecoder.decodeIndexBuffer(x, t.i, 4, new Uint8Array(buf, ...t.x)); const w = new T.InterleavedBuffer(new Int16Array(v.buffer), 8), u = new T.InterleavedBuffer(new Uint16Array(v.buffer), 8), b = new T.InterleavedBuffer(new Int8Array(v.buffer), 16), c = new T.InterleavedBuffer(v, 16);
    g.setAttribute('position', new T.InterleavedBufferAttribute(w, 3, 0, true)); g.setAttribute('uv', new T.InterleavedBufferAttribute(u, 2, 3, true)); g.setAttribute('normal', new T.InterleavedBufferAttribute(b, 3, 10, true)); g.setAttribute('ext', new T.InterleavedBufferAttribute(c, 2, 13, true)); g.setIndex(new T.BufferAttribute(new Uint16Array(new Uint32Array(x.buffer)), 1)); trees[n] = { g, R: t.R, c: near[q][0], n: near[q][1] }; });
  kl.dispose(); return { far: { c: far[0], n: far[1], slots: meta.far }, trees, sc, sn, feet: LAYERS.map(n => meta.layers[n]) };
}

// ---------- light and air, in the same units as the house ----------
export const LAMP = { every: 76, x: 55.5, y: 17.6, z: 117.4 };
export const makeLight = (sun, gain) => ({ sun: { value: sun }, gain, e: { value: 0 }, time: { value: 0 }, smap: { value: null }, sm: { value: new T.Matrix4() } });
// the horizon in the sky pictures is much brighter towards the sun, so the haze takes its colour from the direction you look in
export const AIR = `uniform vec3 sun;uniform float gain,e;uniform highp sampler2DShadow smap;uniform mat4 sm;
vec3 horizon(vec2 p){vec2 r=normalize(p-vec2(17.,0.));return mix(vec3(30.,32.,33.5)+vec3(42.,49.,52.)*pow(max(dot(r,vec2(.875,-.485)),0.),2.),vec3(.1,.093,.136)+vec3(.8,.35,.25)*pow(max(dot(r,vec2(.68,.73)),0.),4.),e);}
vec3 haze(vec3 c,vec3 w){float d=length(w.xz-vec2(17.,0.));return mix(c,horizon(w.xz)*mix(vec3(.86,.95,1.06),vec3(.8,.86,1.),e),1.-exp(-max(d-130.,0.)/1900.));}
vec3 sunlight(){return vec3(1.,.93,.82)*820./3.1416*(1.-e);}vec3 skylight(float y){return mix(vec3(1.,1.,1.02)*(46.+22.*y),vec3(.3,.35,.47)*(.7+.3*y),e);}
float inmap(vec3 q){vec2 a=abs(q.xy-.5);return step(max(a.x,a.y),.497);}
float shade1(vec3 w){vec3 q=(sm*vec4(w,1.)).xyz;return e>.98||inmap(q)<.5?1.:texture(smap,q);}
float shade4(vec3 w){vec3 q=(sm*vec4(w,1.)).xyz;if(e>.98||inmap(q)<.5)return 1.;const float s=1.5/4096.;return(texture(smap,q+vec3(s,s*.4,0.))+texture(smap,q+vec3(-s*.4,s,0.))+texture(smap,q+vec3(-s,-s*.4,0.))+texture(smap,q+vec3(s*.4,-s,0.)))*.25;}
vec3 lamps(vec3 w,vec3 n){if(e<.02||w.z<60.)return vec3(0.);vec3 d=vec3(mod(w.x-${LAMP.x.toFixed(1)}+38.,${LAMP.every.toFixed(1)})-38.,w.y-${LAMP.y.toFixed(1)},w.z-${LAMP.z.toFixed(1)});float r=dot(d,d)+6.;vec3 l=-d/sqrt(r);return vec3(1.,.76,.5)*e*230./r*(max(dot(n,l),0.)*.85+.15)*smoothstep(-.1,.5,l.y);}`;

// ---------- one still shadow picture: the sun does not move ----------
export function sunPicture(renderer, scene, un, mine, meshes, others) {
  const S = Math.min(4096, renderer.capabilities.maxTextureSize), sun = un.sun.value, cam = new T.OrthographicCamera(), v = new T.Vector3(), b = new T.Box3(); cam.position.copy(sun).multiplyScalar(400).add(v.set(17, 0, 10)); cam.lookAt(17, 0, 10); cam.updateMatrixWorld(); cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
  for (const x of [-125, 165]) for (const y of [-4, 40]) for (const z of [-135, 168]) b.expandByPoint(v.set(x, y, z).applyMatrix4(cam.matrixWorldInverse)); Object.assign(cam, { left: b.min.x, right: b.max.x, bottom: b.min.y, top: b.max.y, near: -b.max.z - 120, far: -b.min.z }); cam.updateProjectionMatrix(); cam.layers.enableAll();
  const d = new T.DepthTexture(S, S, T.UnsignedShortType); d.compareFunction = T.LessEqualCompare; d.minFilter = d.magFilter = T.LinearFilter; const rt = new T.WebGLRenderTarget(S, S, { depthTexture: d, format: T.RedFormat, type: T.UnsignedByteType });
  const hide = [...others, ...meshes.filter(m => m.userData.kind === 'glass' || m.userData.inn), ...mine].map(o => [o, o.visible]), over = new T.MeshDepthMaterial({ side: T.DoubleSide, colorWrite: false }), auto = renderer.autoClear, was = renderer.shadowMap.enabled; renderer.shadowMap.enabled = false; renderer.setRenderTarget(rt); renderer.clear(); renderer.autoClear = false;
  hide.forEach(([o]) => { o.visible = false; }); scene.overrideMaterial = over; renderer.render(scene, cam); scene.overrideMaterial = null; for (const [o, w] of hide) o.visible = mine.includes(o) ? true : w; const rest = scene.children.filter(o => !mine.includes(o)).map(o => [o, o.visible]); rest.forEach(([o]) => { o.visible = false; }); un.smap.value = null; renderer.render(scene, cam);
  rest.forEach(([o, w]) => { o.visible = w; }); renderer.setRenderTarget(null); renderer.autoClear = auto; renderer.shadowMap.enabled = was; over.dispose(); un.sm.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse); un.smap.value = d;
}
