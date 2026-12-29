import * as T from 'three'; import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'; import { MeshoptDecoder } from 'meshoptimizer/decoder';
// Scanned plants that can stand in for the drawn ones in the garden and planters. Nothing calls this yet: the garden belongs to the house model.
// garden(list) -> Group. list: [kind, x, y, z, height in feet, turn]; kinds: anthurium, calathea, fern, shrub. One draw call a kind. light(material) may replace the plain material by the house's own.
export const PLANTS = ['anthurium', 'calathea', 'fern', 'shrub'];
export async function garden(list, light = m => m) {
  const l = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), out = new T.Group(), q = new T.Quaternion(), up = new T.Vector3(0, 1, 0);
  await Promise.all(PLANTS.map(async k => { const at = list.filter(p => p[0] === k); if (!at.length) return; const g = await l.loadAsync(import.meta.env.BASE_URL + `assets/scenery/plant_${k}.glb`); g.scene.updateMatrixWorld(true); let s; g.scene.traverse(o => { if (o.isMesh) s = o; });
    const b = new T.Box3().setFromObject(s, true), foot = new T.Matrix4().makeTranslation(0, -b.min.y, 0).multiply(s.matrixWorld), mat = s.material; mat.alphaToCoverage = true; mat.forceSinglePass = true; const m = new T.InstancedMesh(s.geometry, light(mat), at.length);
    at.forEach(([, x, y, z, h, a = 0], i) => { const f = h / (b.max.y - b.min.y); m.setMatrixAt(i, new T.Matrix4().compose(new T.Vector3(x, y, z), q.setFromAxisAngle(up, a), new T.Vector3(f, f, f)).multiply(foot)); }); m.name = 'plant ' + k; out.add(m); }));
  return out; }
