import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import * as k from "../../.claude/skills/anatomy/kit/iso-kit.mjs";
import * as G from "../../.claude/skills/anatomy/kit/lathe.mjs";
import { kitScript } from "../../.claude/skills/anatomy/scripts/inline-kit.mjs";
import * as M from "./model.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const theme = process.argv.includes("--light") ? "light" : "dark";
const WIDTH = 620;
const HEIGHT = 420;

const { X0, X1, Y0, Y1, ZB } = M;
const PLINTH = { x: X0 - 8, y: Y0 - 7, w: X1 - X0 + 16, d: Y1 - Y0 + 22, r: 5 };
const PLINTH_TOP = ZB;
const PLINTH_H = 9;
const FOOT_H = 4;
const DIAL = [X0 + 2, Y1 + 8.5];
const DIAL_R = 5.6;
const KNOB_R = 3.1;
const DIAL_TOP = PLINTH_TOP + 1.2;
const KNOB_TOP = DIAL_TOP + 3.2;
const VOLCANOES = [
  { y: -23, h: 7.4, r: 5.6 },
  { y: -11, h: 9, r: 6.4 },
  { y: 1, h: 8.2, r: 6 },
  { y: 13, h: 9.6, r: 6.6 },
  { y: 24, h: 8.6, r: 5.6 },
];

const P = k.fitProjection(
  [...k.boxCorners(PLINTH, PLINTH_TOP - PLINTH_H - FOOT_H, PLINTH_TOP), [X0, Y0, 6], [X1, Y1, 6], [M.ARC_X, Y0, 14]],
  WIDTH,
  HEIGHT,
  { pad: 26, azimuth: 62, elevation: 26 },
);

const at = (p) => k.iso(p, P);
const S = (paths, style) => k.solidSvg(paths, style);
const L = (d, style) => k.lineSvg(d, style);
const D = (points, style) => k.dotsSvg(points, style);
const face = (x, z) => at([x, Y1, z]);                 // a point on the front face
const facePath = (pts, closed = true) => k.pathOf(pts.map(([x, z]) => face(x, z)), closed);
const region = (cls, pts, extra = "") => `<path class="pb ${cls}" d="${facePath(pts)}"${extra}/>`;

// ---------- realistic textures (seamless tiles, mapped onto the front face and the top plane) ----------
const TEX = JSON.parse(readFileSync(join(HERE, "textures/textures.json"), "utf8"));
function planeMatrix(o, ex, ey, size) {
  const a = [(ex[0] - o[0]) / size, (ex[1] - o[1]) / size], b = [(ey[0] - o[0]) / size, (ey[1] - o[1]) / size];
  return `matrix(${[a[0], a[1], b[0], b[1], o[0], o[1]].map((v) => +v.toFixed(4)).join(" ")})`;
}
function textureDefs() {
  const T = 36; // world units per tile
  const FRONT = planeMatrix(face(0, 0), face(T, 0), face(0, T), 256);
  const TOP = planeMatrix(at([0, 0, 0]), at([T, 0, 0]), at([0, T, 0]), 256);
  // id, image, plane, tint variable
  const list = [
    ["tf-ast", "peridotite", FRONT, "ast"], ["tf-clith", "peridotite", FRONT, "clith"], ["tf-olith", "gabbro", FRONT, "olith"],
    ["tf-ocrust", "basalt", FRONT, "ocrust"], ["tf-ccrust", "granite", FRONT, "ccrust"], ["tf-acc", "sediment", FRONT, "acc"],
    ["tf-sea", "ocean", FRONT, "sea"], ["tf-magma", "magma", FRONT, "magma"],
    ["tt-floor", "basalt", TOP, "floor"], ["tt-acc", "sediment", TOP, "acc"], ["tt-land", "land", TOP, "land"],
    ["tt-sea", "ocean", TOP, "sea"], ["tt-cone", "volcano", TOP, "cone"],
  ];
  const imgs = [...new Set(list.map((l) => l[1]))].map((n) => `<image id="tx-${n}" href="${TEX[n]}" width="257" height="257" preserveAspectRatio="none"/>`);
  // several tiles per pattern cell, each 1 px wider than its step, so cell seams are rare and tile seams overlap
  const N = 4, GRID = [];
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) GRID.push([i, j]);
  const pats = list.map(([id, n, m, tint]) => `<pattern id="${id}" patternUnits="userSpaceOnUse" width="${N * 256}" height="${N * 256}" patternTransform="${m}">${GRID.map(([i, j]) => `<use href="#tx-${n}" x="${i * 256}" y="${j * 256}"/>`).join("")}<rect width="${N * 256}" height="${N * 256}" style="fill:var(--tx-${tint})"/></pattern>`);
  return `<defs>${imgs.join("")}${pats.join("")}</defs>`;
}
const topKind = (xa, xb) => { const xm = (xa + xb) / 2; return xm >= M.COAST_X ? "land" : xm >= M.TRENCH_X + 1 ? "acc" : "floor"; };

// ---------- plinth ----------
function plinth() {
  const out = [`<path class="iso-halo" d="${k.haloOf(PLINTH, PLINTH_TOP - PLINTH_H - FOOT_H, PLINTH_H, P)}"/>`];
  const feet = [...k.corners(PLINTH, 12)].sort((a, b) => k.depthOf([a[0], a[1], 0], P) - k.depthOf([b[0], b[1], 0], P));
  for (const [x, y] of feet) {
    out.push(S(k.cylinder(x, y, 6, PLINTH_TOP - PLINTH_H - FOOT_H, 1.4, P, 28), { tone: "lo" }));
    out.push(S(k.cylinder(x, y, 4.6, PLINTH_TOP - PLINTH_H - FOOT_H + 1.4, FOOT_H - 1.4, P, 28), { tone: "mid" }));
  }
  out.push(S(k.slabOf(PLINTH, PLINTH_TOP - PLINTH_H, PLINTH_H, P, 8, 1.4), { tone: "mid" }));
  out.push(L(k.planOutline(k.insetPlan(PLINTH, 3.5), PLINTH_TOP, P), { tone: "faint" }));
  const screws = k.corners(PLINTH, 7);
  out.push(L(screws.map(([x, y]) => k.ring(x, y, 1.8, PLINTH_TOP, P, 16)).join(""), { tone: "lo" }));
  out.push(D(screws.map(([x, y]) => at([x, y, PLINTH_TOP])), { size: 0.5 }));
  // distance ruler along the front: minor tick = 20 km, major = 100 km
  const strip = { x: X0 + 12, y: Y1 + 3.5, w: X1 - X0 - 14, d: 5, r: 0.8 };
  out.push(S(k.slabOf(strip, PLINTH_TOP, 0.6, P, 3), { tone: "lo", crease: "none" }));
  const ticks = k.topTicks(strip.x + 2, strip.x + strip.w - 2, 5, 5, strip.y + 0.6, PLINTH_TOP + 0.6, [1.4, 2.8], P);
  out.push(L(ticks.minor, { tone: "lo" }), L(ticks.major, { tone: "mid" }));
  out.push(D([at([strip.x + 1, strip.y + 2.5, PLINTH_TOP + 0.6]), at([strip.x + strip.w - 1, strip.y + 2.5, PLINTH_TOP + 0.6])], { size: 0.4 }));
  // trench and arc marks on the ruler
  out.push(L(k.lineOnTop([M.TRENCH_X, strip.y + 0.6], [M.TRENCH_X, strip.y + 4.4], PLINTH_TOP + 0.6, P), { tone: "hi" }));
  out.push(L(k.lineOnTop([M.ARC_X, strip.y + 0.6], [M.ARC_X, strip.y + 4.4], PLINTH_TOP + 0.6, P), { tone: "red" }));
  // label plate with three rule lines, front right
  const label = { x: X1 - 20, y: Y1 + 9.5, w: 22, d: 7, r: 0.8 };
  out.push(S(k.slabOf(label, PLINTH_TOP, 0.7, P, 3, 0.3), { tone: "lo" }));
  for (const [i, y] of [label.y + 2, label.y + 3.6, label.y + 5.2].entries()) {
    out.push(L(k.lineOnTop([label.x + 2.5, y], [label.x + (i === 2 ? 11 : 19.5), y], PLINTH_TOP + 0.7, P), { tone: "faint", free: true }));
  }
  out.push(D([at([label.x + 1.2, label.y + 1.2, PLINTH_TOP + 0.7]), at([label.x + label.w - 1.2, label.y + label.d - 1.2, PLINTH_TOP + 0.7])], { size: 0.4 }));
  return out.join("");
}

// ---------- rate dial and knob ----------
const RATE_SPAN = (300 * Math.PI) / 180;
const RATE_FROM = -RATE_SPAN / 2;
const angleOf = (rate) => RATE_FROM + ((rate - M.RATE_MIN) / (M.RATE_MAX - M.RATE_MIN)) * RATE_SPAN;
function dial() {
  const out = [];
  const [x, y] = DIAL;
  out.push(S(k.cylinder(x, y, DIAL_R, PLINTH_TOP, DIAL_TOP - PLINTH_TOP, P, 56, 0.4), { tone: "mid" }));
  const ticks = k.radialTicks(x, y, DIAL_R - 0.4, 8, 2, DIAL_TOP, [0.8, 1.5], P, RATE_FROM, RATE_SPAN);
  out.push(L(ticks.minor, { tone: "lo" }), L(ticks.major, { tone: "mid" }));
  out.push(S(k.cylinder(x, y, KNOB_R, DIAL_TOP, KNOB_TOP - DIAL_TOP, P, 40), { tone: "hi" }));
  out.push(L(k.knurl(x, y, KNOB_R, DIAL_TOP + 0.4, KNOB_TOP - 0.4, 30, P), { tone: "lo" }));
  out.push(L(k.ring(x, y, KNOB_R - 0.7, KNOB_TOP, P, 32), { tone: "faint" }));
  return out.join("");
}
const pointerAt = (rate) => {
  const a = angleOf(rate);
  const [x, y] = DIAL;
  return k.lineOnTop([x, y], [x + Math.sin(a) * (KNOB_R - 0.5), y - Math.cos(a) * (KNOB_R - 0.5)], KNOB_TOP, P);
};

// ---------- the block ----------
const SURF = [];
for (let x = X0; x <= X1 + 1e-6; x += 0.5) SURF.push([x, M.surfaceZ(x)]);
const SURF_FINE = [...new Map([...SURF, ...M.SURFACE].sort((a, b) => a[0] - b[0]).map((p) => [p[0].toFixed(2), p])).values()];

function topSurface() {
  // strips across the block, one per profile segment, shaded by how they face the light
  const out = [`<g data-part="top">`];
  for (let i = 1; i < M.SURFACE.length; i++) {
    const [xa, za] = M.SURFACE[i - 1];
    const [xb, zb] = M.SURFACE[i];
    const slope = (zb - za) / (xb - xa);
    const quad = [at([xa, Y0, za]), at([xb, Y0, zb]), at([xb, Y1, zb]), at([xa, Y1, za])];
    const cls = Math.abs(slope) < 0.05 ? "iso-top" : slope > 0 ? "iso-shade\" data-shade=\"3" : "iso-top pb-lee";
    out.push(`<path class="${cls}" d="${k.pathOf(quad, true)}"/>`);
    const sh = Math.abs(slope) < 0.05 ? "" : slope > 0 ? ' data-sh="up"' : ' data-sh="lee"';
    out.push(`<path class="pb-tx pb-tt-${topKind(xa, xb)}"${sh} d="${k.pathOf(quad, true)}"/>`);
  }
  out.push(`</g>`);
  // back edge of the top surface and the edges of the right face
  out.push(L(k.pathOf(SURF_FINE.map(([x, z]) => at([x, Y0, z]))), { tone: "hi" }).replace("<path", '<path data-part="backedge"'));
  out.push(L(k.segment([X1, Y0, M.surfaceZ(X1)], [X1, Y0, ZB], P) + k.segment([X1, Y0, ZB], [X1, Y1, ZB], P) + k.segment([X1, Y1, M.surfaceZ(X1)], [X1, Y1, ZB], P), { tone: "hi" }));
  // breaks of slope as faint lines across the top
  const breaks = M.SURFACE.slice(1, -1).map(([x, z]) => k.segment([x, Y0, z], [x, Y1, z], P)).join("");
  out.push(L(breaks, { tone: "faint" }).replace("<path", '<path data-part="breaks"'));
  return out.join("");
}

function rightFace() {
  const zt = M.surfaceZ(X1);
  const quad = [at([X1, Y0, ZB]), at([X1, Y1, ZB]), at([X1, Y1, zt]), at([X1, Y0, zt])];
  const out = [`<path class="iso-shade" data-shade="1" d="${k.pathOf(quad, true)}"/>`];
  // continental layers seen on the end face: crust base and lithosphere base
  for (const [z, tone] of [[-M.CONT_CRUST_KM / M.KM_PER_UNIT, "lo"], [-M.CONT_LITH_KM / M.KM_PER_UNIT, "faint"]]) {
    out.push(L(k.segment([X1, Y0, z], [X1, Y1, z], P), { tone }));
  }
  return out.join("");
}

// lithosphere polygon: top line + bottom offset by age-dependent thickness, both sides of the ridge
function plateRegions() {
  const { line, m } = M.PLATE;
  const normals = line.map((_, i) => {
    const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [(b[1] - a[1]) / len, -(b[0] - a[0]) / len]; // tangent rotated -90°: points down / under the slab
  });
  const off = (i, d) => [line[i][0] + normals[i][0] * d, line[i][1] + normals[i][1] * d];
  const crustU = M.CRUST_KM / M.KM_PER_UNIT;
  const eastLith = [...line, ...line.map((_, i) => off(i, M.thickness(m[i]))).reverse()];
  const eastCrust = [...line, ...line.map((_, i) => off(i, Math.min(crustU, M.thickness(m[i]) + 0.6))).reverse()];
  const west = [];
  for (let x = RIDGE_W(); x >= X0; x -= 0.5) west.push([x, M.surfaceZ(x)]);
  const wd = (x) => M.RIDGE_X - x;
  const westLith = [...west, ...west.map(([x, z]) => [x, z - M.thickness(wd(x))]).reverse()];
  const westCrust = [...west, ...west.map(([x, z]) => [x, z - Math.min(crustU, M.thickness(wd(x)) + 0.6)]).reverse()];
  return { eastLith, eastCrust, westLith, westCrust };
}
function RIDGE_W() { return M.RIDGE_X; }

function frontFace() {
  const zt = (x) => M.surfaceZ(x);
  const outline = [[X0, ZB], ...SURF_FINE, [X1, ZB]];
  const clip = `<clipPath id="pb-face"><path data-part="clip" d="${facePath(outline)}"/></clipPath>`;
  const out = [`<defs>${clip}</defs>`, region("pb-ast", outline, ' data-part="ast"')];
  DYN.push({ part: "ast", head: [[X0, ZB]], x0: X0, x1: X1, tail: [[X1, ZB]] });
  // asthenosphere flow lines (faint, under everything)
  const flows = [];
  for (const z of [-40, -48, -56]) flows.push(facePath([[X0, z], [M.TRENCH_X - 10, z], [M.TRENCH_X + 20, z + 2]], false));
  out.push(`<g clip-path="url(#pb-face)">`);
  out.push(L(flows.join(""), { tone: "faint", dashed: true }));
  // continental lithosphere and crust
  const contX = M.TRENCH_X + 2;
  const contTop = SURF_FINE.filter(([x]) => x >= contX);
  const lithZ = -M.CONT_LITH_KM / M.KM_PER_UNIT;
  out.push(region("pb-clith", [[contX, zt(contX)], ...contTop, [X1, lithZ], [contX + 30, lithZ]], ' data-part="clith"'));
  DYN.push({ part: "clith", head: [], x0: contX, x1: X1, tail: [[X1, lithZ], [contX + 30, lithZ]] });
  const crustBase = (x) => {
    const base = -M.CONT_CRUST_KM / M.KM_PER_UNIT;
    const root = 5 * Math.exp(-(((x - M.ARC_X) / 14) ** 2)); // thickened crust under the arc
    return base - root;
  };
  const crustBottom = [];
  for (let x = X1; x >= contX + 6; x -= 1) crustBottom.push([x, crustBase(x)]);
  out.push(region("pb-ccrust", [[contX + 6, zt(contX + 6)], ...contTop.filter(([x]) => x > contX + 6), ...crustBottom], ' data-part="ccrust"'));
  DYN.push({ part: "ccrust", head: [], x0: contX + 6, x1: X1, tail: crustBottom.map(([x, z]) => [+x.toFixed(2), +z.toFixed(2)]) });
  // Moho as a line, and the base of the continental lithosphere
  out.push(L(facePath(crustBottom, false), { tone: "lo" }));
  out.push(L(facePath([[contX + 30, lithZ], [X1, lithZ]], false), { tone: "lo", dashed: true }));
  // accretionary wedge: scraped sediment between trench and coast, sitting on the slab
  const wedge = [[M.TRENCH_X, zt(M.TRENCH_X)], ...SURF_FINE.filter(([x]) => x > M.TRENCH_X && x < M.TRENCH_X + 15), [M.TRENCH_X + 15, zt(M.TRENCH_X + 15)], ...M.SLAB.filter(([x]) => x <= M.TRENCH_X + 15).reverse()];
  const wp = face(M.TRENCH_X, zt(M.TRENCH_X));
  out.push(`<g data-part="wedge" data-ox="${wp[0].toFixed(1)}" data-oy="${wp[1].toFixed(1)}">`, region("pb-acc", wedge, ' data-part="acc"'));
  DYN.push({ part: "acc", head: [], x0: M.TRENCH_X, x1: M.TRENCH_X + 15, tail: M.SLAB.filter(([x]) => x <= M.TRENCH_X + 15).reverse().map(([x, z]) => [+x.toFixed(2), +z.toFixed(2)]) });
  const thrusts = [];
  for (const dx of [3, 6.5, 10]) {
    const x0 = M.TRENCH_X + dx;
    const xe = x0 + 3.6;
    const ze = slabZ(xe);
    thrusts.push(facePath([[x0, zt(x0)], [x0 + 2.2, (zt(x0) + ze) / 2 - 0.6], [xe, ze]], false));
  }
  out.push(L(thrusts.join(""), { tone: "lo" }), `</g>`);
  // before subduction the continental margin rests against the plate: this filler fades as the slab takes its place
  out.push(region("pb-clith", [[M.TRENCH_X - 0.5, zt(M.TRENCH_X - 0.5)], [contX, zt(contX)], [contX + 30, lithZ], [M.TRENCH_X - 6, lithZ], [M.TRENCH_X - 6, zt(M.TRENCH_X) - 3]], ' data-part="margin"'));
  DYN.push({ part: "margin", head: [], x0: M.TRENCH_X - 0.5, x1: contX, tail: [[contX + 30, lithZ], [M.TRENCH_X - 6, lithZ], [M.TRENCH_X - 6, -8.5]] });
  // oceanic plates
  const R = plateRegions();
  out.push(region("pb-olith", R.westLith), region("pb-olith", R.eastLith, ' data-part="elith"'));
  out.push(`<g data-part="crust">${region("pb-ocrust", R.westCrust)}${region("pb-ocrust", R.eastCrust, ' data-part="ecrust"')}</g>`, `<path data-part="cbands" class="pb-cband" d=""/>`);
  // slab outlines (clipped to the face)
  const toBottom = (pts) => {
    const i = pts.findIndex(([, z]) => z < ZB);
    if (i <= 0) return pts;
    const [a, b] = [pts[i - 1], pts[i]];
    const t = (a[1] - ZB) / (a[1] - b[1]);
    return [...pts.slice(0, i), [a[0] + (b[0] - a[0]) * t, ZB]];
  };
  out.push(L(facePath(toBottom(R.eastLith.slice(R.eastLith.length / 2).reverse()), false), { tone: "mid" }).replace("<path", '<path data-part="ebase"'));
  out.push(L(facePath(toBottom(M.PLATE.line), false), { tone: "lit" }).replace("<path", '<path data-part="etop"'));
  // live marks on the slab crust (rebuilt per frame)
  out.push(`<path data-part="slabmarks" class="iso-line" data-tone="lit" d=""/>`);
  // mantle wedge melt zone, magma path and chamber
  const [mx, mz] = M.MELT;
  out.push(`<ellipse data-part="melt" class="pb-melt" cx="${face(mx - 1, mz + 4)[0].toFixed(1)}" cy="${face(mx - 1, mz + 4)[1].toFixed(1)}" rx="${(8 * scaleX()).toFixed(1)}" ry="${(3.6 * scaleZ()).toFixed(1)}"/>`);
  const dyke = [[mx - 1, mz + 5], [mx + 0.6, mz + 12], [mx - 0.6, -10.5], [mx, -6.4], [mx - 0.2, -2.4], [mx, zt(mx)]];
  DYKE.push(...dyke);
  out.push(`<g data-part="magmapath">`, L(facePath(dyke, false), { tone: "red" }));
  const ch = face(mx, -8.4);
  out.push(`<ellipse class="pb-chamber" cx="${ch[0].toFixed(1)}" cy="${ch[1].toFixed(1)}" rx="${(4.2 * scaleX()).toFixed(1)}" ry="${(1.5 * scaleZ()).toFixed(1)}"/>`);
  out.push(`</g>`);
  out.push(`<g data-part="magma" class="pb-magma"></g>`);
  out.push(`<g data-part="rings" class="pb-rings"></g><g data-part="quakes" class="pb-quakes"></g>`);
  out.push(`</g>`);
  // sea on the front face
  const seaTop = SURF_FINE.filter(([x]) => x <= M.COAST_X);
  out.push(region("pb-sea", [[X0, M.SEA], [M.COAST_X, M.SEA], ...seaTop.reverse()], ' data-part="seafront"'));
  DYN.push({ part: "seafront", head: [[X0, M.SEA], [M.COAST_X, M.SEA]], x0: M.COAST_X, x1: X0, tail: [] });
  out.push(L(facePath([[X0, M.SEA], [M.COAST_X, M.SEA]], false), { tone: "blue" }));
  // face outline
  out.push(L(facePath(outline), { tone: "hi" }).replace("<path", '<path data-part="outline"'));
  return out.join("");
}
const DYKE = [];
const DYN = [];
function slabZ(x) {
  const s = M.SLAB;
  for (let i = 1; i < s.length; i++) if (s[i][0] >= x) { const t = (x - s[i - 1][0]) / (s[i][0] - s[i - 1][0]); return s[i - 1][1] + (s[i][1] - s[i - 1][1]) * t; }
  return s[s.length - 1][1];
}
function scaleX() { const a = face(0, 0), b = face(1, 0); return Math.hypot(b[0] - a[0], b[1] - a[1]); }
function scaleZ() { const a = face(0, 0), b = face(0, 1); return Math.hypot(b[0] - a[0], b[1] - a[1]); }

function sea() {
  // translucent water surface over the ocean, from the back edge to the front face
  const quad = [at([X0, Y0, M.SEA]), at([M.COAST_X, Y0, M.SEA]), at([M.COAST_X, Y1, M.SEA]), at([X0, Y1, M.SEA])];
  return `<path class="pb-water" d="${k.pathOf(quad, true)}"/><path class="pb-tx pb-tt-sea" d="${k.pathOf(quad, true)}"/>` + L(k.segment([X0, Y0, M.SEA], [M.COAST_X, Y0, M.SEA], P) + k.segment([M.COAST_X, Y0, M.SEA], [M.COAST_X, Y1, M.SEA], P) + k.segment([X0, Y0, M.SEA], [X0, Y0, M.surfaceZ(X0)], P) + k.segment([X0, Y0, M.SEA], [X0, Y1, M.SEA], P), { tone: "blue" });
}

function volcanoes() {
  const out = [];
  const sorted = [...VOLCANOES].sort((a, b) => k.depthOf([M.ARC_X, a.y, 0], P) - k.depthOf([M.ARC_X, b.y, 0], P));
  for (const v of sorted) {
    const base = M.surfaceZ(M.ARC_X);
    const F = G.frameAlong([M.ARC_X, v.y, base], [0, 0, 1]);
    const profile = [[0, v.r], [v.h * 0.35, v.r * 0.58, 1], [v.h * 0.8, v.r * 0.24, 1], [v.h, v.r * 0.16]];
    const b = at([M.ARC_X, v.y, base]);
    out.push(`<g data-cone="${VOLCANOES.indexOf(v)}" data-ox="${b[0].toFixed(1)}" data-oy="${b[1].toFixed(1)}">`);
    out.push(`<path class="iso-halo" style="filter:blur(3px);opacity:.5" d="${k.cylinder(M.ARC_X, v.y, v.r, base, 0.1, P, 40).fill}"/>`);
    const solid = S(G.solidOf(profile, F, P), { tone: "hi" });
    out.push(solid, `<g class="pb-tx pb-tx-cone">${solid}</g>`);
    out.push(L(k.ring(M.ARC_X, v.y, v.r * 0.1, base + v.h, P, 20), { tone: "red" }), `</g>`);
  }
  return out.join("");
}

// seafloor magnetic stripes on the top face (rebuilt per frame)
const stripesLayer = `<path data-part="bands" class="pb-band" d=""/><path data-part="stripes" class="iso-line" data-tone="mid" d=""/>`;

const svg = k.figureSvg({
  width: WIDTH,
  height: HEIGHT,
  label:
    "מודל גוש של גבול לוחות מתכנס על מעמד. בחזית הגוש חתך בקנה מידה אמיתי: לוח אוקייני נוצר ברכס המרכז-אוקייני, נע אל התעלה ושוקע מתחת ללוח היבשתי. בעומק כ-100 קילומטר המים שמשתחררים מהלוח השוקע ממיסים את טריז המעטפת, והמאגמה עולה לקשת של הרי געש. נקודות מהבהבות מסמנות רעידות אדמה לאורך הלוח השוקע. כפתור על המעמד קובע את קצב ההתכנסות.",
  body: [textureDefs(), plinth(), dial(), `<path data-part="pointer" class="iso-line" data-tone="lit" d="${pointerAt(M.RATE_START)}" data-free="end" style="stroke-width:1"/>`, rightFace(), topSurface(), stripesLayer, sea(), frontFace(), volcanoes(), `<g data-part="plume" class="pb-plume"></g><g data-part="water" class="pb-water"></g><circle data-part="blob" class="pb-blob" r="0" cx="0" cy="0"/><circle data-part="focus" class="pb-focus" r="0" cx="0" cy="0"/>`],
});

const TX = M.TRENCH_X;
const S0 = M.SURFACE.map(([x, z]) => {
  const init = { [TX - 4]: -3.45, [TX]: -3.4, [TX + 4]: -3.2, [TX + 11]: -2.2, [TX + 26]: 0.5, [TX + 34]: 0.6, [TX + 46]: 0.6, [TX + 58]: 0.55 };
  return x in init ? init[x] : z;
});
const STAGES = [
  { title: "1. מצב ראשוני: הלוחות מתקרבים", text: "אוקיינוס ולצדו יבשת. ברכס המרכז-אוקייני נוצר כל הזמן קרום חדש, והלוח האוקייני נע לעבר היבשת. עדיין אין תעלה, אין לוח שוקע ואין הרי געש." },
  { title: "2. תחילת ההפחתה", text: "הלוח האוקייני קר וצפוף יותר מהיבשה, ולכן הוא מתכופף ומתחיל לשקוע מתחתיה. נוצרת תעלה, והלוח השוקע מתארך ככל שהלוחות ממשיכים להתכנס. לאורכו מתחילות רעידות אדמה, ובשולי התעלה נערמים משקעים לפריזמת סחיפה." },
  { title: "3. בעומק 100 ק״מ: המעטפת נמסה", text: "כשקצה הלוח מגיע לעומק של כ-100 ק״מ, החום והלחץ סוחטים ממנו מים. המים עולים לטריז המעטפת שמעליו, מורידים את טמפרטורת ההתכה שלו, וחלק מהסלע נמס." },
  { title: "4. המאגמה עולה", text: "המאגמה קלה מהסלע שסביבה, ולכן היא מפלסת דרך למעלה דרך הקרום היבשתי ונאספת בתא מאגמה מתחת לפני השטח." },
  { title: "5. נולדים הרי געש", text: "המאגמה פורצת אל פני השטח. התפרצות אחר התפרצות נבנים הרי געש, ומתפתחת שרשרת שלמה מעל המקום שבו הלוח הגיע לעומק ההתכה, כ-140 ק״מ מהתעלה." },
  { title: "6. מערכת בוגרת", text: "כל התהליכים פועלים יחד: הלוח ממשיך לשקוע לעומק המעטפת, רעידות אדמה לאורכו, פריזמת הסחיפה גדלה והרי הגעש ממשיכים להתפרץ. כך נראים היום האנדים שבדרום אמריקה." },
];
const STAGE_FOCUS = [[M.TRENCH_X - 4, M.surfaceZ(M.TRENCH_X) + 1], [M.TRENCH_X + 3, M.surfaceZ(M.TRENCH_X) - 3], [M.MELT[0] - 1, M.MELT[1] + 4], [M.MELT[0], -12], null, null];
const CONES = VOLCANOES.map((v) => {
  const base = M.surfaceZ(M.ARC_X);
  const o = at([M.ARC_X, v.y, base]);
  const c = at([M.ARC_X, v.y, base + v.h]);
  return { ox: +o[0].toFixed(1), oy: +o[1].toFixed(1), cx: +c[0].toFixed(1), cy: +c[1].toFixed(1) };
});
const PAGE_EXTRA_CSS = `
.pb-tx{display:none;stroke:none}
.iso[data-tex] .pb-tx{display:inline}
.iso[data-tex] .pb-ast{fill:url(#tf-ast)}.iso[data-tex] .pb-clith{fill:url(#tf-clith)}.iso[data-tex] .pb-olith{fill:url(#tf-olith)}
.iso[data-tex] .pb-ocrust{fill:url(#tf-ocrust)}.iso[data-tex] .pb-ccrust{fill:url(#tf-ccrust)}.iso[data-tex] .pb-acc{fill:url(#tf-acc)}
.iso[data-tex] .pb-sea{fill:url(#tf-sea);fill-opacity:.42}
.iso[data-tex] .pb-melt,.iso[data-tex] .pb-chamber{fill:url(#tf-magma);fill-opacity:.85}
.pb-tt-floor{fill:url(#tt-floor)}.pb-tt-acc{fill:url(#tt-acc)}.pb-tt-land{fill:url(#tt-land)}
.pb-tt-sea{fill:url(#tt-sea);fill-opacity:.5}
.pb-tx[data-sh="up"]{opacity:.78}.pb-tx[data-sh="lee"]{opacity:.9}
.pb-tx-cone path{fill:url(#tt-cone)!important;stroke:none!important}.pb-tx-cone{opacity:.62}
.iso{--tx-ast:rgba(0,0,0,.58);--tx-clith:rgba(0,0,0,.38);--tx-olith:rgba(0,0,0,.34);--tx-ocrust:rgba(0,0,0,.12);--tx-ccrust:rgba(0,0,0,.18);--tx-acc:rgba(0,0,0,.18);--tx-sea:rgba(0,0,0,0);--tx-magma:rgba(0,0,0,0);--tx-floor:rgba(0,0,0,.25);--tx-land:rgba(0,0,0,.12);--tx-cone:rgba(0,0,0,.1)}
.iso[data-theme="light"]{--tx-ast:rgba(255,255,255,.35);--tx-clith:rgba(255,255,255,.18);--tx-olith:rgba(255,255,255,.12);--tx-ocrust:rgba(255,255,255,0);--tx-ccrust:rgba(255,255,255,0);--tx-acc:rgba(255,255,255,0);--tx-floor:rgba(255,255,255,0);--tx-land:rgba(255,255,255,0);--tx-cone:rgba(255,255,255,0)}
.pb-controls button[data-tex-toggle][aria-pressed="true"]{background:var(--anatomy-strong);color:var(--anatomy-card);border-color:var(--anatomy-strong)}
.pb{stroke:none}
.iso{--pb-ast:#0e0e0e;--pb-olith:#2b2b2b;--pb-ocrust:#5c5c5c;--pb-clith:#1d1d1d;--pb-ccrust:#343434;--pb-acc:#3d372c;--pb-sea:rgba(107,155,255,.10);--pb-water:rgba(107,155,255,.07);--pb-melt:rgba(255,107,107,.30);--pb-chamber:rgba(255,107,107,.45)}
.iso[data-theme="light"]{--pb-ast:#f5f4f0;--pb-olith:#d8d8d3;--pb-ocrust:#a8a8a2;--pb-clith:#e8e7e2;--pb-ccrust:#d0cec8;--pb-acc:#d9cfb9;--pb-sea:rgba(40,100,230,.10);--pb-water:rgba(40,100,230,.06);--pb-melt:rgba(220,40,40,.22);--pb-chamber:rgba(220,40,40,.35)}
.pb-ast{fill:var(--pb-ast)}.pb-olith{fill:var(--pb-olith)}.pb-ocrust{fill:var(--pb-ocrust)}.pb-clith{fill:var(--pb-clith)}.pb-ccrust{fill:var(--pb-ccrust)}.pb-acc{fill:var(--pb-acc)}.pb-sea{fill:var(--pb-sea)}
.pb-water{fill:var(--pb-water);stroke:none}
.pb-lee{opacity:.85}
.pb-melt{fill:var(--pb-melt);filter:blur(2px)}
.pb-chamber{fill:var(--pb-chamber)}
.pb-magma circle{fill:var(--anatomy-red)}
.pb-quakes circle{fill:var(--anatomy-lit)}
.iso{--pb-band:rgba(255,255,255,.09);--pb-cband:rgba(255,255,255,.28);--pb-ash:#8a8a8a}
.iso[data-theme="light"]{--pb-band:rgba(0,0,0,.07);--pb-cband:rgba(0,0,0,.22);--pb-ash:#9a9a9a}
.pb-band{fill:var(--pb-band);stroke:none}.pb-cband{fill:var(--pb-cband);stroke:none}
.pb-rings circle{fill:none;stroke:var(--anatomy-lit);stroke-width:.7}
.pb-focus{fill:none;stroke:var(--anatomy-lit);stroke-width:.8;stroke-dasharray:2 3;opacity:.85}
.pb-tracer{fill:var(--anatomy-lit);stroke:var(--anatomy-card);stroke-width:1.2}
.pb-tracer-halo{fill:none;stroke:var(--anatomy-lit);stroke-width:.6}
.pb-water circle{fill:var(--anatomy-blue)}
.pb-blob{fill:var(--anatomy-red);filter:drop-shadow(0 0 3px var(--anatomy-red))}
.pb-story{direction:rtl;margin:0 0 18px;min-height:96px}
.pb-steps{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px}
.pb-steps button{min-width:34px;min-height:34px;border-radius:50%;border:1px solid var(--anatomy-mid);background:transparent;color:var(--anatomy-muted);font:inherit;font-size:13px;cursor:pointer;padding:0}
.pb-steps button[aria-current="step"]{background:var(--anatomy-strong);color:var(--anatomy-card);border-color:var(--anatomy-strong)}
.pb-steps button[data-done]{color:var(--anatomy-text);border-color:var(--anatomy-text)}
.pb-story h3{margin:0 0 4px;font-size:17px;font-weight:600;color:var(--anatomy-strong)}
.pb-story p{margin:0;font-size:14.5px;line-height:1.6;color:var(--anatomy-text);max-width:60ch}
.pb-plume circle{fill:var(--pb-ash)}.pb-plume circle[data-hot]{fill:var(--anatomy-red)}
.pb-controls{display:flex;flex-wrap:wrap;align-items:center;gap:10px 16px;margin-top:18px;direction:rtl;font-size:13px;color:var(--anatomy-text)}
.pb-controls button{min-width:44px;min-height:36px;padding:0 14px;border-radius:6px;border:1px solid var(--anatomy-mid);background:transparent;color:var(--anatomy-strong);font:inherit;cursor:pointer}
.pb-controls button:focus-visible,.pb-controls input:focus-visible{outline:2px solid var(--anatomy-hi);outline-offset:2px}
.pb-controls label{display:flex;align-items:center;gap:8px;flex:1 1 220px}
.pb-controls input[type=range]{flex:1;accent-color:var(--anatomy-red);min-height:28px}
.pb-controls output{font-variant-numeric:tabular-nums;white-space:nowrap}
.pb-clock{font-variant-numeric:tabular-nums;white-space:nowrap;color:var(--anatomy-muted)}
.iso-plate-corner,.iso-legend{direction:rtl;unicode-bidi:plaintext}
.iso-plate-corner[data-corner="title"],.iso-plate-corner[data-corner="hint"]{text-transform:none;letter-spacing:.02em;font-family:ui-sans-serif,system-ui,sans-serif;font-size:12px}
.iso-plate-corner[data-corner="readout"],.iso-plate-corner[data-corner="fig"]{font-family:ui-sans-serif,system-ui,sans-serif;font-size:11.5px}
@media (max-width:560px){.iso-plate-corner[data-corner="hint"]{display:none}.iso-plate-corner[data-corner="readout"]{left:0;white-space:normal;line-height:1.35}.iso-plate-corner[data-corner="title"]{font-size:11px}}
.iso-stage{outline:none;cursor:ew-resize}
.iso-stage:focus-visible{box-shadow:0 0 0 1px var(--anatomy-mid)}
`;

const live = `
const P = ${JSON.stringify(P)};
const C = ${JSON.stringify({
  COAST_X: M.COAST_X,
  X0, X1, Y0, Y1, RIDGE_X: M.RIDGE_X, TRENCH_X: M.TRENCH_X, RATE_MIN: M.RATE_MIN, RATE_MAX: M.RATE_MAX, RATE_START: M.RATE_START,
  KM_PER_UNIT: M.KM_PER_UNIT, MYR_PER_SECOND: M.MYR_PER_SECOND, DIAL, KNOB_R, KNOB_TOP, RATE_FROM, RATE_SPAN,
  CRUST_U: M.CRUST_KM / M.KM_PER_UNIT, LITH_U: M.OCEAN_LITH_KM / M.KM_PER_UNIT, ZB, MELT_Z: M.MELT[1], ARC_X: M.ARC_X, TX,
})};
const SURFACE = ${JSON.stringify(M.SURFACE)};
const S0 = ${JSON.stringify(S0)};
const DYN = ${JSON.stringify(DYN)};
const LINE = ${JSON.stringify(M.PLATE.line.map(([x, z]) => [+x.toFixed(2), +z.toFixed(2)]))};
const DYKE = ${JSON.stringify(DYKE.map(([x, z]) => [+x.toFixed(2), +z.toFixed(2)]))};
const CONES = ${JSON.stringify(CONES)};
const STAGES = ${JSON.stringify(STAGES)};
const STAGE_FOCUS = ${JSON.stringify(STAGE_FOCUS.map((f) => (f ? at([f[0], Y1, f[1]]) : null)))};
let SURF_LEN = ${M.PLATE.surfaceLength.toFixed(3)};
const STRIPE = 6;
const GROW_ORDER = [4, 3, 2, 1, 0];
const stage = document.querySelector(".iso-stage");
const svg = stage.querySelector("svg");
const $ = (name) => svg.querySelector('[data-part="' + name + '"]');
const stripes = $("stripes"), marks = $("slabmarks"), pointer = $("pointer"), magmaG = $("magma"), quakesG = $("quakes"), melt = $("melt");
const bandsP = $("bands"), cbandsP = $("cbands"), ringsG = $("rings"), plumeG = $("plume"), waterG = $("water"), blobEl = $("blob"), focusEl = $("focus");
const elith = $("elith"), ecrust = $("ecrust"), etop = $("etop"), ebase = $("ebase"), wedgeG = $("wedge"), magmaPath = $("magmapath");
const marginEl = $("margin");
const coneEls = CONES.map((_, i) => svg.querySelector('[data-cone="' + i + '"]'));
const readout = document.querySelector("[data-readout]");
const clockEl = document.querySelector("[data-clock]"), rangeEl = document.querySelector("[data-rate]"), rateOut = document.querySelector("[data-rate-out]"), playEl = document.querySelector("[data-play]");
const storyTitle = document.querySelector("[data-stage-title]"), storyText = document.querySelector("[data-stage-text]");
const stepBtns = [...document.querySelectorAll("[data-step]")];
const still = matchMedia("(prefers-reduced-motion: reduce)");
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const KX = SURFACE.map(([x]) => x), Z1 = SURFACE.map(([, z]) => z), Z = Z1.slice();
const ROLE = KX.map((x) => (x >= C.TX - 12.5 && x <= C.TX + 17.5 ? 1 : x >= C.TX + 19.5 ? 2 : 0));
const zAt = (zs, x) => { for (let i = 1; i < KX.length; i++) if (x <= KX[i]) { const t = (x - KX[i-1]) / (KX[i] - KX[i-1]); return zs[i-1] + (zs[i] - zs[i-1]) * t; } return zs[zs.length-1]; };
const surfaceZ = (x) => zAt(Z, x);
const LINE0 = LINE.map((p) => p.slice());
const TI = LINE0.findIndex(([x]) => x >= C.TX - 1e-6);
const M0 = [0]; for (let i = 1; i < LINE0.length; i++) M0.push(M0[i-1] + Math.hypot(LINE0[i][0]-LINE0[i-1][0], LINE0[i][1]-LINE0[i-1][1]));
let M_ = [], NRM = [], TOTAL = 0;
function relayLine() {
  const dT = surfaceZ(C.TX) - zAt(Z1, C.TX);
  for (let i = 0; i < LINE0.length; i++) LINE[i][1] = i < TI ? surfaceZ(LINE0[i][0]) : LINE0[i][1] + dT * Math.max(0, 1 - (M0[i] - M0[TI]) / 15);
  M_ = [0]; for (let i = 1; i < LINE.length; i++) M_.push(M_[i-1] + Math.hypot(LINE[i][0]-LINE[i-1][0], LINE[i][1]-LINE[i-1][1]));
  TOTAL = M_[M_.length-1]; SURF_LEN = M_[TI];
  NRM = LINE.map((_, i) => { const a = LINE[Math.max(0, i - 1)], b = LINE[Math.min(LINE.length - 1, i + 1)]; const len = Math.hypot(b[0]-a[0], b[1]-a[1]) || 1; return [(b[1]-a[1]) / len, -(b[0]-a[0]) / len]; });
}
relayLine();
const thick = (m) => C.LITH_U * Math.sqrt(Math.min(1, Math.max(0, m) / 55));
const alongLine = (m) => { let i = 1; while (i < LINE.length - 1 && M_[i] < m) i++; const a = LINE[i-1], b = LINE[i]; const f = clamp((m - M_[i-1]) / (M_[i] - M_[i-1] || 1), 0, 1); const len = Math.hypot(b[0]-a[0], b[1]-a[1]) || 1; return { p: [a[0] + (b[0]-a[0]) * f, a[1] + (b[1]-a[1]) * f], n: [(b[1]-a[1]) / len, -(b[0]-a[0]) / len] }; };
const face = (x, z) => iso([x, C.Y1, z], P);
const fmt = (p) => p[0].toFixed(1) + " " + p[1].toFixed(1);
const DYKE_M = [0]; for (let i = 1; i < DYKE.length; i++) DYKE_M.push(DYKE_M[i-1] + Math.hypot(DYKE[i][0]-DYKE[i-1][0], DYKE[i][1]-DYKE[i-1][1]));
const alongDyke = (m) => { let i = 1; while (i < DYKE.length - 1 && DYKE_M[i] < m) i++; const a = DYKE[i-1], b = DYKE[i]; const f = clamp((m - DYKE_M[i-1]) / (DYKE_M[i] - DYKE_M[i-1] || 1), 0, 1); return [a[0] + (b[0]-a[0]) * f, a[1] + (b[1]-a[1]) * f]; };
const DYKE_LEN = DYKE_M[DYKE_M.length-1];
let MELT_L = 0; for (let m = SURF_LEN; m < TOTAL; m += 0.25) { if (alongLine(m).p[1] <= C.MELT_Z) { MELT_L = m - SURF_LEN; break; } }
const L_MAX = TOTAL - SURF_LEN;

const NS = "http://www.w3.org/2000/svg";
const pool = (g, n, r) => Array.from({ length: n }, () => { const c = document.createElementNS(NS, "circle"); c.setAttribute("r", r); c.setAttribute("opacity", "0"); g.appendChild(c); return c; });
const quakeDots = pool(quakesG, 16, 1.4), ringDots = pool(ringsG, 16, 1), magmaDots = pool(magmaG, 6, 0.9), puffDots = pool(plumeG, 18, 1), waterDots = pool(waterG, 14, 1.2);
const quakes = quakeDots.map(() => ({ life: 0, x: 0, y: 0 }));
const puffs = puffDots.map(() => ({ life: 0, x: 0, y: 0, r: 1, vx: 0 }));
const drops = waterDots.map(() => ({ life: 0, x: 0, z: 0 }));
const blobs = magmaDots.map((_, i) => ({ m: (i / magmaDots.length) * DYKE_LEN }));
let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

// the state of the whole system
let rate = C.RATE_START, target = rate, shift = 0, quakeClock = 0, visible = false, frame = 0, last = 0, playing = true;
let st = 0, stT = 0, L = 0, drawnL = -1, myr = 0, meltOn = 0, pathOn = 0, bigM = -1, feed = 0, nextEruption = 0;
const grow = CONES.map(() => 0);
const focus = { x: 0, y: 0, r: 10, on: 0 };

const craterOf = (i) => { const c = CONES[i], g = grow[i]; return [c.ox + (c.cx - c.ox) * g, c.oy + coneDy + (c.cy - c.oy) * g]; };
const erupt = (i, n) => { const [x, y] = craterOf(i); let k = 0; for (const f of puffs) { if (k >= n) break; if (f.life > 0) continue; f.life = 1 + k * 0.12; f.x = x + (rnd() - 0.5) * 2; f.y = y - 1; f.r = 0.9 + rnd() * 0.6; f.vx = (rnd() - 0.4) * 4; k++; } };

function plateTo(mEnd) {
  const top = [], bot = [], crust = [];
  for (let i = 0; i < LINE.length && M_[i] < mEnd; i++) { top.push([LINE[i], NRM[i], M_[i]]); }
  const e = alongLine(mEnd); top.push([e.p, e.n, mEnd]);
  const P1 = top.map(([p]) => face(p[0], p[1]));
  const B = top.map(([p, n, m]) => face(p[0] + n[0] * thick(m), p[1] + n[1] * thick(m)));
  const Cr = top.map(([p, n, m]) => { const t = Math.min(C.CRUST_U, thick(m) + 0.6); return face(p[0] + n[0] * t, p[1] + n[1] * t); });
  const line = (pts) => "M" + pts.map(fmt).join("L");
  elith.setAttribute("d", line(P1) + "L" + B.slice().reverse().map(fmt).join("L") + "Z");
  ecrust.setAttribute("d", line(P1) + "L" + Cr.slice().reverse().map(fmt).join("L") + "Z");
  etop.setAttribute("d", line(P1));
  const sb = []; for (let i = top.length - 1; i >= 0 && top[i][2] > SURF_LEN - 2; i--) sb.push(B[i]);
  ebase.setAttribute("d", sb.length > 1 ? line(sb) : "");
}
const surfPts = (x0, x1) => {
  const lo = Math.min(x0, x1), hi = Math.max(x0, x1);
  const xs = [...new Set([lo, ...KX.filter((x) => x > lo && x < hi), ...Array.from({ length: Math.ceil((hi - lo) * 2) }, (_, i) => lo + i * 0.5).filter((x) => x > lo && x < hi), hi])].sort((a, b) => a - b);
  if (x0 > x1) xs.reverse();
  return xs.map((x) => [x, surfaceZ(x)]);
};
const fpath = (pts, closed) => "M" + pts.map(([x, z]) => fmt(face(x, z))).join("L") + (closed ? "Z" : "");
const topEl = $("top"), breaksEl = $("breaks"), backEl = $("backedge"), clipEl = svg.querySelector('[data-part="clip"]'), outlineEl = $("outline");
const dynEls = DYN.map((d) => [d, $(d.part)]);
let fT = 1, fA = 1, coneDy = 0;
function relief(nT, nA) {
  if (Math.abs(nT - fT) < 0.004 && Math.abs(nA - fA) < 0.004) return;
  fT = nT; fA = nA;
  for (let i = 0; i < Z.length; i++) { const f = ROLE[i] === 1 ? fT : ROLE[i] === 2 ? fA : 1; Z[i] = S0[i] + (Z1[i] - S0[i]) * f; }
  relayLine();
  let html = "";
  for (let i = 1; i < KX.length; i++) {
    const xa = KX[i-1], xb = KX[i], za = Z[i-1], zb = Z[i], slope = (zb - za) / (xb - xa);
    const q = [iso([xa, C.Y0, za], P), iso([xb, C.Y0, zb], P), iso([xb, C.Y1, zb], P), iso([xa, C.Y1, za], P)];
    const cls = Math.abs(slope) < 0.05 ? 'class="iso-top"' : slope > 0 ? 'class="iso-shade" data-shade="3"' : 'class="iso-top pb-lee"';
    const d = 'M' + q.map(fmt).join("L") + 'Z', xm = (xa + xb) / 2;
    const kind = xm >= C.COAST_X ? "land" : xm >= C.TX + 1 ? "acc" : "floor";
    const sh = Math.abs(slope) < 0.05 ? "" : slope > 0 ? ' data-sh="up"' : ' data-sh="lee"';
    html += '<path ' + cls + ' d="' + d + '"/><path class="pb-tx pb-tt-' + kind + '"' + sh + ' d="' + d + '"/>';
  }
  topEl.innerHTML = html;
  breaksEl.setAttribute("d", KX.slice(1, -1).map((x, i) => "M" + fmt(iso([x, C.Y0, Z[i + 1]], P)) + "L" + fmt(iso([x, C.Y1, Z[i + 1]], P))).join(""));
  backEl.setAttribute("d", "M" + surfPts(C.X0, C.X1).map(([x, z]) => fmt(iso([x, C.Y0, z], P))).join("L"));
  for (const [d, el] of dynEls) if (el) el.setAttribute("d", fpath([...d.head, ...surfPts(d.x0, d.x1), ...d.tail], true));
  const out = fpath([[C.X0, C.ZB], ...surfPts(C.X0, C.X1), [C.X1, C.ZB]], true);
  clipEl.setAttribute("d", out); outlineEl.setAttribute("d", out);
  coneDy = face(C.ARC_X, surfaceZ(C.ARC_X))[1] - face(C.ARC_X, zAt(Z1, C.ARC_X))[1];
  drawnL = -1;
}
const bandTop = (x0, x1) => { const xs = [x0]; for (let x = Math.ceil(x0 * 2) / 2; x < x1; x += 0.5) if (x > x0) xs.push(x); xs.push(x1); return "M" + xs.map((x) => fmt(iso([x, C.Y0, surfaceZ(x)], P))).join("L") + "L" + xs.reverse().map((x) => fmt(iso([x, C.Y1, surfaceZ(x)], P))).join("L") + "Z"; };
const bandSlab = (m0, m1) => { const ms = [m0]; for (let m = Math.ceil(m0 * 2) / 2; m < m1; m += 0.5) if (m > m0) ms.push(m); ms.push(m1); const top = ms.map((m) => alongLine(m)); return "M" + top.map(({ p }) => fmt(face(p[0], p[1]))).join("L") + "L" + top.reverse().map(({ p, n }) => fmt(face(p[0] + n[0] * C.CRUST_U, p[1] + n[1] * C.CRUST_U))).join("L") + "Z"; };

function setStage(i) {
  if (i === st && storyTitle.textContent === STAGES[i].title) return;
  st = i; stT = 0;
  storyTitle.textContent = STAGES[i].title;
  storyText.textContent = STAGES[i].text;
  stepBtns.forEach((b, k) => { if (k === i) b.setAttribute("aria-current", "step"); else b.removeAttribute("aria-current"); if (k < i) b.setAttribute("data-done", ""); else b.removeAttribute("data-done"); });
}
function goTo(i) {
  const pre = [0, 0, MELT_L, MELT_L + 5, MELT_L + 12, L_MAX * 0.92][i];
  L = pre; meltOn = i >= 2 ? (i === 2 ? 0 : 1) : 0; pathOn = i >= 4 ? 1 : 0; bigM = i === 3 ? 0 : -1;
  grow.fill(i >= 5 ? 1 : 0); feed = 0; nextEruption = 0;
  myr = 6 * C.MYR_PER_SECOND * (i > 0 ? 1 : 0) + (L * C.KM_PER_UNIT) / (rate * 10);
  drops.forEach((q) => (q.life = 0)); puffs.forEach((q) => (q.life = 0));
  setStage(i); stT = 0;
  draw(); run();
}

function draw() {
  relief(smooth(L / 15), clamp(0.3 * pathOn + 0.7 * grow.reduce((a, b) => a + b, 0) / grow.length, 0, 1));
  if (Math.abs(L - drawnL) > 0.04) { plateTo(SURF_LEN + L); drawnL = L; }
  const mEnd = SURF_LEN + L;
  // seafloor stripes and polarity bands, fixed to the rock and carried with it
  const phase = ((shift % STRIPE) + STRIPE) % STRIPE;
  const k = (C.TRENCH_X - C.RIDGE_X) / SURF_LEN;
  let top = "", slab = "", bands = "", cb = "";
  for (let m = phase; m < mEnd; m += STRIPE) {
    if (m < SURF_LEN) {
      const x = C.RIDGE_X + m * k, z = surfaceZ(x);
      top += "M" + fmt(iso([x, C.Y0, z], P)) + "L" + fmt(iso([x, C.Y1, z], P));
      const xw = C.RIDGE_X - m * k;
      if (xw > C.X0) { const zw = surfaceZ(xw); top += "M" + fmt(iso([xw, C.Y0, zw], P)) + "L" + fmt(iso([xw, C.Y1, zw], P)); }
    } else {
      const { p, n } = alongLine(m);
      if (p[1] < C.ZB) break;
      slab += "M" + fmt(face(p[0], p[1])) + "L" + fmt(face(p[0] + n[0] * C.CRUST_U, p[1] + n[1] * C.CRUST_U));
    }
  }
  const base = Math.floor(shift / STRIPE);
  let j = 0;
  for (let m0 = phase - STRIPE; m0 < mEnd; m0 += STRIPE, j++) {
    if (((j - base) % 2 + 2) % 2) continue;
    const a0 = Math.max(0, m0), a1 = Math.min(mEnd, m0 + STRIPE);
    if (a1 <= a0) continue;
    const s0 = Math.min(a0, SURF_LEN), s1 = Math.min(a1, SURF_LEN);
    if (s1 > s0) { bands += bandTop(C.RIDGE_X + s0 * k, C.RIDGE_X + s1 * k); const w0 = Math.max(C.X0, C.RIDGE_X - s1 * k), w1 = C.RIDGE_X - s0 * k; if (w1 > w0) bands += bandTop(w0, w1); }
    const l0 = Math.max(a0, SURF_LEN);
    if (a1 > l0 && alongLine(l0).p[1] > C.ZB) cb += bandSlab(l0, a1);
  }
  stripes.setAttribute("d", top); marks.setAttribute("d", slab); bandsP.setAttribute("d", bands); cbandsP.setAttribute("d", cb);
  // accretionary wedge grows with the amount of plate consumed
  const w = smooth(L / 30);
  wedgeG.setAttribute("opacity", w.toFixed(2));
  wedgeG.setAttribute("transform", "translate(" + wedgeG.dataset.ox + " " + wedgeG.dataset.oy + ") scale(" + Math.max(0.001, w).toFixed(3) + ") translate(" + -wedgeG.dataset.ox + " " + -wedgeG.dataset.oy + ")");
  // volcanoes grow from nothing
  coneEls.forEach((el, i) => { const g = grow[i]; const c = CONES[i]; el.setAttribute("opacity", g > 0.01 ? "1" : "0"); el.setAttribute("transform", "translate(" + c.ox + " " + (c.oy + coneDy).toFixed(1) + ") scale(" + Math.max(0.001, g).toFixed(3) + ") translate(" + -c.ox + " " + -c.oy + ")"); });
  marginEl.setAttribute("opacity", (1 - smooth(L / 12)).toFixed(2));
  melt.setAttribute("opacity", meltOn.toFixed(2));
  magmaPath.setAttribute("opacity", pathOn.toFixed(2));
  blobs.forEach((b, i) => { const p = face(...alongDyke(b.m)); const d = magmaDots[i]; d.setAttribute("cx", p[0].toFixed(1)); d.setAttribute("cy", p[1].toFixed(1)); const f = b.m / DYKE_LEN; d.setAttribute("opacity", (Math.min(1, f * 6, (1 - f) * 6) * 0.8 * feed).toFixed(2)); });
  if (bigM >= 0) { const bp = face(...alongDyke(bigM)); blobEl.setAttribute("cx", bp[0].toFixed(1)); blobEl.setAttribute("cy", bp[1].toFixed(1)); blobEl.setAttribute("r", (4.2 - 1.4 * bigM / DYKE_LEN + 0.5 * Math.sin(performance.now() / 120)).toFixed(2)); } else blobEl.setAttribute("r", "0");
  quakes.forEach((q, i) => { const d = quakeDots[i], r = ringDots[i]; if (q.life > 0) { d.setAttribute("cx", q.x.toFixed(1)); d.setAttribute("cy", q.y.toFixed(1)); d.setAttribute("opacity", Math.min(1, q.life * 1.6).toFixed(2)); d.setAttribute("r", (1 + (1 - q.life) * 2.4).toFixed(2)); r.setAttribute("cx", q.x.toFixed(1)); r.setAttribute("cy", q.y.toFixed(1)); r.setAttribute("r", (1.5 + (1 - q.life) * 9).toFixed(2)); r.setAttribute("opacity", (q.life * 0.8).toFixed(2)); } else { d.setAttribute("opacity", "0"); r.setAttribute("opacity", "0"); } });
  puffs.forEach((q, i) => { const d = puffDots[i]; if (q.life > 0 && q.life <= 1) { d.setAttribute("cx", q.x.toFixed(1)); d.setAttribute("cy", q.y.toFixed(1)); d.setAttribute("r", q.r.toFixed(2)); d.setAttribute("opacity", Math.min(0.85, q.life).toFixed(2)); if (q.life > 0.75) d.setAttribute("data-hot", ""); else d.removeAttribute("data-hot"); } else d.setAttribute("opacity", "0"); });
  drops.forEach((q, i) => { const d = waterDots[i]; if (q.life > 0) { const s = face(q.x, q.z); d.setAttribute("cx", s[0].toFixed(1)); d.setAttribute("cy", s[1].toFixed(1)); d.setAttribute("opacity", Math.min(1, q.life * 2).toFixed(2)); } else d.setAttribute("opacity", "0"); });
  focusEl.setAttribute("cx", focus.x.toFixed(1)); focusEl.setAttribute("cy", focus.y.toFixed(1)); focusEl.setAttribute("r", Math.max(0, focus.r * focus.on).toFixed(1)); focusEl.setAttribute("opacity", (0.85 * focus.on).toFixed(2));
  const a = C.RATE_FROM + ((rate - C.RATE_MIN) / (C.RATE_MAX - C.RATE_MIN)) * C.RATE_SPAN;
  pointer.setAttribute("d", lineOnTop([C.DIAL[0], C.DIAL[1]], [C.DIAL[0] + Math.sin(a) * (C.KNOB_R - 0.5), C.DIAL[1] - Math.cos(a) * (C.KNOB_R - 0.5)], C.KNOB_TOP, P));
  const depth = Math.max(0, Math.round(-alongLine(Math.min(mEnd, TOTAL)).p[1] * C.KM_PER_UNIT));
  const n = grow.filter((g) => g > 0.5).length;
  const ct = "זמן: " + myr.toFixed(1) + " מיליון שנה · אורך הלוח השוקע: " + Math.round(L * C.KM_PER_UNIT) + " ק״מ · עומק הקצה: " + (L > 0 ? depth : 0) + " ק״מ · הרי געש: " + n;
  if (clockEl.textContent !== ct) clockEl.textContent = ct;
  const r = Math.round(rate * 2) / 2;
  const ro = r.toLocaleString("he-IL") + " ס״מ/שנה"; if (rateOut.textContent !== ro) rateOut.textContent = ro;
  if (document.activeElement !== rangeEl) rangeEl.value = String(r);
  const text = "קצב " + r.toLocaleString("he-IL") + " ס״מ לשנה · " + Math.round(r * 10) + " ק״מ במיליון שנה";
  if (readout.textContent !== text) readout.textContent = text;
  stage.setAttribute("aria-valuenow", String(r)); stage.setAttribute("aria-valuetext", text);
}

function tick(now) {
  const dt = last ? Math.min((now - last) / 1000, 1 / 30) : 1 / 60;
  last = now;
  rate += (target - rate) * (1 - Math.exp(-dt / 0.35));
  if (playing) step(dt);
  draw();
  frame = visible ? requestAnimationFrame(tick) : 0;
}
function step(dt) {
  const speed = (rate * 10 * C.MYR_PER_SECOND) / C.KM_PER_UNIT; // units per second
  stT += dt; myr += dt * C.MYR_PER_SECOND;
  shift += speed * dt;
  if (st >= 1) L = Math.min(L_MAX, L + speed * dt);
  // stage progression, driven by what has happened
  if (st === 0 && stT > 6) setStage(1);
  else if (st === 1 && L >= MELT_L) setStage(2);
  else if (st === 2) { meltOn = Math.min(1, meltOn + dt / 1.5); if (stT > 3.5) { setStage(3); bigM = 0; } }
  else if (st === 3) { pathOn = Math.min(1, pathOn + dt / 0.8); if (bigM >= 0) { bigM += dt * 5; if (bigM >= DYKE_LEN) { bigM = -1; setStage(4); } } }
  else if (st === 4) {
    feed = Math.min(1, feed + dt);
    const g = stT / 1.8; // one volcano every 1.8 s
    GROW_ORDER.forEach((c, k) => { const was = grow[c]; grow[c] = smooth(g - k); if (was === 0 && grow[c] > 0) erupt(c, 6); });
    if (g > GROW_ORDER.length + 0.5) setStage(5);
  } else if (st === 5) {
    feed = 1;
    nextEruption -= dt;
    if (nextEruption <= 0) { erupt(GROW_ORDER[Math.floor(rnd() * GROW_ORDER.length)], 5); nextEruption = 1.2 + rnd() * 1.6; }
    if (stT > 16) goTo(0);
  }
  // focus ring
  const want = STAGE_FOCUS[st] || (st === 4 ? craterOf(GROW_ORDER[Math.min(GROW_ORDER.length - 1, Math.floor(stT / 1.8))]) : null);
  const ease = 1 - Math.exp(-dt / 0.3);
  if (want) { focus.x += (want[0] - focus.x) * ease; focus.y += (want[1] - focus.y) * ease; focus.r += ([12, 14, 12, 14, 9, 0][st] - focus.r) * ease; focus.on += (1 - focus.on) * ease; }
  else focus.on += (0 - focus.on) * ease;
  // earthquakes along the part of the slab that exists
  if (L > 2) {
    quakeClock += dt * rate * (st === 1 ? 0.45 : 0.25);
    while (quakeClock > 1) {
      quakeClock -= 1;
      const free = quakes.find((q) => q.life <= 0);
      if (!free) continue;
      const m = SURF_LEN + 1 + Math.pow(rnd(), 1.6) * Math.max(0.5, L - 2);
      const { p, n } = alongLine(m);
      if (p[1] > C.ZB + 1) { const off = -1 + rnd() * 3.2; const s = face(p[0] + n[0] * off, p[1] + n[1] * off); free.x = s[0]; free.y = s[1]; free.life = 1; }
    }
  }
  quakes.forEach((q) => { q.life -= dt / 0.9; });
  // water released from the slab tip region into the mantle wedge
  if (st >= 2 && rnd() < dt * (st === 2 ? 9 : 3)) { const f = drops.find((q) => q.life <= 0); if (f) { const { p } = alongLine(SURF_LEN + MELT_L - rnd() * 6); f.x = p[0] + 0.5; f.z = p[1] + 0.5; f.life = 1; } }
  drops.forEach((q) => { if (q.life > 0) { q.life -= dt / 1.4; q.z += dt * 3.2; q.x -= dt * 0.8; } });
  blobs.forEach((b) => { b.m += dt * 5; if (b.m > DYKE_LEN) b.m -= DYKE_LEN; });
  puffs.forEach((q) => { if (q.life > 0) { q.life -= dt / 2.4; if (q.life <= 1) { q.y -= dt * 9; q.x += q.vx * dt; q.r += dt * 3.4; } } });
}
const run = () => { if (!frame && visible) { last = 0; frame = requestAnimationFrame(tick); } };
const steer = (next) => { target = clamp(next, C.RATE_MIN, C.RATE_MAX); if (still.matches) rate = target; run(); };
new IntersectionObserver((entries) => { visible = entries[entries.length - 1].isIntersecting; if (visible) run(); }, { rootMargin: "120px 0px" }).observe(stage);
stage.addEventListener("keydown", (event) => {
  const k = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[event.key];
  if (event.key === "Home") steer(C.RATE_MIN); else if (event.key === "End") steer(C.RATE_MAX); else if (k) steer(Math.round(target) + k); else return;
  event.preventDefault();
});
rangeEl.addEventListener("input", () => steer(Number(rangeEl.value)));
playEl.addEventListener("click", () => { playing = !playing; playEl.textContent = playing ? "השהיה" : "הפעלה"; playEl.setAttribute("aria-pressed", String(!playing)); run(); });
stepBtns.forEach((b, i) => b.addEventListener("click", () => goTo(i)));
document.querySelector("[data-prev]").addEventListener("click", () => goTo(Math.max(0, st - 1)));
document.querySelector("[data-next]").addEventListener("click", () => goTo((st + 1) % STAGES.length));
const isoEl = svg.closest(".iso") || document.querySelector(".iso"), texBtn = document.querySelector("[data-tex-toggle]");
isoEl.setAttribute("data-tex", "");
texBtn.addEventListener("click", () => { const on = !isoEl.hasAttribute("data-tex"); isoEl.toggleAttribute("data-tex", on); texBtn.setAttribute("aria-pressed", String(on)); });
if (still.matches) { playing = false; playEl.textContent = "הפעלה"; goTo(5); } else goTo(0);
`;

const body = `<style>${PAGE_EXTRA_CSS}</style>` + k.plateHtml({
  fig: "איור 1",
  title: "גבול לוחות מתכנס: אוקייני מתחת ליבשתי",
  hint: "עקבו אחרי הנקודה הלבנה",
  readout: "",
  keys: [
    { mark: "lit", label: "הקרום האוקייני והסימנים עליו: נוצרים ברכס, נעים אל התעלה ושוקעים" },
    { mark: "raised", label: "ליתוספרה: אוקיינית משמאל (מתעבה ככל שהיא מתרחקת מהרכס), יבשתית מימין" },
    { mark: "red", label: "התכה בטריז המעטפת, מאגמה עולה, וקשת הרי הגעש מעל" },
    { mark: "dotted", label: "מוקדי רעידות אדמה לאורך הלוח השוקע (אזור ואדאטי–בניוף)" },
    { mark: "blue", label: "האוקיינוס, עד קו החוף" },
  ],
  caption:
    `לוח אוקייני כבד וקר שוקע בתעלה מתחת ללוח יבשתי קל ממנו (הפחתה). בעומק של כ-${M.MELT_DEPTH_KM} ק״מ משתחררים מים מהלוח השוקע ומורידים את טמפרטורת ההתכה של המעטפת שמעליו. המאגמה שנוצרת עולה ומזינה שרשרת הרי געש כ-${M.ARC_GAP_KM} ק״מ מהתעלה. בשולי התעלה נגרדים משקעים ונערמים לפריזמת סחיפה, ולאורך הלוח השוקע מתרחשות רעידות אדמה, עד עומק של כ-700 ק״מ. לוחות מתכנסים בקצב של 2 עד 10 ס״מ בשנה. החתך בקנה מידה אמיתי (משנת 1 = 4 ק״מ), התבליט מעל פני השטח מוגזם פי ${M.RELIEF}, ושנייה אחת באנימציה היא 400,000 שנה.`,
  body: `<div class="pb-story" aria-live="polite"><div class="pb-steps" role="group" aria-label="שלבי התהליך">${STAGES.map((_, i) => `<button type="button" data-step="${i}" aria-label="${STAGES[i].title}">${i + 1}</button>`).join("")}</div><h3 data-stage-title>${STAGES[0].title}</h3><p data-stage-text>${STAGES[0].text}</p></div><div class="iso-stage" tabindex="0" role="slider" aria-label="קצב התכנסות הלוחות: חיצים משנים את הקצב" aria-valuemin="${M.RATE_MIN}" aria-valuemax="${M.RATE_MAX}" aria-valuenow="${M.RATE_START}">${svg}</div><div class="pb-controls"><button type="button" data-prev aria-label="השלב הקודם">→ הקודם</button><button type="button" data-play aria-pressed="false">השהיה</button><button type="button" data-next aria-label="השלב הבא">הבא ←</button><button type="button" data-tex-toggle aria-pressed="true">מרקם ריאליסטי</button><label>קצב התכנסות <input type="range" data-rate min="${M.RATE_MIN}" max="${M.RATE_MAX}" step="0.5" value="${M.RATE_START}" aria-label="קצב התכנסות בסנטימטרים לשנה"><output data-rate-out>${M.RATE_START} ס״מ/שנה</output></label><span class="pb-clock" data-clock aria-live="off"></span></div>`,
});

const out = theme === "light" ? "index-light.html" : "index.html";
const html = k
  .pageHtml({ title: "גבול לוחות מתכנס", theme, body, script: kitScript() + live, width: 720 })
  .replace('<html lang="en">', '<html lang="he">');
writeFileSync(join(HERE, out), html);
console.log("wrote", out, "arc gap", M.ARC_GAP_KM, "km; slab to melt", M.SLAB_TO_MELT_KM, "km");
