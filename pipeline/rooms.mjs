// Every room as boxes on the plan: [x0, z0, x1, z1], walls split down the middle. page = which light map it lives on, out = open air.
export const Z = [
  { n: 'Foyer', y: 0, page: 3, b: [[9.1, 52.6, 15.9, 70.6]] }, { n: 'Store', y: 0, page: 3, b: [[3.9, 52.6, 9.1, 66]] }, { n: 'Front Sitting', y: 0, page: 3, b: [[3.9, 37.9, 15.9, 52.6]] }, { n: 'Dining', y: 0, page: 2, b: [[3.9, 25.2, 15.9, 37.9], [15.9, 25.2, 18.15, 33.5]] },
  { n: 'Lounge', y: 0, page: 2, b: [[3.9, 9.1, 15.9, 25.2], [15.9, 20.15, 18.15, 25.2]] }, { n: 'Kitchen', y: 0, page: 2, b: [[18.15, 20.15, 29.1, 33.5]] }, { n: 'Dirty Kitchen', y: 0, page: 2, out: 1, b: [[29.1, 14.2, 35, 33.9]] }, { n: 'Master Bedroom', y: 0, page: 2, b: [[15.9, 3.9, 31.1, 14.6], [15.9, 14.6, 21.9, 20.15]] },
  { n: 'Master Bath', y: 0, page: 2, b: [[21.9, 14.6, 29.1, 20.15]] }, { n: 'Bedroom 2', y: 0, page: 3, b: [[15.9, 33.5, 31.1, 45.7], [15.9, 45.7, 21.9, 52.6]] }, { n: 'Bath 2', y: 0, page: 3, b: [[21.9, 45.7, 31.1, 52.6]] }, { n: 'Bedroom 3', y: 0, page: 3, b: [[15.9, 58.4, 31.1, 69.2], [15.9, 52.6, 21.9, 58.4]] },
  { n: 'Bath 3', y: 0, page: 3, b: [[21.9, 52.6, 31.1, 58.4]] }, { n: 'Deck', y: 0, page: 2, out: 1, d: .7, b: [[-9, -60, 15.9, 9.1], [15.9, -60, 60, 3.9]] }, { n: 'Front Lawn', y: 0, page: 3, out: 1, d: .5, b: [[-9, 70.6, 15.9, 130]] }, { n: 'Garage', y: 0, page: 3, out: 1, d: .6, b: [[15.9, 69.2, 60, 130]] },
  { n: 'Arrival Landing', y: 1, page: 1, out: 1, d: .8, b: [[1.8, 43.1, 9.6, 57.9]] }, { n: 'Entry Hall', y: 1, page: 0, b: [[9.6, 24.2, 15.8, 53.95], [15.8, 49.8, 18.1, 53.95], [14.05, 53.95, 18.1, 58.8]] }, { n: 'Living Area', y: 1, page: 0, d: 1.2, b: [[15.6, 11.7, 31.1, 30.4]] }, { n: '', y: 9, b: [] },
  { n: 'Upstairs Kitchen', y: 1, page: 0, b: [[20.45, 30.4, 31.1, 43.1]] }, { n: 'Iron and Storage', y: 1, page: 0, b: [[15.8, 30.4, 20.45, 43.1]] }, { n: 'Middle Terrace', y: 1, page: 0, out: 1, d: .7, b: [[15.8, 43.1, 31.7, 49.8]] }, { n: 'Back Terrace', y: 1, page: 0, out: 1, b: [[15.6, 3, 31.7, 11.7]] },
  { n: 'Study', y: 1, page: 0, b: [[3.9, 3.9, 15.6, 12.2]] }, { n: 'Back Bedroom', y: 1, page: 0, b: [[3.9, 12.2, 15.6, 24.2], [3.9, 24.2, 9.6, 28.5]] }, { n: 'Back Bath', y: 1, page: 0, b: [[3.9, 28.5, 9.6, 37.4]] }, { n: 'Right Bedroom', y: 1, page: 1, b: [[20.2, 58.1, 31.1, 71.6], [18.1, 49.8, 24.15, 58.1]] },
  { n: 'Right Bath', y: 1, page: 1, b: [[24.15, 49.8, 31.1, 58.1]] }, { n: 'Front Suite', y: 1, page: 1, b: [[14.05, 58.8, 20.2, 63.35], [16.2, 63.35, 20.2, 71.8], [9.1, 53.95, 14.05, 63.35]] }, { n: 'Front Bath', y: 1, page: 1, b: [[9.1, 63.35, 16.2, 72.8]] }, { n: 'Front Bedroom', y: 1, page: 1, b: [[9.1, 71.8, 22.4, 84.1]] },
  { n: 'Front Terrace', y: 1, page: 1, out: 1, d: .8, b: [[22.4, 71.6, 31.7, 84.5]] }, { n: 'Roof', y: 2, page: 1, out: 1, d: .35, b: [[-99, -99, 99, 199]] }, { n: 'West Side', y: 0, page: 3, out: 1, d: .4, b: [[-9, 9.1, 3.9, 70.6]] }, { n: 'East Side', y: 0, page: 3, out: 1, d: .4, b: [[31.1, 3.9, 60, 69.2]] },
  { n: 'Spiral Stair', y: 1, page: 1, d: .3, b: [[3.9, 37.4, 9.6, 43.1]] }, { n: 'Outside Stair', y: 0, page: 1, out: 1, d: .8, b: [] } ];
const inB = (b, x, z) => x >= b[0] && x < b[2] && z >= b[1] && z < b[3];
export const LV = y => y < 13.45 ? 0 : y < 25.3 ? 1 : 2;
export function zoneAt(x, y, z) {
  if (x > 3.4 && x < 8.8 && z > 57.9 && z < 80.2 && y > 3.6 + Math.min(17.3, Math.max(0, 75.2 - z)) * .572 - 1.05 && y < 25 && (z > 66 || y > 6)) return 37;
  const l = LV(y); for (let i = 0; i < Z.length; i++) if (Z[i].y === l) for (const b of Z[i].b) if (inB(b, x, z)) return i;
  if (l === 1) return z < 3.9 ? 13 : z > 69.2 ? (x > 22.4 ? 15 : 14) : x < 9.6 ? 34 : 35; // outside faces of the upper floor belong to the open air below
  return z < 9.1 ? 13 : 14; }
export const planes = l => { const X = new Map(), O = []; for (const r of Z) if (r.y === l || l === 0 && r.y === 0) for (const b of r.b) { O.push([0, b[0], b[1], b[3]], [0, b[2], b[1], b[3]], [2, b[1], b[0], b[2]], [2, b[3], b[0], b[2]]); } return O; };
