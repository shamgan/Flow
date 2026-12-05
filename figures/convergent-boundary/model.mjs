// The truth behind the figure: a pure model of an ocean–continent convergent boundary.
// World units: 1 unit = 4 km horizontally and vertically (the cross-section is true scale).
// Surface relief (sea depth, trench, mountains, volcanoes) is drawn 3× taller so it can be seen.

export const KM_PER_UNIT = 4;
export const RELIEF = 3;

// Block extent
export const X0 = -100;          // left edge (400 km west of centre)
export const X1 = 100;           // right edge
export const Y0 = -30;           // back
export const Y1 = 30;            // front face, where the cross-section is drawn
export const ZB = -60;           // bottom of the block: 240 km deep

export const RIDGE_X = -88;      // mid-ocean ridge axis
export const TRENCH_X = -14;     // trench axis
export const SEA = 0;            // sea level

// Physical numbers (sources: standard textbook values)
export const RATE_MIN = 2;       // cm/yr, slow convergence
export const RATE_MAX = 10;      // cm/yr, fast (e.g. Nazca under South America ≈ 7–8)
export const RATE_START = 7;
export const MELT_DEPTH_KM = 100;    // slab-top depth where water release melts the mantle wedge
export const CRUST_KM = 8;           // oceanic crust ≈ 7–8 km
export const OCEAN_LITH_KM = 100;    // mature oceanic lithosphere
export const CONT_LITH_KM = 120;     // continental lithosphere
export const CONT_CRUST_KM = 40;     // continental crust, thicker (≈ 60 km) under the arc
export const MYR_PER_SECOND = 0.4;   // animation clock: 1 s on screen = 400,000 years

const u = (km) => km / KM_PER_UNIT;

// Surface profile along x (z in units, relief exaggerated by RELIEF)
const r = (km) => (km / KM_PER_UNIT) * RELIEF;
export const SURFACE = [
  [X0, -r(4.6)],
  [-93, -r(4.1)],
  [-89.6, -r(2.6)],
  [-88.7, -r(2.2)],
  [-88, -r(2.9)],          // axial rift valley
  [-87.3, -r(2.2)],
  [-86.4, -r(2.6)],
  [-83, -r(4.1)],
  [TRENCH_X - 12, -r(4.6)],
  [TRENCH_X - 4, -r(6)],
  [TRENCH_X, -r(8)],       // trench floor, 8 km deep
  [TRENCH_X + 4, -r(6.2)],
  [TRENCH_X + 11, -r(3)],  // top of the accretionary wedge
  [TRENCH_X + 17, -r(0.8)],
  [TRENCH_X + 20, r(0.2)], // coast
  [TRENCH_X + 26, r(1.2)],
  [TRENCH_X + 34, r(2.4)], // volcanic arc plateau
  [TRENCH_X + 46, r(2.4)],
  [TRENCH_X + 58, r(1.2)],
  [X1, r(0.6)],
];

export function surfaceZ(x) {
  const s = SURFACE;
  if (x <= s[0][0]) return s[0][1];
  for (let i = 1; i < s.length; i++) {
    if (x <= s[i][0]) {
      const t = (x - s[i - 1][0]) / (s[i][0] - s[i - 1][0]);
      return s[i - 1][1] + (s[i][1] - s[i - 1][1]) * t;
    }
  }
  return s[s.length - 1][1];
}

export const COAST_X = TRENCH_X + 19.2;

// Slab: leaves the trench at 8°, steepens to 42° over the first 34 units (≈ 136 km), then holds.
const DIP0 = 8, DIP1 = 42, BEND = 34, DS = 0.5;
export function slabTop() {
  const pts = [[TRENCH_X, surfaceZ(TRENCH_X)]];
  let s = 0;
  while (pts[pts.length - 1][1] > ZB - 30) {
    const t = Math.min(1, s / BEND);
    const dip = ((DIP0 + (DIP1 - DIP0) * t * t * (3 - 2 * t)) * Math.PI) / 180;
    const [x, z] = pts[pts.length - 1];
    pts.push([x + Math.cos(dip) * DS, z - Math.sin(dip) * DS]);
    s += DS;
  }
  return pts;
}
export const SLAB = slabTop();

// The plate's top line, from the ridge to the bottom of the block, as material coordinate m (units from the ridge).
export function plateLine() {
  const line = [];
  for (let x = RIDGE_X; x < TRENCH_X; x += 0.5) line.push([x, surfaceZ(x)]);
  line.push(...SLAB);
  const m = [0];
  for (let i = 1; i < line.length; i++) m.push(m[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
  return { line, m, surfaceLength: m[line.findIndex(([x]) => x >= TRENCH_X)] };
}
export const PLATE = plateLine();

export function along(m) {
  const { line, m: ms } = PLATE;
  if (m <= 0) return { p: line[0], t: [1, 0] };
  for (let i = 1; i < line.length; i++) {
    if (ms[i] >= m) {
      const f = (m - ms[i - 1]) / (ms[i] - ms[i - 1] || 1);
      const a = line[i - 1], b = line[i];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      return { p: [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f], t: [(b[0] - a[0]) / len, (b[1] - a[1]) / len] };
    }
  }
  return { p: line[line.length - 1], t: [Math.cos((DIP1 * Math.PI) / 180), -Math.sin((DIP1 * Math.PI) / 180)] };
}

// Lithosphere thickens with age (cooling): ≈ 100 km at full age, thin at the ridge.
export const thickness = (distanceUnits) => u(OCEAN_LITH_KM) * Math.sqrt(Math.min(1, Math.max(0, distanceUnits) / 55));

// Melt point: where the slab top reaches 100 km below sea level.
export const MELT = (() => {
  const zMelt = SEA - u(MELT_DEPTH_KM);
  const i = SLAB.findIndex(([, z]) => z <= zMelt);
  return SLAB[i];
})();
export const ARC_X = MELT[0];
export const ARC_GAP_KM = Math.round(((ARC_X - TRENCH_X) * KM_PER_UNIT) / 10) * 10;

// Slab length from the trench down to the melt depth, in km
export const SLAB_TO_MELT_KM = (() => {
  let s = 0;
  for (let i = 1; i < SLAB.length; i++) {
    s += Math.hypot(SLAB[i][0] - SLAB[i - 1][0], SLAB[i][1] - SLAB[i - 1][1]);
    if (SLAB[i][1] <= MELT[1]) break;
  }
  return Math.round(s * KM_PER_UNIT);
})();

// What the readout says
export const kmPerMyr = (rate) => rate * 10;                       // 1 cm/yr = 10 km per million years
export const myrToMelt = (rate) => SLAB_TO_MELT_KM / kmPerMyr(rate); // time for crust at the trench to reach melting depth
export const unitsPerSecond = (rate) => (kmPerMyr(rate) * MYR_PER_SECOND) / KM_PER_UNIT;
