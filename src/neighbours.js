import { assets, makeLight, sunPicture } from './scenery/common.js'; import { surface } from './scenery/surface.js'; import { street } from './scenery/houses.js'; import { trees } from './scenery/plants.js'; import { Group } from 'three';
// The model stops at the plot line. Everything around it starts here: neighbours, street and street trees; hills.js adds the land behind. All of it is a stand-in, not a survey.
export function neighbours(sun, gain) {
  const group = new Group(), un = makeLight(sun, gain); group.matrixAutoUpdate = false;
  return { group, light: e => { un.e.value = e; }, update: t => { un.time.value = t; },
    // waits for the scenery files, builds everything once and takes the one shadow picture
    async init({ renderer, scene, meshes, D, sky, hills, extra = [] }) {
      const m = sky.material, was = 'textureLod(t,u,0.)'; if (!m.fragmentShader.includes(was)) throw new Error('sky shader changed'); m.fragmentShader = m.fragmentShader.replace(was, 'textureLod(t,vec2(u.x,max((u.y-.4375)/.5625,.002)),0.)'); m.needsUpdate = true; for (const t of [D.day, D.dusk]) { t.generateMipmaps = false; t.minFilter = 1006; t.needsUpdate = true; } // the sky pictures only hold what is above -11 degrees
      const a = await assets(renderer), spots = [], S = street(spots), mat = surface(un, a, D, m.uniforms); group.add(S.mesh(mat));
      const near = { phulai: [], sheesham: [], olive: [] }; let seed = 77; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, HUE = { phulai: [.4, .42, .32], sheesham: [.5, .37, .3], olive: [.28, .29, .42] }, put = (k, x, y, z, h, wide = 1) => { const v = .85 + rnd() * .35, t = HUE[k]; near[k].push([x, y, z, h, rnd() * 6.283, t[0] * v * (1 + (rnd() - .5) * .2), t[1] * v, t[2] * v, wide]); };
      for (const [x, y, z, h, k] of spots) put(k, x, y, z, h, 1.05); for (const [x, h, k] of [[-12.5, 17, 'sheesham'], [44, 15.5, 'sheesham'], [73, 14, 'olive'], [96, 18, 'phulai'], [-42, 16, 'phulai'], [-71, 17, 'sheesham'], [-108, 16, 'olive'], [128, 17, 'sheesham']]) put(k, x, 0, 123.2, h); for (const [x, h, k] of [[-30, 15, 'olive'], [66, 16.5, 'sheesham'], [-79, 17, 'phulai'], [109, 15, 'olive']]) put(k, x, -.1, 92.6, h);
      for (const q of extra) put(...q); // more trees by hand: [kind, x, y, z, height in feet], for example ['sheesham', 2, 1.1, 81.6, 8.5] once the drawn tree in the front lawn is taken out
      hills?.init(un, a, near, put); for (const k in near) if (near[k].length) group.add(trees(un, a.trees[k], near[k]));
      group.traverse(o => o.updateMatrix()); scene.updateMatrixWorld(true); sunPicture(renderer, scene, un, [group, ...(hills ? [hills.group] : [])], meshes, scene.children.filter(o => { let house = false; o.traverse(q => { house ||= meshes.includes(q); }); return !house && o !== group && o !== hills?.group; })); } };
}
