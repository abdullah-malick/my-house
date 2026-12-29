// CC0 scans from polyhaven.com (free for any use, no attribution needed)
import fs from 'fs'; const UA = { headers: { 'user-agent': 'asset-fetch/1.0' } };
const T = ['oak_veneer_01','wood_floor_deck','painted_plaster_wall','wool_boucle','velour_velvet','rough_linen','terry_cloth','beige_wall_001','walnut_veneer','poly_wool_herringbone','clay_plaster','plastered_wall','plastered_wall_05'], H = ['kloofendal_38d_partly_cloudy_puresky','qwantani_dusk_2_puresky'];
fs.mkdirSync('work/tex', { recursive: true }); const jobs = [], info = {};
const all = await (await fetch('https://api.polyhaven.com/assets?type=textures', UA)).json();
await Promise.all([...T, ...H].map(async id => { const f = await (await fetch('https://api.polyhaven.com/files/' + id, UA)).json(); if (H.includes(id)) return jobs.push([f.hdri['4k'].hdr, `${id}.hdr`]); info[id] = all[id].dimensions; for (const [k, s] of [['Diffuse','col'],['nor_gl','nor'],['Rough','rgh']]) f[k] ? jobs.push([f[k]['2k'].jpg, `${id}_${s}.jpg`]) : console.log('missing', id, k); }));
fs.writeFileSync('work/tex/info.json', JSON.stringify(info)); let bytes = 0;
const run = async () => { for (let j; j = jobs.pop();) { const [f, n] = j; if (new URL(f.url).hostname !== 'dl.polyhaven.org') throw new Error('unexpected host ' + f.url); const p = 'work/tex/' + n; if (!fs.existsSync(p) || fs.statSync(p).size !== f.size) fs.writeFileSync(p, Buffer.from(await (await fetch(f.url, UA)).arrayBuffer())); bytes += f.size; } };
await Promise.all(Array.from({ length: 6 }, run)); console.log('MB', (bytes / 1e6).toFixed(0), JSON.stringify(info));
