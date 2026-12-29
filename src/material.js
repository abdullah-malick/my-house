import * as T from 'three';
// Every solid surface shares this one material. What makes oak oak or velvet velvet comes from small per-surface numbers plus a texture layer,
// so the graphics card draws a whole room in one go instead of switching between sixty materials.
export const U = { tC: { value: null }, tN: { value: null }, tP: { value: null }, uLm: { value: [] }, uW: { value: [0, 0, 0, 0, 0] }, uTint: { value: new T.Color(1, 1, 1) }, uGlow: { value: new T.Vector4(0, 0, 0, 0) }, uAmb: { value: new T.Color() }, uRef: { value: 1 } };
const VS = `
in float mid; in float gid; in vec2 duv; uniform float uUs; uniform sampler2D tP;
out vec2 vId; out vec2 vT; out vec3 vWp;
#ifdef VXL
in vec4 i0; in vec4 i1; in vec4 i2; in vec4 i3; in vec4 i4; uniform float uW[5]; uniform vec3 uTint; out vec3 vIrr;
vec3 dq(vec4 q){ return q.rgb * exp2(q.a * 17. - 12.); }
#endif
#ifdef LMAP
in vec2 lmuv; out vec2 vLm;
#endif
`, VM = `
vId = vec2(mid, gid); vT = duv * uUs / texelFetch(tP, ivec2(0, int(mid + .5)), 0).y; vWp = (modelMatrix * vec4(transformed, 1.)).xyz;
#ifdef VXL
vIrr = 3.14159 * ((dq(i0) * uTint) * uW[0] + dq(i1) * uW[1] + (dq(i2) * uW[2] + dq(i3) * uW[3] + dq(i4) * uW[4]) * vec3(1., .85, .66));
#endif
#ifdef LMAP
vLm = lmuv;
#endif
`;
const FS = `
precision highp sampler2DArray;
in vec2 vId; in vec2 vT; in vec3 vWp; uniform sampler2D tP;
#define vGid floor(vId.y + .5)
 uniform sampler2DArray tC, tN; uniform vec4 uGlow; uniform vec3 uBoxA, uBoxB, uProbe; uniform float uRef; uniform vec3 uTint; uniform vec3 uAmb; uniform vec3 uGain; const vec3 WARM = vec3(1., .85, .66);
#ifdef VXL
in vec3 vIrr;
#endif
#ifdef LMAP
in vec2 vLm; uniform sampler2D uLm[5]; uniform float uW[5];
#endif
vec4 layN;
float gh(vec2 p){ p = fract(p * vec2(.1031, .1130)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
float gn(vec2 p){ vec2 i = floor(p), f = fract(p); f *= f * (3. - 2. * f); return mix(mix(gh(i), gh(i + vec2(1., 0.)), f.x), mix(gh(i + vec2(0., 1.)), gh(i + 1.), f.x), f.y); }
`;
const BOX = `
vec3 roomRadiance(vec3 V, vec3 N, float r){ vec3 R = reflect(-V, N); R = normalize(mix(R, N, pow4(r))); R = transformDirectionByInverseViewMatrix(R, viewMatrix);
 vec3 a = (uBoxB - vWp) / R, b = (uBoxA - vWp) / R, m = max(a, b); float d = min(min(m.x, m.y), m.z); if (d > 0.) R = normalize(vWp + R * d - uProbe);
 return textureLod(envMap, R, roughnessToMip(r)).rgb; }
`;
// doors, drawers and windows are posed here, on the graphics card: every point knows its part number and looks up where that part is now
export const FXU = { tFx: { value: null } };
const FV = 'in float fid; uniform sampler2D tFx; uniform vec4 uAt; vec4 f0, f1, f2;\nvoid fxRead(){ int r = int(fid + .5); f0 = texelFetch(tFx, ivec2(0, r), 0); f1 = texelFetch(tFx, ivec2(1, r), 0); f2 = texelFetch(tFx, ivec2(2, r), 0); }\nvec3 fxPos(vec3 p){ vec4 w = vec4(p * uAt.w + uAt.xyz, 1.); return (vec3(dot(f0, w), dot(f1, w), dot(f2, w)) - uAt.xyz) / uAt.w; }\nvec3 fxNor(vec3 n){ return vec3(dot(f0.xyz, n), dot(f1.xyz, n), dot(f2.xyz, n)); }\n';
export const depthFor = at => { const m = new T.MeshDepthMaterial({ side: T.DoubleSide }); m.customProgramCacheKey = () => 'fxdepth'; m.onBeforeCompile = s => { Object.assign(s.uniforms, FXU, { uAt: { value: at } }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + FV).replace('#include <begin_vertex>', 'fxRead(); vec3 transformed = fxPos(position);'); }; return m; };
export function makeMaterial({ kind, probe, np, us, gain, lm, w, glow, at }) {
  const m = new T.MeshStandardMaterial({ color: '#fff', roughness: 1, metalness: 0, side: T.DoubleSide }); if (kind === 'glass') { m.transparent = true; m.depthWrite = false; m.forceSinglePass = true; } m.shadowSide = T.DoubleSide;
  m.defines = { ...m.defines, NP: np * 3, ...(kind === 'lm' ? { LMAP: 1 } : kind === 'vx' ? { VXL: 1 } : { GLASSY: 1 }) }; m.envMap = probe.map; m.customProgramCacheKey = () => kind + (at ? 'fx' : '');
  m.onBeforeCompile = s => { Object.assign(s.uniforms, U, { uLm: lm, uW: w, uGlow: glow, uUs: { value: us }, uGain: gain, uBoxA: { value: probe.a }, uBoxB: { value: probe.b }, uProbe: { value: probe.c } }); const rep = (k, a, b) => { if (!s[k].includes(a)) throw new Error('shader changed: ' + a); s[k] = s[k].replace(a, () => b); };
    if (at) { Object.assign(s.uniforms, FXU, { uAt: { value: at } }); rep('vertexShader', '#include <beginnormal_vertex>', 'fxRead(); vec3 objectNormal = fxNor(vec3(normal));'); rep('vertexShader', '#include <begin_vertex>', 'vec3 transformed = fxPos(position);'); }
    rep('vertexShader', '#include <common>', '#include <common>\n' + (at ? FV : '') + VS); rep('vertexShader', '#include <project_vertex>', '#include <project_vertex>\n' + VM);
    rep('fragmentShader', '#include <common>', '#include <common>\n' + FS); rep('fragmentShader', '#include <envmap_physical_pars_fragment>', '#include <envmap_physical_pars_fragment>\n' + BOX);
    rep('fragmentShader', '#include <map_fragment>', `int mi = int(vId.x + .5); vec4 vA = texelFetch(tP, ivec2(0, mi), 0), vB = texelFetch(tP, ivec2(1, mi), 0), vC = texelFetch(tP, ivec2(2, mi), 0); diffuseColor.rgb = vB.rgb; layN = vec4(.5, .5, 1., 1.); if (vA.x >= 0.) { diffuseColor.rgb *= texture(tC, vec3(vT, vA.x)).rgb; layN = texture(tN, vec3(vT, vA.x)); }
 bool plast = vA.x >= 0. && vA.x < 1.5; if (plast) { // plaster: the same trowel work again at a finer scale, and a slow drift in tone so no two stretches of wall match
  vec4 fine = texture(tN, vec3(vT.yx * 5.3 + .37, vA.x)); layN.xy = layN.xy + (fine.xy - .5) * .8; layN.b = mix(layN.b, fine.b, .4);
  vec3 wq = vWp * .23; float drift = gn(wq.xy + wq.z * 1.7) * .6 + gn((wq.zy + wq.x) * 2.7 + 9.) * .4; diffuseColor.rgb *= .985 + .03 * drift; } if (vC.y < 0.) { vec2 g = vWp.xz; float far = clamp(1. - length(fwidth(g)) * 5., 0., 1.), a = gn(g * .16) * .6 + gn(g * .55 + 7.) * .4, b = mix(.5, gn(g * vec2(19., 7.)) * .5 + gn(g.yx * vec2(23., 9.)) * .5, far); diffuseColor.rgb *= mix(vec3(.62, .8, .6), vec3(1.12, .98, .8), smoothstep(.25, .75, a)) * (.45 + .9 * b); } // lawn: patches, and blades close by`);
    rep('fragmentShader', '#include <roughnessmap_fragment>', 'float roughnessFactor = vA.x >= 0. ? clamp(vA.z * (.55 + .45 * layN.b / max(vC.z, .05)), .04, 1.) : vA.z;'); rep('fragmentShader', '#include <metalnessmap_fragment>', 'float metalnessFactor = vA.w;');
    rep('fragmentShader', '#include <normal_fragment_maps>', `vec3 nG = normal; if (vA.x >= 0. && vB.w > 0.) { vec2 nxy = (layN.xy * 2. - 1.) * vB.w; vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition); vec2 s0 = dFdx(vT), s1 = dFdy(vT); vec3 q1p = cross(q1, normal), q0p = cross(normal, q0); vec3 tt = q1p * s0.x + q0p * s1.x, bb = q1p * s0.y + q0p * s1.y; float dt = max(dot(tt, tt), dot(bb, bb)); float sc = dt == 0. ? 0. : inversesqrt(dt); normal = normalize(normal + (tt * nxy.x + bb * nxy.y) * sc * faceDirection); }`);
    rep('fragmentShader', '#include <emissivemap_fragment>', 'totalEmissiveRadiance = vC.x * (vGid < .5 ? 0. : vGid < 1.5 ? uGlow.x : vGid < 2.5 ? uGlow.y : uGlow.z) * vec3(1., .74, .46) * (.45 + .75 * pow(abs(dot(normal, normalize(vViewPosition))), 1.5));');
    rep('fragmentShader', '#include <lights_fragment_maps>', `
#ifdef LMAP
 irradiance += 3.14159 * (texture(uLm[0], vLm).rgb * uTint * uW[0] + texture(uLm[1], vLm).rgb * uW[1] + (texture(uLm[2], vLm).rgb * uW[2] + texture(uLm[3], vLm).rgb * uW[3] + texture(uLm[4], vLm).rgb * uW[4]) * WARM);
#endif
#ifdef VXL
 irradiance += vIrr;
#endif
#ifdef GLASSY
 irradiance += uAmb;
#endif
 vec3 lead = normalize((viewMatrix * vec4(uProbe + vec3(0., 3., -4.) - vWp, 0.)).xyz); irradiance *= max(.3, 1. + (plast ? 1.7 : 1.1) * dot(normal - nG, lead)); // relief still reads in baked light
 float nv = saturate(dot(geometryNormal, geometryViewDir)); irradiance *= 1. + max(vC.y, 0.) * .55 * pow(1. - nv, 3.); // cloth fuzz
 float open = clamp(dot(irradiance, vec3(.3, .6, .1)) / uRef, 0., 1.); radiance += roomRadiance(geometryViewDir, geometryNormal, material.roughness) * mix(.25 + .75 * open, 1., vA.w);`);
    if (kind !== 'glass') rep('fragmentShader', '#include <opaque_fragment>', 'outgoingLight *= uGain;\n#include <opaque_fragment>');
    if (kind === 'glass') rep('fragmentShader', '#include <opaque_fragment>', 'float fr = pow(1. - saturate(abs(dot(normal, normalize(vViewPosition)))), 5.); diffuseColor.a = clamp(vC.w + .04 + .7 * fr, 0., 1.); outgoingLight = totalDiffuse * vC.w + totalSpecular; gl_FragColor = vec4(outgoingLight, clamp(vC.w + .25 * fr, 0., 1.));');
    m.userData.shader = s; };
  if (kind === 'glass') { m.blending = T.CustomBlending; m.blendSrc = T.OneFactor; m.blendDst = T.OneMinusSrcAlphaFactor; m.premultipliedAlpha = false; }
  return m;
}
