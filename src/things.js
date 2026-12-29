// Everything in the house you can use apart from doors, cupboards and lamps: seats, beds, taps, showers, hobs, toilets, washing machines, air
// conditioners, televisions, bells, the electrical panels, extractor fans and the cars. Nothing here runs per frame unless a glide or a light is on.
const LYING = 2.9, EYE = 2.35, STAND = 5.35, GLIDE = .6;
const SCREENS = [ // the 'screen' boxes in original/house.js, "my changes" version
  { id: 'lounge', name: 'TV', c: [4.38, 6.3, 17.6], n: [1, 0, 0], w: 4, h: 2.4 }, { id: 'living', name: 'TV', c: [30.5, 17.85, 16.375], n: [-1, 0, 0], w: 4.75, h: 2.7 },
  { id: 'desk1', name: 'monitor', c: [4.56, 17.4, 7.2], n: [1, 0, 0], w: 1.9, h: 1.1 }, { id: 'desk2', name: 'monitor', c: [4.56, 17.4, 10.7], n: [1, 0, 0], w: 1.9, h: 1.1 }];
const GATE_BELL = [16.02, 5.35, 90.76], BELLS = [{ p: GATE_BELL, at: [[14.5, 1, 93], [17, 1, 93]], from: cam => cam.position.z > 90.8 }, { p: [9.14, 18.9, 44.05], at: [[7.5, 13.5, 44.6]] }]; // from: only from the street side of the wall
const PANELS = [{ b: [8.32, 6.4, 55.7, 8.8, 8.55, 56.95], at: [7, 2.5, 56.3] }, { b: [9.96, 17.4, 24.8, 10.42, 19.75, 25.9], at: [12.4, 14, 25.4] }]; // store, entry hall cupboard
const HOODS = [{ b: [20.3, 7.75, 20.3, 23.1, 8.15, 21.8], at: [21.7, 2.5, 23.6] }, { b: [29.2, 19.45, 35.85, 30.75, 19.85, 38.45], at: [27, 14, 37.1] }];

export function addThings({ T, scene, meta, things, G, R, zoneAt, me, cam, fx, sound, relight, allLights, floorAt }) {
  const state = { level: 1, on: new Set() }, acts = meta.act || [], of = k => acts.filter(a => a.k === k), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)); let clock = 0;
  // the zone of the thing itself and of each place on the floor you would use it from
  const zones = (p, ...stands) => { const s = new Set([zoneAt(p[0], p[1] + .5, p[2])]); for (const q of stands) { const h = floorAt(q[0], q[2], q[1], 1.6); if (h !== null) s.add(zoneAt(q[0], h + 3, q[2])); } return [...s]; };
  const around = (p, x, y0, y1, z = x) => [p[0] - x, p[1] + y0, p[2] - z, p[0] + x, p[1] + y1, p[2] + z];
  const flip = id => { const v = !state.on.has(id); v ? state.on.add(id) : state.on.delete(id); return v; };
  // a thing that is on or off: say = [label when off, label when on]
  const toggle = (id, box, zs, say, run, more) => things.push({ id, box, in: zs, label: () => say[+state.on.has(id)], go: () => run(flip(id)), ...more });
  // a thing that runs once and ignores you until it has finished
  const once = (id, zs, label, len, run, box, more) => { let free = 0; const t = { id, in: zs, label: () => label, go: () => { if (clock < free) return; free = clock + len; run(); }, ...more }; Object.defineProperty(t, 'box', { get: box, enumerable: true }); things.push(t); };

  // ---------- seats and beds: the view glides there and back; me.p stays where you stood ----------
  const V = () => new T.Vector3(), home = V(), from = V(), to = V(), eye = V(); let seat = null, k = 1, e = 0, len = GLIDE, dYaw = 0, dPitch = 0, active = false, leaving = false;
  const start = l => { k = e = 0; len = l; from.copy(active ? eye : cam.position); eye.copy(from); };
  function sit(s) { if (seat === s && !leaving) return; if (!active) home.copy(me.p); me.v?.set(0, 0, 0); start(s.lie ? .8 : GLIDE); active = true; leaving = false; seat = s;
    const b = s.lie ? Math.sign((me.p.x - s.p[0]) * s.c - (me.p.z - s.p[2]) * s.s) || 1 : 0, x = s.x + b * s.side; // on a bed, the pillow on your side
    to.set(s.p[0] + s.s * s.z + s.c * x, s.eye, s.p[2] + s.c * s.z - s.s * x); dYaw = wrap(s.ry + Math.PI - me.yaw); dPitch = s.pitch - me.pitch; sound.play('sit', s.p); }
  function stand() { if (!active || leaving) return false; start(GLIDE); leaving = true; dYaw = dPitch = 0; return true; }
  const leave = () => { active = leaving = false; seat = null; k = 1; };
  for (const a of [...of('sit'), ...of('lie')]) { const lie = a.k === 'lie', s = Math.sin(a.ry), c = Math.cos(a.ry), [x, F, z] = a.p, at = (u, v) => [x + s * v + c * u, F, z + c * v - s * u];
    const spot = { p: a.p, ry: a.ry, s, c, lie, x: a.x || 0, side: lie ? a.W / 4 : 0, z: lie ? 1.7 : a.z || 0, eye: F + (lie ? LYING : a.h + EYE), pitch: lie ? .12 : -.03 };
    const wide = lie ? a.W / 2 : a.w ? a.w / 2 : a.h > 1.55 ? .8 : 1.15, v0 = a.w || lie ? 0 : -wide, v1 = lie ? a.L : a.d || wide, [y0, y1] = lie ? [.3, 2.6] : a.name === 'window seat' ? [a.h - .35, a.h + .5] : [0, 2.7]; // the drawers under a window seat stay reachable
    const P = [at(-wide, v0), at(wide, v0), at(-wide, v1), at(wide, v1)], X = P.map(q => q[0]), Z = P.map(q => q[2]), b = [Math.min(...X), F + y0, Math.min(...Z), Math.max(...X), F + y1, Math.max(...Z)], label = lie ? 'Lie on the bed' : `Sit on the ${a.name}`;
    things.push({ id: a.k, get box() { return seat === spot ? null : b; }, in: zones(at(spot.x, spot.z), ...lie ? [at(-wide - 1.5, 3), at(wide + 1.5, 3), at(0, a.L + 1.5)] : [at(spot.x, spot.z + 2.5)]), label: () => label, go: () => sit(spot), spot }); }

  // ---------- small lights: one draw call for the lamps on the air conditioners and the headlights ----------
  const cars = of('car'), acs = of('ac'), spots = [], lv = { value: 1 }; let glow = null, lit = 0;
  const addSpot = (p, ry, w, h, rgb) => spots.push({ m: new T.Matrix4().makeRotationY(ry).scale(new T.Vector3(w, h, 1)).setPosition(...p), rgb }) - 1;
  const none = new T.Matrix4().makeScale(0, 0, 0), shine = (list, on) => { for (const i of list) glow.setMatrixAt(i, on ? spots[i].m : none); lit += on ? list.length : -list.length; glow.instanceMatrix.needsUpdate = true; glow.visible = lit > 0; };
  acs.forEach((a, i) => { const id = 'ac' + i, s = Math.sin(a.ry), c = Math.cos(a.ry), q = (u, v) => [a.p[0] + c * u + s * v, a.p[1] - .2, a.p[2] - s * u + c * v], mid = [q(0, .36)[0], a.p[1], q(0, .36)[2]], n = [addSpot(q(1.1, .74), a.ry, .11, .11, [.16, 1.5, .42])], hx = Math.abs(c) * 1.45 + Math.abs(s) * .4, hz = Math.abs(s) * 1.45 + Math.abs(c) * .4, F = a.p[1] > 13.45 ? 14 : 2.5;
    toggle(id, around(mid, hx, -.55, .5, hz), zones(a.p, [a.p[0] + s * 4, F, a.p[2] + c * 4]), ['Turn on the air conditioner', 'Turn off the air conditioner'], on => { shine(n, on); sound.loop(id, 'ac', on, mid); }, { far: 14 }); });
  cars.forEach((a, i) => { const id = 'car' + i, [x, y, z] = a.p, n = [-1.5, 1.5].map(d => addSpot([x + d, 2.95, z - .07], Math.PI, 1.45, .6, [6, 5.6, 4.9])); toggle(id, [x - 3, y, z - .15, x + 3, y + 4.9, z + 15.3], zones([x, y + 2, z + 7], [x - 4, y, z + 7], [x + 4, y, z + 7], [x, y, z - 2]), ['Turn on the headlights', 'Turn off the headlights'], on => { shine(n, on); sound.play('switch', [x, 3, z]); }); });
  if (spots.length) { const mt = new T.ShaderMaterial({ uniforms: { uL: lv }, transparent: true, depthWrite: false, blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.OneFactor, blendDst: T.OneFactor,
      vertexShader: 'varying vec2 v; varying vec3 c; void main(){ v = position.xy * 2.; c = instanceColor; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }',
      fragmentShader: 'varying vec2 v; varying vec3 c; uniform float uL; void main(){ float r = dot(v, v), e = max(0., 1. - r); gl_FragColor = vec4(c * uL * (exp(-r * 9.) + .12 * e * e), 0.); }' }), col = new T.Color();
    glow = new T.InstancedMesh(new T.PlaneGeometry(1, 1), mt, spots.length); glow.name = 'small-lights'; spots.forEach((s, i) => { glow.setMatrixAt(i, none); glow.setColorAt(i, col.setRGB(...s.rgb)); }); glow.frustumCulled = false; glow.castShadow = glow.receiveShadow = false; glow.renderOrder = 3; glow.visible = false; glow.raycast = () => {}; scene.add(glow); }

  // ---------- water, gas, laundry ----------
  of('tap').forEach((a, i) => { const id = 'tap' + i; toggle(id, [a.p[0] - .45, a.y - .05, a.p[2] - .45, a.p[0] + .45, a.p[1] + .4, a.p[2] + .45], zones(a.p), ['Turn on the tap', 'Turn off the tap'], on => { fx.water(id, a.p, a.y, on, 'tap'); sound.loop(id, 'tap', on, a.p); }); });
  of('shower').forEach((a, i) => { const id = 'shower' + i, [x, y, z] = a.p, [u, w] = a.w; toggle(id, [Math.min(x, u) - .3, a.y + 3.1, Math.min(z, w) - .3, Math.max(x, u) + .3, y + .35, Math.max(z, w) + .3], zones(a.p), ['Turn on the shower', 'Turn off the shower'], on => { fx.water(id, a.p, a.y, on, 'shower'); sound.loop(id, 'shower', on, a.p); }); });
  of('hob').forEach((a, i) => { const id = 'hob' + i, b = a.b, mid = [(b[0] + b[3]) / 2, b[1], (b[2] + b[5]) / 2]; toggle(id, b, zones(mid), ['Light the hob', 'Turn off the hob'], on => { a.p.forEach((q, j) => fx.flame(id + '_' + j, q, on)); sound.loop(id, 'hob', on, mid); }); });
  of('flush').forEach((a, i) => { const b = around(a.p, .45, -1.1, .3); once('flush' + i, zones(a.p), 'Flush the toilet', 4.2, () => sound.play('flush', a.p), () => b); });
  of('washer').forEach((a, i) => { const id = 'washer' + i; toggle(id, around(a.b, .98, -1.4, 1.36), zones(a.b), ['Start the washing machine', 'Stop the washing machine'], on => { sound.play('switch', a.b); sound.loop(id, 'washer', on, a.b); }); });

  // ---------- televisions, extractor fans, bells ----------
  SCREENS.forEach(s => { const id = 'tv-' + s.id, tv = s.name === 'TV', [x, y, z] = s.c, F = y > 13.45 ? 14 : 2.5; toggle(id, [x - .12, y - s.h / 2, z - s.w / 2, x + .12, y + s.h / 2, z + s.w / 2], zones(s.c, [x + s.n[0] * 5, F, z]), [`Turn on the ${s.name}`, `Turn off the ${s.name}`], on => { fx.tv(id, s, on); sound.play('switch', s.c); if (tv) sound.loop(id, 'tv', on, s.c); }, { far: tv ? 18 : 9 }); });
  HOODS.forEach((h, i) => { const id = 'hood' + i, b = h.b, mid = [(b[0] + b[3]) / 2, b[1], (b[2] + b[5]) / 2]; toggle(id, b, zones(mid, h.at), ['Turn on the extractor fan', 'Turn off the extractor fan'], on => { sound.play('switch', mid); sound.loop(id, 'hood', on, mid); }); });
  BELLS.forEach((q, i) => { const b = around(q.p, .25, -.45, .45); once('bell' + i, zones(q.p, ...q.at), 'Ring the bell', 1.2, () => sound.play('bell', q.p), () => !q.from || q.from(cam) ? b : null); });

  // ---------- electrical panels: every light in the house ----------
  const all = [...new Set(R.map((r, z) => G(z)))].filter(Boolean), anyLit = () => { for (const g of all) if (g.spots || g.lamps || g.pendants) return true; return false; };
  PANELS.forEach((q, i) => { const mid = [q.b[0], (q.b[1] + q.b[4]) / 2, (q.b[2] + q.b[5]) / 2]; things.push({ id: 'panel' + i, snd: 0 /* plays its own switch click */, box: q.b, in: zones(mid, q.at), label: () => anyLit() ? 'Turn off all the lights' : 'Turn on all the lights', go: () => { const v = anyLit() ? 0 : 1; allLights(v); if (!v) for (const g of all) g.spots = g.lamps = g.pendants = 0; /* allLights keeps windowless rooms lit */ relight(); sound.play('switch', mid); } }); });

  return { state, stand, leave, get seated() { return active && !leaving; }, get gliding() { return active && k < 1; },
    update(dt) { clock += dt; if (lit) lv.value = state.level; if (!active || k >= 1) return; k = Math.min(1, k + dt / len); const n = k * k * (3 - 2 * k), d = n - e; e = n; me.yaw += dYaw * d; me.pitch += dPitch * d; // added in steps, so looking around during the glide still works
      if (leaving) to.set(me.p.x, me.y + STAND, me.p.z); eye.lerpVectors(from, to, n); },
    pose(cam) { if (!active) return false; if (!home.equals(me.p)) { leave(); return false; } cam.position.copy(eye); cam.rotation.set(me.pitch, me.yaw, 0); if (leaving && k >= 1) leave(); return true; } }; // someone moved you to another room: let go
}
