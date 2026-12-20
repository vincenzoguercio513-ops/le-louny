/* Le Louny : montage des plats en 3D (carte.html)
   Chargé à la demande au premier clic sur un plat. Construit avec three.js.
   Chaque plat est une suite d'étapes ; chaque étape pose ses éléments
   avec une animation (chute, nappage, saupoudrage, apparition). */
import {
  WebGLRenderer, Scene, PerspectiveCamera, HemisphereLight, DirectionalLight,
  Group, Mesh, MeshStandardMaterial, ShadowMaterial, Sprite, SpriteMaterial, CanvasTexture, LineBasicMaterial, LineSegments, LineLoop,
  EdgesGeometry, BufferGeometry, Float32BufferAttribute,
  LatheGeometry, CylinderGeometry, SphereGeometry, TorusGeometry, BoxGeometry, PlaneGeometry,
  CapsuleGeometry, ExtrudeGeometry, ShapeGeometry, Shape, Vector2, Vector3, Color,
  DoubleSide, VSMShadowMap, MeshPhysicalMaterial, PMREMGenerator, RepeatWrapping, SRGBColorSpace, ACESFilmicToneMapping, MathUtils
} from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

/* ------------------------------------------------------------------ outils */
const CHALK = 0xf2eee6;
const lineMat = new LineBasicMaterial({ color: CHALK, transparent: true, opacity: 0.28 });

function rng(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
let R = rng(1);
const rnd = (a, b) => a + (b - a) * R();

function hash3(x, y, z, s) {
  const v = Math.sin(Math.round(x * 997) * 12.9898 + Math.round(y * 997) * 78.233 + Math.round(z * 997) * 37.719 + s * 3.1) * 43758.5453;
  return (v - Math.floor(v)) * 2 - 1;
}
/* Déforme une géométrie pour un aspect fait main (les sommets confondus restent soudés). */
function noisy(geo, amp, seed = 1, only) {
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    if (only && !only(x, y, z)) continue;
    p.setXYZ(i, x + hash3(x, y, z, seed) * amp, y + hash3(y, z, x, seed + 1) * amp, z + hash3(z, x, y, seed + 2) * amp);
  }
  geo.computeVertexNormals();
  return geo;
}
/* Matières dessinées : chaque couleur d'ingrédient reçoit un grain (croûte, mie,
   gratiné, riz, fibres de viande…) peint dans un canevas, servant de couleur et de relief. */
const TEX = {}, texCache = {};
const GLOSS = {};
function paint(kind, hex) {
  const key = kind + hex;
  if (texCache[key]) return texCache[key];
  const N = 256, c = document.createElement("canvas"); c.width = c.height = N;
  const x = c.getContext("2d"), rr = rng(hex % 9973 + kind.length);
  const base = new Color(hex), css = col => "#" + col.getHexString();
  const dark = base.clone().multiplyScalar(0.55), deep = base.clone().multiplyScalar(0.35), light = base.clone().lerp(new Color(0xffffff), 0.35);
  x.fillStyle = css(base); x.fillRect(0, 0, N, N);
  const around = (px, py, rad, fn) => { for (const ox of [-N, 0, N]) for (const oy of [-N, 0, N]) if (px + ox > -rad && px + ox < N + rad && py + oy > -rad && py + oy < N + rad) fn(px + ox, py + oy); };
  const dot = (col, a, r0, r1, n) => {
    for (let i = 0; i < n; i++) {
      const px = rr() * N, py = rr() * N, rad = r0 + (r1 - r0) * rr(), al = a * (0.4 + 0.6 * rr());
      around(px, py, rad, (X, Y) => {
        const g = x.createRadialGradient(X, Y, 0, X, Y, rad);
        g.addColorStop(0, `rgba(${Math.round(col.r * 255)},${Math.round(col.g * 255)},${Math.round(col.b * 255)},${al})`);
        g.addColorStop(1, `rgba(${Math.round(col.r * 255)},${Math.round(col.g * 255)},${Math.round(col.b * 255)},0)`);
        x.fillStyle = g; x.beginPath(); x.arc(X, Y, rad, 0, Math.PI * 2); x.fill();
      });
    }
  };
  if (kind === "grill") {
    dot(deep, 0.5, 14, 40, 40); dot(dark, 0.4, 2, 6, 200); dot(light, 0.25, 1, 3, 100);
    x.save(); x.rotate(Math.PI / 4); x.strokeStyle = "#1e0f08"; x.lineCap = "round";
    for (let k = -8; k < 8; k++) { x.globalAlpha = 0.85; x.lineWidth = 7; x.beginPath(); x.moveTo(k * 45.25, -400); x.lineTo(k * 45.25, 400); x.stroke(); x.globalAlpha = 0.3; x.lineWidth = 14; x.stroke(); }
    x.restore(); x.globalAlpha = 1;
  } else if (kind === "crust") { dot(dark, 0.35, 10, 30, 40); dot(deep, 0.35, 1.5, 5, 260); dot(light, 0.4, 1, 4, 160); }
  else if (kind === "sear") { dot(deep, 0.55, 14, 40, 45); dot(dark, 0.4, 2, 6, 200); dot(light, 0.25, 1, 3, 120); }
  else if (kind === "crumb") { dot(light, 0.4, 6, 20, 40); dot(dark, 0.45, 1, 3.5, 520); }
  else if (kind === "gratin") { dot(new Color(0xa0581a), 0.75, 6, 26, 55); dot(new Color(0x6e3a12), 0.5, 2, 6, 90); dot(light, 0.45, 1, 4, 200); }
  else if (kind === "grain") {
    for (let i = 0; i < 520; i++) {
      const px = rr() * N, py = rr() * N, a = rr() * Math.PI, col = rr() < 0.5 ? light : dark;
      around(px, py, 8, (X, Y) => { x.save(); x.translate(X, Y); x.rotate(a); x.fillStyle = css(col); x.globalAlpha = 0.55 + 0.4 * rr(); x.beginPath(); x.ellipse(0, 0, 6.5, 2.6, 0, 0, Math.PI * 2); x.fill(); x.restore(); });
    }
    x.globalAlpha = 1;
  } else if (kind === "fiber") {
    for (let i = 0; i < 170; i++) {
      const y0 = rr() * N, col = rr() < 0.55 ? dark : light; x.strokeStyle = css(col); x.globalAlpha = 0.18 + 0.25 * rr(); x.lineWidth = 1 + rr() * 2.5;
      x.beginPath(); for (let k = 0; k <= 16; k++) { const X = k * N / 16, Y = y0 + Math.sin(k * 0.8 + i) * 3; if (k) x.lineTo(X, Y); else x.moveTo(X, Y); } x.stroke();
    }
    x.globalAlpha = 1; dot(deep, 0.3, 10, 30, 14);
  } else { dot(dark, 0.22, 1, 3, 380); dot(light, 0.3, 4, 14, 50); }
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace; t.wrapS = t.wrapT = RepeatWrapping; t.anisotropy = 4;
  const bump = new CanvasTexture(c); bump.wrapS = bump.wrapT = RepeatWrapping;
  if (kind === "grill") { t.repeat.set(0.45, 0.45); bump.repeat.set(0.45, 0.45); }
  texCache[key] = { map: t, bump };
  return texCache[key];
}
function mat(color, o = {}) {
  const kind = o.tex || TEX[color];
  const opts = Object.assign({ color, roughness: 0.62, metalness: 0, flatShading: false }, o);
  delete opts.tex;
  if (GLOSS[color] && !o.tex) return new MeshPhysicalMaterial(Object.assign(opts, { roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.08 }));
  if (kind) {
    const k = paint(kind, color);
    Object.assign(opts, { color: 0xffffff, map: k.map, bumpMap: k.bump, bumpScale: kind === "grain" || kind === "crumb" ? 2.2 : 1.4 });
  }
  return new MeshStandardMaterial(opts);
}
/* Mesh avec ombres et, si demandé, contour « craie » sur les arêtes vives. */
function mesh(geo, material, { edges = false, angle = 28, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1 } = {}) {
  const m = new Mesh(geo, material);
  m.castShadow = true; m.receiveShadow = true;
  if (edges && geo.type === "LatheGeometry") m.add(new LineSegments(new EdgesGeometry(geo, angle), lineMat));
  m.position.set(x, y, z); m.rotation.set(rx, ry, rz);
  if (typeof s === "number") m.scale.setScalar(s); else m.scale.set(s[0], s[1], s[2]);
  return m;
}
const lathe = (pts, seg = 56) => new LatheGeometry(pts.map(([x, y]) => new Vector2(x, y)), seg);
function roundedBox(w, h, d, r = 0.06) {
  const s = new Shape(), x = -w / 2, y = -h / 2;
  r = Math.min(r, w / 2 - 0.001, h / 2 - 0.001);
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  const b = Math.min(0.04, d / 4);
  const g = new ExtrudeGeometry(s, { depth: d - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 2, curveSegments: 4 });
  g.translate(0, 0, -(d - 2 * b) / 2);
  return g;
}
/* Galette aplatie à la forme libre (steak, filet…), posée à plat. */
function slab(points, thick, bevel = 0.06, smooth = false) {
  const v = points.map(([x, y]) => new Vector2(x, y));
  let s;
  if (smooth) { s = new Shape(); s.moveTo(v[0].x, v[0].y); s.splineThru(v.slice(1).concat([v[0]])); }
  else s = new Shape(v);
  const g = new ExtrudeGeometry(s, { depth: thick, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: smooth ? 64 : 6, steps: 1 });
  g.rotateX(-Math.PI / 2);
  return g;
}
function blob(r, sy = 1, amp = 0.05, seed = 1, detail = 18) {
  const g = new SphereGeometry(r, detail, Math.round(detail * 0.7));
  g.scale(1, sy, 1);
  return noisy(g, amp, seed);
}
function leafGeo(len, wid, curl = 0.25, seed = 1) {
  const s = new Shape();
  s.moveTo(0, 0);
  s.bezierCurveTo(wid, len * 0.25, wid * 0.8, len * 0.8, 0, len);
  s.bezierCurveTo(-wid * 0.8, len * 0.8, -wid, len * 0.25, 0, 0);
  const g = new ShapeGeometry(s, 8);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i);
    p.setZ(i, curl * (x * x) / (wid * wid) * wid + Math.sin(y * 6 + seed) * 0.04);
  }
  g.rotateX(-Math.PI / 2);
  g.computeVertexNormals();
  return g;
}
/* Petits éléments posés en tas ou dispersés : renvoie un tableau de pièces. */
function scatter(n, make, area, yBase, seed) {
  const r0 = R; R = rng(seed);
  const out = [];
  for (let i = 0; i < n; i++) {
    let x, z;
    if (area.r) { const a = rnd(0, Math.PI * 2), d = Math.sqrt(R()) * area.r; x = (area.x || 0) + Math.cos(a) * d; z = (area.z || 0) + Math.sin(a) * d; }
    else { x = rnd(area.x0, area.x1); z = rnd(area.z0, area.z1); }
    const y = typeof yBase === "function" ? yBase(x, z) : yBase;
    out.push(make(x, y, z, i));
  }
  R = r0;
  return out;
}

/* ------------------------------------------------------------------ vaisselle */
const PORC = new MeshPhysicalMaterial({ color: 0xf6f1e8, side: DoubleSide, roughness: 0.3, clearcoat: 0.9, clearcoatRoughness: 0.12 });
function plate() { // dessus à y = 0.13
  return mesh(lathe([[0, 0], [1.4, 0], [1.5, 0.05], [2.25, 0.22], [2.35, 0.28], [2.27, 0.29], [1.5, 0.13], [0, 0.13]]), PORC, { edges: true, angle: 20 });
}
function deepPlate() { // fond à y = 0.2
  return mesh(lathe([[0, 0], [0.9, 0], [1.0, 0.05], [1.45, 0.36], [2.2, 0.48], [2.27, 0.54], [2.17, 0.54], [1.42, 0.44], [0.95, 0.2], [0, 0.2]]), PORC, { edges: true, angle: 20 });
}
function soupBowl() { // fond à y = 0.2, bord à 1.1
  const g = new Group();
  g.add(mesh(lathe([[0, 0], [0.7, 0], [0.76, 0.05], [1.2, 0.55], [1.38, 1.05], [1.45, 1.1], [1.36, 1.12], [1.26, 1.0], [1.1, 0.58], [0.66, 0.2], [0, 0.2]]), PORC, { edges: true, angle: 20 }));
  for (const sx of [-1, 1]) g.add(mesh(new TorusGeometry(0.2, 0.07, 8, 16, Math.PI), PORC, { x: sx * 1.42, y: 0.95, ry: sx > 0 ? 0 : Math.PI, rx: Math.PI / 2 }));
  return g;
}
function saladBowl() { // fond à y = 0.25
  return mesh(lathe([[0, 0], [0.9, 0], [1.0, 0.06], [1.75, 0.8], [2.05, 1.25], [1.95, 1.27], [1.62, 0.82], [0.92, 0.25], [0, 0.25]]), new MeshPhysicalMaterial({ color: 0xece3d4, side: DoubleSide, roughness: 0.3, clearcoat: 0.9, clearcoatRoughness: 0.12 }), { edges: true, angle: 20 });
}
function cocotte() { // fond à y = 0.16, bord à 1
  const red = new MeshPhysicalMaterial({ color: 0x7b1e2a, side: DoubleSide, roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.1 });
  const g = new Group();
  g.add(mesh(lathe([[0, 0], [1.42, 0], [1.5, 0.08], [1.5, 1.0], [1.38, 1.0], [1.38, 0.16], [0, 0.16]]), red, { edges: true, angle: 20 }));
  for (const sx of [-1, 1]) g.add(mesh(roundedBox(0.4, 0.14, 0.6, 0.06), red, { x: sx * 1.62, y: 0.82 }));
  return g;
}
function cupAndSaucer() { // fond de la tasse à y = 0.3, bord à 1.55
  const g = new Group();
  const s = plate(); s.scale.set(0.7, 0.8, 0.7); g.add(s);
  const cup = lathe([[0, 0.1], [0.55, 0.1], [0.62, 0.16], [0.92, 0.85], [1.0, 1.55], [0.92, 1.56], [0.85, 0.86], [0.54, 0.3], [0, 0.3]]);
  g.add(mesh(cup, PORC, { edges: true, angle: 20 }));
  g.add(mesh(new TorusGeometry(0.3, 0.07, 8, 20, Math.PI * 1.2), PORC, { x: 1.02, y: 1.0, rz: -Math.PI * 0.6 }));
  return g;
}
const HINGE = 0.9; // la charnière de la coquille est en z = 0.9
const shellY = (x, z) => { const d = Math.min(1.85, Math.hypot(x, z - HINGE)); return 0.1 + 0.42 * (d / 1.85) * (d / 1.85); };
function shell() { // coquille Saint-Jacques : intérieur à y = shellY(x, z)
  const prof = [];
  for (let k = 0; k <= 10; k++) { const rr = 1.85 * k / 10; prof.push([rr, 0.1 + 0.42 * (k / 10) ** 2]); }
  prof.push([1.95, 0.6]);
  for (let k = 10; k >= 0; k--) { const rr = 1.85 * k / 10; prof.push([rr, 0.02 + 0.4 * (k / 10) ** 2]); }
  const g = new LatheGeometry(prof.map(([x, y]) => new Vector2(Math.max(0.001, x), y)), 72, Math.PI - 1.1, 2.2);
  const p = g.attributes.position;
  for (let n = 0; n < p.count; n++) {
    const x = p.getX(n), z = p.getZ(n), rr = Math.hypot(x, z), ph = Math.atan2(x, z);
    const k = 1 + 0.035 * Math.cos(ph * 34) * (rr / 1.9);
    p.setXYZ(n, x * k, p.getY(n) + 0.035 * Math.cos(ph * 34) * (rr / 1.9), z * k);
  }
  g.computeVertexNormals();
  const grp = new Group();
  const shellMesh = mesh(g, mat(0xe8cba3, { side: DoubleSide, flatShading: false, roughness: 0.6 }), { edges: true, angle: 40 });
  shellMesh.position.z = HINGE;
  grp.add(shellMesh);
  grp.add(mesh(roundedBox(0.95, 0.14, 0.32, 0.05), mat(0xd9b78d), { y: 0.08, z: HINGE + 0.12 }));
  return grp;
}

/* ------------------------------------------------------------------ ingrédients */
const C = {
  onion: 0xe9d7a2, crouton: 0xc98d3c, cheese: 0xe6b04c, soup: 0x9a5a2a, foie: 0xe7b59a, toast: 0xcf9448,
  wine: 0x5c1420, lardon: 0xd9837a, eggW: 0xf8f4ea, yolk: 0xf2a332, mush: 0xc9ad86, scallop: 0xf4ecdc, sear: 0xc98a3c,
  steak: 0x7c3f24, grill: 0x2e1a12, fry: 0xe8b241, green: 0x6f9e3c, duck: 0xa9652e, bone: 0xefe5d0, cream: 0xf1e2b8,
  pepper: 0x5e3a22, bread: 0xf0d9a8, crust: 0xc28a45, ham: 0xeba3a3, salad: 0x7fb24a, salad2: 0x5d9638, puree: 0xe8853a,
  joue: 0x5a2a1c, sesame: 0xe6d1a3, riz: 0x2c2331, shark: 0xece5d9, risotto: 0xeedaa4, burrata: 0xfbf8f0, basil: 0x3f8a36,
  lemon: 0xf2d24a, gizzard: 0x6a3726, magret: 0xb8454a, fat: 0xf3e6d6, pine: 0xf0e0b8, meringue: 0xf8f1e4, pine2: 0xf3c64a,
  sorbet: 0xf0a12b, financier: 0xd7a255, coffee: 0x8a5a3a, milk: 0xfbf7ef, cacao: 0x5a3420, tart: 0xd9a35c, praline: 0xa5703e,
  choc: 0x3b2418, nut: 0xa0683a
};
Object.assign(TEX, {
  [C.crouton]: "crust", [C.toast]: "crust", [C.tart]: "crust", [C.financier]: "crust", [C.duck]: "crust", [C.sear]: "crust", [C.fry]: "crust",
  [C.bread]: "crumb", [C.cheese]: "gratin", [C.riz]: "grain", [C.risotto]: "grain",
  [C.joue]: "sear", [C.shark]: "fiber", [C.magret]: "fiber", [C.steak]: "sear", [C.ham]: "speckle",
  [C.foie]: "speckle", [C.mush]: "speckle", [C.meringue]: "speckle", [C.puree]: "speckle", [C.gizzard]: "sear", [C.nut]: "crust",
  [C.scallop]: "speckle", [C.milk]: "speckle", [C.lardon]: "fiber", [C.onion]: "fiber", [C.cream]: "speckle", [C.pine2]: "fiber", [C.coffee]: "speckle"
});
[C.wine, C.soup, C.pepper, C.choc, C.sorbet, C.yolk, C.green, C.sesame].forEach(c => { GLOSS[c] = true; });
const fries = (n, area, y, seed) => scatter(n, (x, yy, z, i) =>
  mesh(roundedBox(0.14, 0.14, rnd(0.7, 1.0), 0.04), mat(C.fry), { x, y: yy + 0.07 + (i % 4) * 0.1, z, ry: rnd(0, Math.PI), rx: rnd(-0.25, 0.25) }), area, y, seed);
const leaves = (n, area, y, seed, colors = [C.salad, C.salad2], size = 0.9) => scatter(n, (x, yy, z, i) =>
  mesh(leafGeo(size * rnd(0.8, 1.15), size * 0.45, 0.35, i), mat(colors[i % colors.length], { side: DoubleSide }), { x, y: yy + (i % 3) * 0.07, z, ry: rnd(0, Math.PI * 2), rx: rnd(-0.25, 0.25), rz: rnd(-0.25, 0.25) }), area, y, seed);
const crumbs = (n, color, area, y, seed, r = 0.04) => scatter(n, (x, yy, z) =>
  mesh(new BoxGeometry(r, r, r), mat(color), { x, y: yy, z, ry: rnd(0, 3) }), area, y, seed);
const disk = (r, h, color, y, o = {}) => mesh(new CylinderGeometry(r, r * 0.98, h, 48), mat(color, Object.assign({ flatShading: false }, o)), { y: y + h / 2 });
const sauce = (r, color, y, o = {}) => {
  const pts = []; for (let i = 0; i < 40; i++) { const a = (i / 40) * Math.PI * 2, k = r * (1 + 0.07 * Math.sin(a * 5 + r * 7) + 0.04 * Math.sin(a * 9)); pts.push([Math.cos(a) * k, Math.sin(a) * k]); }
  return mesh(slab(pts, 0.02, 0.02), mat(color, Object.assign({ roughness: 0.22, flatShading: false }, o)), { y: y + 0.02 });
};
const step = (label, anim, build) => ({ label, anim, build });

/* ------------------------------------------------------------------ les plats */
const DISHES = {
  gratinee: { seed: 11, steam: 1.0, steps: [
    step("Le bol", "drop", () => [soupBowl()]),
    step("La soupe à l’oignon", "pour", () => [mesh(new CylinderGeometry(1.2, 0.68, 0.62, 48), mat(C.soup, { roughness: 0.3, flatShading: false }), { y: 0.51 })]),
    step("Les oignons fondants", "sprinkle", () => scatter(9, (x, y, z) => mesh(new TorusGeometry(0.2, 0.045, 6, 16), mat(C.onion), { x, y, z, rx: Math.PI / 2 + rnd(-0.3, 0.3), rz: rnd(-0.3, 0.3) }), { r: 0.8 }, 0.86, 3)),
    step("Les croûtons", "drop", () => scatter(4, (x, y, z) => mesh(roundedBox(0.55, 0.22, 0.5, 0.06), mat(C.crouton), { x, y, z, ry: rnd(0, 3) }), { r: 0.6 }, 0.92, 5)),
    step("Le fromage gratiné", "drop", () => [mesh(blob(1.3, 0.16, 0.05, 9, 26), mat(C.cheese, { roughness: 0.55 }), { y: 1.02 }), ...scatter(14, (x, y, z) => mesh(blob(0.12, 0.4, 0.02, 3, 8), mat(0xb7742c), { x, y, z }), { r: 1.0 }, 1.17, 9)])
  ] },
  foiegras: { seed: 12, steps: [
    step("L’assiette", "drop", () => [plate()]),
    step("Le foie gras mi-cuit maison", "drop", () => [
      mesh(roundedBox(1.15, 0.5, 0.42, 0.14), mat(C.foie), { edges: true, x: -0.55, y: 0.38, z: -0.1, ry: 0.25 }),
      mesh(roundedBox(1.15, 0.5, 0.42, 0.14), mat(C.foie), { edges: true, x: 0.25, y: 0.38, z: 0.4, ry: 0.35 })]),
    step("Le pain toasté", "drop", () => [0, 1, 2].map(i => mesh(roundedBox(1.0, 0.12, 0.6, 0.05), mat(C.toast), { edges: true, x: 1.1 + i * 0.12, y: 0.2 + i * 0.13, z: -0.7 + i * 0.25, ry: -0.6 + i * 0.25 })))
  ] },
  oeuf: { seed: 13, steps: [
    step("L’assiette creuse", "drop", () => [deepPlate()]),
    step("La sauce au vin rouge", "pour", () => [sauce(1.35, C.wine, 0.2)]),
    step("Les lardons", "sprinkle", () => scatter(12, (x, y, z) => mesh(roundedBox(0.28, 0.13, 0.13, 0.03), mat(C.lardon), { x, y, z, ry: rnd(0, 3) }), { r: 1.15 }, 0.32, 7)),
    step("Les croûtons", "sprinkle", () => scatter(7, (x, y, z) => mesh(roundedBox(0.22, 0.18, 0.22, 0.04), mat(C.crouton), { x, y, z, ry: rnd(0, 3) }), { r: 1.15 }, 0.34, 8)),
    step("L’œuf mollet", "drop", () => [mesh(blob(0.62, 0.55, 0.04, 3), mat(C.eggW, { flatShading: false }), { y: 0.48 }), mesh(new SphereGeometry(0.26, 20, 14), mat(C.yolk, { roughness: 0.3, flatShading: false }), { y: 0.72, s: [1, 0.7, 1] })])
  ] },
  stjacques: { seed: 14, steps: [
    step("La coquille", "drop", () => [shell()]),
    step("Les champignons", "sprinkle", () => scatter(6, (x, y, z) => { const g = new Group(); g.add(mesh(new SphereGeometry(0.22, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat(C.mush, { side: DoubleSide }), { y: 0.12 })); g.add(mesh(new CylinderGeometry(0.08, 0.1, 0.16, 10), mat(0xe8dcc4), { y: 0.06 })); g.position.set(x, y, z); g.rotation.z = rnd(-0.5, 0.5); return g; }, { x0: -0.85, x1: 0.85, z0: -0.75, z1: 0.25 }, (x, z) => shellY(x, z), 4)),
    step("Les noix de Saint-Jacques", "drop", () => [[-0.42, -0.2], [0.42, -0.15], [0, -0.75]].map(([x, z]) => { const g = new Group(); g.add(mesh(new CylinderGeometry(0.32, 0.33, 0.3, 24), mat(C.scallop, { flatShading: false }), { y: 0.15 })); g.add(mesh(new CylinderGeometry(0.32, 0.32, 0.04, 24), mat(C.sear, { flatShading: false }), { y: 0.31 })); g.position.set(x, shellY(x, z) + 0.02, z); return g; })),
    step("Le foie gras", "sprinkle", () => scatter(5, (x, y, z) => mesh(roundedBox(0.2, 0.16, 0.2, 0.04), mat(C.foie), { x, y, z, ry: rnd(0, 3) }), { x0: -0.7, x1: 0.7, z0: -0.8, z1: 0.2 }, (x, z) => shellY(x, z) + 0.12, 6))
  ] },
  entrecote: { seed: 15, steps: [
    step("L’assiette", "drop", () => [plate()]),
    step("L’entrecôte grillée", "drop", () => { const g = new Group(); g.add(mesh(slab([[-1.1, -0.45], [-0.3, -0.72], [0.8, -0.55], [1.15, 0.05], [0.7, 0.6], [-0.4, 0.62], [-1.15, 0.15]], 0.2, 0.09, true), mat(C.steak, { tex: "grill" }))); g.position.set(-0.45, 0.13, 0.2); return [g]; }),
    step("Les frites", "sprinkle", () => fries(16, { x0: 0.55, x1: 1.5, z0: -1.2, z1: 0.0 }, 0.13, 9)),
    step("La sauce verte", "drop", () => { const g = new Group(); g.add(mesh(lathe([[0, 0], [0.42, 0], [0.5, 0.4], [0.44, 0.4], [0.38, 0.08], [0, 0.08]], 32), PORC, { edges: true, angle: 20 })); g.add(mesh(new CylinderGeometry(0.42, 0.4, 0.26, 28), mat(C.green, { roughness: 0.3, flatShading: false }), { y: 0.21 })); g.position.set(1.2, 0.13, 0.8); return [g]; })
  ] },
  canard: { seed: 16, steps: [
    step("L’assiette", "drop", () => [plate()]),
    step("Le gratin dauphinois", "drop", () => { const g = new Group(); for (let i = 0; i < 5; i++) g.add(mesh(roundedBox(1.0, 0.09, 0.8, 0.04), mat(i === 4 ? C.cheese : C.cream), { y: 0.05 + i * 0.1, x: rnd(-0.03, 0.03) })); g.position.set(0.85, 0.13, -0.3); g.rotation.y = 0.3; return [g]; }),
    step("La cuisse de canard confite", "drop", () => { const g = new Group(); const body = new CapsuleGeometry(0.42, 0.7, 6, 14); body.rotateZ(Math.PI / 2); noisy(body, 0.04, 5); g.add(mesh(body, mat(C.duck), { s: [1, 0.75, 1.05] })); g.add(mesh(new CylinderGeometry(0.07, 0.07, 0.6, 10), mat(C.bone), { x: -0.85, rz: Math.PI / 2 })); g.add(mesh(new SphereGeometry(0.13, 12, 8), mat(C.bone), { x: -1.15 })); g.position.set(-0.45, 0.45, 0.35); g.rotation.y = -0.4; return [g]; }),
    step("La sauce au poivre", "pour", () => { const g = new Group(); g.add(sauce(0.9, C.pepper, 0.13)); g.add(...crumbs(14, 0x1a1410, { r: 0.8 }, 0.2, 3, 0.05)); g.position.set(-0.2, 0, 0.5); return [g]; })
  ] },
  croque: { seed: 17, steps: [
    step("L’assiette", "drop", () => [plate()]),
    step("Le pain de mie", "drop", () => [mesh(roundedBox(1.3, 0.18, 1.3, 0.12), mat(C.bread), { edges: true, x: -0.5, y: 0.22, z: 0.1, ry: 0.2 })]),
    step("Le jambon", "drop", () => [mesh(roundedBox(1.25, 0.06, 1.25, 0.25), mat(C.ham), { x: -0.5, y: 0.34, z: 0.1, ry: 0.35 })]),
    step("Le fromage", "drop", () => [mesh(roundedBox(1.2, 0.07, 1.2, 0.05), mat(C.cheese), { x: -0.5, y: 0.41, z: 0.1, ry: 0.12 })]),
    step("Le pain de mie gratiné", "drop", () => { const g = new Group(); g.add(mesh(roundedBox(1.3, 0.18, 1.3, 0.12), mat(C.bread), { edges: true })); const top = new BoxGeometry(1.3, 0.08, 1.3, 6, 1, 6); noisy(top, 0.035, 3, (x, y) => y > 0); g.add(mesh(top, mat(C.cheese), { y: 0.12 })); g.position.set(-0.5, 0.54, 0.1); g.rotation.y = 0.2; return [g]; }),
    step("Les frites", "sprinkle", () => fries(14, { x0: 0.6, x1: 1.5, z0: -0.2, z1: 1.0 }, 0.13, 4)),
    step("La salade", "sprinkle", () => leaves(6, { x0: 0.4, x1: 1.4, z0: -1.4, z1: -0.6 }, 0.2, 5))
  ] },
  joue: { seed: 18, steam: 1.1, steps: [
    step("La cocotte", "drop", () => [cocotte()]),
    step("La purée de patate douce", "pour", () => [mesh(blob(0.72, 0.6, 0.05, 2), mat(C.puree), { x: -0.55, y: 0.36, z: 0.15 })]),
    step("La joue de bœuf mijotée", "drop", () => [[0.45, -0.25], [0.6, 0.45]].map(([x, z], i) => mesh(blob(0.42, 0.62, 0.035, i + 3), mat(C.joue, { roughness: 0.32 }), { x, y: 0.48, z, ry: i, s: [1.25, 1, 0.95] }))),
    step("La sauce au vin rouge", "pour", () => [mesh(new CylinderGeometry(1.36, 1.36, 0.12, 48), mat(C.wine, { roughness: 0.15, flatShading: false }), { y: 0.24 })])
  ] },
  requin: { seed: 19, steps: [
    step("L’assiette", "drop", () => [plate()]),
    step("La crème de sésame", "pour", () => [sauce(1.4, C.sesame, 0.13)]),
    step("Le riz noir", "drop", () => [mesh(blob(0.75, 0.42, 0.07, 7, 22), mat(C.riz), { x: 0.55, y: 0.3, z: -0.45 })]),
    step("Le filet de requin", "drop", () => { const g = new Group(); g.add(mesh(roundedBox(1.5, 0.36, 0.72, 0.16), mat(C.shark), { edges: true })); g.add(mesh(roundedBox(1.45, 0.03, 0.68, 0.14), mat(C.sear), { y: 0.18 })); g.position.set(-0.35, 0.38, 0.35); g.rotation.y = 0.45; return [g]; })
  ] },
  risotto: { seed: 20, steps: [
    step("L’assiette creuse", "drop", () => [deepPlate()]),
    step("Le risotto crémeux", "pour", () => [mesh(blob(1.25, 0.28, 0.05, 2, 24), mat(C.risotto), { y: 0.3 })]),
    step("La burrata", "drop", () => [mesh(blob(0.5, 0.8, 0.025, 6), mat(C.burrata, { flatShading: false }), { y: 0.72 }), mesh(new SphereGeometry(0.14, 12, 8), mat(C.burrata), { y: 1.08, s: [1, 0.7, 1] })]),
    step("Le basilic", "sprinkle", () => leaves(5, { r: 0.9 }, 0.56, 3, [C.basil], 0.5)),
    step("Les zestes de citron", "sprinkle", () => scatter(10, (x, y, z) => mesh(new TorusGeometry(0.12, 0.02, 4, 10, Math.PI), mat(C.lemon), { x, y, z, ry: rnd(0, 3), rx: rnd(-1, 1) }), { r: 1.0 }, 0.6, 4))
  ] },
  salade: { seed: 21, steps: [
    step("Le saladier", "drop", () => [saladBowl()]),
    step("La salade", "sprinkle", () => leaves(16, { r: 1.0 }, 0.55, 2, [C.salad, C.salad2, 0x9cc65a], 1.0)),
    step("Les gésiers", "sprinkle", () => scatter(8, (x, y, z, i) => mesh(blob(0.15, 0.7, 0.03, i), mat(C.gizzard), { x, y, z }), { r: 1.0 }, 0.85, 5)),
    step("Le magret fumé", "drop", () => [0, 1, 2, 3, 4].map(i => { const g = new Group(); g.add(mesh(roundedBox(0.7, 0.04, 0.3, 0.12), mat(C.magret), {})); g.add(mesh(roundedBox(0.7, 0.045, 0.06, 0.02), mat(C.fat), { z: 0.17 })); g.position.set(-0.8 + i * 0.18, 0.92 + i * 0.02, -0.3 + i * 0.05); g.rotation.set(0.1, 0.9 - i * 0.18, 0); return g; })),
    step("Le foie gras", "drop", () => [mesh(roundedBox(0.7, 0.3, 0.35, 0.1), mat(C.foie), { edges: true, x: 0.55, y: 1.0, z: 0.35, ry: -0.3 })]),
    step("Les pignons de pin", "sprinkle", () => scatter(18, (x, y, z) => mesh(new SphereGeometry(0.05, 6, 4), mat(C.pine), { x, y, z, s: [1, 0.6, 1.6], ry: rnd(0, 3) }), { r: 1.1 }, 1.0, 6))
  ] },
  pavlova: { seed: 22, steps: [
    step("L’assiette", "drop", () => [plate()]),
    step("La meringue croustillante", "drop", () => { const g = new Group(); const base = new CylinderGeometry(1.0, 0.95, 0.35, 28, 2); noisy(base, 0.05, 2); g.add(mesh(base, mat(C.meringue), { y: 0.3 })); const rim = new TorusGeometry(0.85, 0.22, 10, 28); noisy(rim, 0.05, 3); g.add(mesh(rim, mat(C.meringue), { y: 0.5, rx: Math.PI / 2 })); return [g]; }),
    step("La crème fouettée", "pour", () => [mesh(blob(0.75, 0.32, 0.06, 4), mat(0xfffbf3), { y: 0.62 })]),
    step("L’ananas", "sprinkle", () => scatter(9, (x, y, z) => mesh(roundedBox(0.2, 0.18, 0.2, 0.03), mat(C.pine2), { x, y, z, ry: rnd(0, 3), rx: rnd(-0.3, 0.3) }), { r: 0.6 }, 0.78, 5)),
    step("Le sorbet passion", "drop", () => [mesh(blob(0.3, 0.7, 0.02, 8), mat(C.sorbet, { flatShading: false, roughness: 0.5 }), { x: 0.2, y: 0.95, z: 0.1, s: [1.7, 1, 0.95], ry: 0.9 }), ...scatter(9, (x, y, z) => mesh(new SphereGeometry(0.03, 6, 4), mat(0x2a1a10), { x, y, z }), { x0: -0.65, x1: -0.15, z0: -0.5, z1: 0.5 }, 0.84, 2)])
  ] },
  financier: { seed: 23, steps: [
    step("L’assiette", "drop", () => [plate()]),
    step("Le financier à l’amande", "drop", () => { const g = new Group(); const f = new CylinderGeometry(0.6, 0.72, 0.42, 4, 1); f.rotateY(Math.PI / 4); f.scale(1.9, 1, 1.0); g.add(mesh(f, mat(C.financier), { edges: true, y: 0.21 })); g.position.set(-0.3, 0.13, 0); g.rotation.y = 0.2; return [g]; }),
    step("Les zestes de citron", "sprinkle", () => scatter(9, (x, y, z) => mesh(new TorusGeometry(0.1, 0.018, 4, 10, Math.PI), mat(C.lemon), { x, y, z, ry: rnd(0, 3), rx: rnd(-1, 1) }), { x0: -1.0, x1: 0.4, z0: -0.35, z1: 0.35 }, 0.58, 3)),
    step("La rondelle de citron", "drop", () => { const g = new Group(); g.add(mesh(new CylinderGeometry(0.42, 0.42, 0.08, 32), mat(C.lemon, { flatShading: false }))); g.add(mesh(new CylinderGeometry(0.36, 0.36, 0.09, 32), mat(0xf8edb5, { flatShading: false }))); const seg = []; for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; seg.push(0, 0.05, 0, Math.cos(a) * 0.34, 0.05, Math.sin(a) * 0.34); } const sg = new BufferGeometry(); sg.setAttribute("position", new Float32BufferAttribute(seg, 3)); g.add(new LineSegments(sg, new LineBasicMaterial({ color: 0xe8c94a }))); g.position.set(1.15, 0.22, 0.6); g.rotation.set(0.12, 0, -0.1); return [g]; })
  ] },
  cappuccino: { seed: 24, steps: [
    step("La tasse", "drop", () => [cupAndSaucer()]),
    step("La crème au café", "pour", () => [mesh(new CylinderGeometry(0.88, 0.56, 0.75, 40), mat(C.coffee, { flatShading: false }), { y: 0.68 })]),
    step("La mousse de lait", "pour", () => [mesh(blob(0.95, 0.42, 0.04, 5), mat(C.milk), { y: 1.2 })]),
    step("Le cacao", "sprinkle", () => crumbs(40, C.cacao, { r: 0.7 }, 1.58, 3, 0.04))
  ] },
  tartelette: { seed: 25, steps: [
    step("L’assiette", "drop", () => [plate()]),
    step("Le fond de tarte", "drop", () => { const g = lathe([[0, 0], [1.1, 0], [1.2, 0.05], [1.25, 0.42], [1.12, 0.44], [1.08, 0.12], [0, 0.12]], 40); return [mesh(g, mat(C.tart, { side: DoubleSide }), { edges: true, angle: 20, y: 0.13 })]; }),
    step("La crème chocolat noisette", "pour", () => [disk(1.08, 0.16, C.praline, 0.25)]),
    step("Le chocolat", "pour", () => [disk(1.08, 0.08, C.choc, 0.41, { roughness: 0.25 })]),
    step("Les noisettes", "sprinkle", () => scatter(9, (x, y, z) => mesh(new SphereGeometry(0.11, 10, 8), mat(C.nut), { x, y, z, s: [1, 0.9, 1.1] }), { r: 0.8 }, 0.56, 7)),
    step("Le décor chocolat blanc", "sprinkle", () => [-0.5, -0.25, 0, 0.25, 0.5].map(z => mesh(new CylinderGeometry(0.028, 0.028, 2 * Math.sqrt(Math.max(0.05, 1.0 - z * z)), 6), mat(0xf6efe2), { y: 0.52, z, rz: Math.PI / 2 })))
  ] }
};

/* ------------------------------------------------------------------ scène */
let puff = null;
function puffTexture() {
  if (puff) return puff;
  const c = document.createElement("canvas"); c.width = c.height = 64;
  const x = c.getContext("2d"), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(1, "rgba(255,255,255,0)");
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  puff = new CanvasTexture(c); return puff;
}
let renderer, scene, camera, root, stageEl, raf = 0, last = 0;
let dish = null, t = 0, timeline = [], total = 0, steamParts = [];
let az = 0.6, pol = 0.95, dist = 9, dragging = false, idleUntil = 0, lastX = 0, lastY = 0, autoSpin = true;
let onStep = () => {};
const reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function init(canvas) {
  renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.95;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = VSMShadowMap;
  scene = new Scene();
  camera = new PerspectiveCamera(35, 1, 0.1, 100);
  const pmrem = new PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.42;
  scene.add(new HemisphereLight(0xfff6e8, 0x1c2220, 0.45));
  const key = new DirectionalLight(0xffe7c4, 2.1);
  key.position.set(4, 9, 3); key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048); key.shadow.blurSamples = 16;
  Object.assign(key.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 25 });
  key.shadow.bias = -0.0008; key.shadow.radius = 9; key.shadow.normalBias = 0.02;
  scene.add(key);
  const rim = new DirectionalLight(0xeaa4b8, 0.9); rim.position.set(-5, 4, -4); scene.add(rim);
  const ground = new Mesh(new PlaneGeometry(16, 16), new ShadowMaterial({ opacity: 0.35 }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  // cercle tracé à la craie sous le plat
  for (let k = 0; k < 2; k++) {
    const pts = [];
    for (let i = 0; i < 96; i++) { const a = (i / 96) * Math.PI * 2, r = 2.85 + Math.sin(a * 3 + k * 2) * 0.04 + k * 0.05; pts.push(Math.cos(a) * r, 0.004, Math.sin(a) * r); }
    const g = new BufferGeometry(); g.setAttribute("position", new Float32BufferAttribute(pts, 3));
    scene.add(new LineLoop(g, new LineBasicMaterial({ color: CHALK, transparent: true, opacity: 0.22 - k * 0.08 })));
  }
  root = new Group(); scene.add(root);

  canvas.addEventListener("pointerdown", e => { dragging = true; autoSpin = false; lastX = e.clientX; lastY = e.clientY; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener("pointermove", e => {
    if (!dragging) return;
    az -= (e.clientX - lastX) * 0.008; pol = MathUtils.clamp(pol - (e.clientY - lastY) * 0.006, 0.35, 1.3);
    lastX = e.clientX; lastY = e.clientY;
  });
  const up = () => { if (dragging) { dragging = false; idleUntil = performance.now() + 2500; } };
  canvas.addEventListener("pointerup", up); canvas.addEventListener("pointercancel", up);
  canvas.addEventListener("keydown", e => {
    if (e.key === "ArrowLeft") { az += 0.15; autoSpin = false; }
    else if (e.key === "ArrowRight") { az -= 0.15; autoSpin = false; }
    else if (e.key === "ArrowUp") pol = MathUtils.clamp(pol - 0.08, 0.35, 1.3);
    else if (e.key === "ArrowDown") pol = MathUtils.clamp(pol + 0.08, 0.35, 1.3);
    else return;
    e.preventDefault(); idleUntil = performance.now() + 2500;
  });
  new ResizeObserver(resize).observe(stageEl);
}

function resize() {
  const w = stageEl.clientWidth, h = stageEl.clientHeight;
  if (!w || !h) return;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  const tan = Math.tan(MathUtils.degToRad(camera.fov / 2));
  dist = Math.max(2.5 / tan, 2.9 / (tan * camera.aspect));
  camera.updateProjectionMatrix();
}

function dispose(obj) {
  obj.traverse(o => {
    if (o.geometry) o.geometry.dispose();
    if (o.material && o.material !== lineMat && o.material !== PORC) { if (o.material.map === puff) o.material.map = null; o.material.dispose(); }
  });
}

const easeOut = u => 1 - Math.pow(1 - u, 3);
const easeBack = u => { const c = 1.6; return 1 + (c + 1) * Math.pow(u - 1, 3) + c * Math.pow(u - 1, 2); };
function settle(u) { // chute avec un léger rebond à l'atterrissage
  if (u < 0.7) { const k = u / 0.7; return 1 - k * k; }
  const k = (u - 0.7) / 0.3; return Math.sin(k * Math.PI) * 0.06;
}

function build(key) {
  while (root.children.length) { const c = root.children[0]; root.remove(c); dispose(c); }
  steamParts = [];
  dish = DISHES[key];
  R = rng(dish.seed);
  timeline = []; let start = 0.25;
  dish.steps.forEach((st, i) => {
    const pieces = st.build();
    const stagger = st.anim === "sprinkle" ? Math.min(0.06, 0.7 / pieces.length) : 0.08;
    const dur = (st.anim === "pour" ? 1.0 : 0.85) + stagger * (pieces.length - 1);
    pieces.forEach((p, j) => {
      p.userData.home = { p: p.position.clone(), r: p.rotation.clone(), s: p.scale.clone() };
      p.userData.delay = j * stagger;
      p.userData.h = st.anim === "sprinkle" ? rnd(2.5, 4) : 3.2 + i * 0.15;
      p.userData.spin = rnd(-1.2, 1.2);
      p.visible = false;
      root.add(p);
    });
    let stream = null;
    if (st.anim === "pour" && pieces[0]) {
      const c = pieces[0].material ? pieces[0].material.color : (pieces[0].children[0] && pieces[0].children[0].material.color) || new Color(0xffffff);
      stream = new Mesh(new CylinderGeometry(0.07, 0.1, 1, 10), mat(c.getHex(), { roughness: 0.3, flatShading: false }));
      stream.position.set(pieces[0].position.x, 0, pieces[0].position.z); stream.visible = false; root.add(stream);
    }
    timeline.push({ st, pieces, start, dur, stream, top: pieces[0] ? pieces[0].position.y : 0 });
    start += dur * 0.78 + 0.15;
  });
  total = start + 0.4;
  if (dish.steam) {
    for (let i = 0; i < 10; i++) {
      const m = new Sprite(new SpriteMaterial({ map: puffTexture(), transparent: true, opacity: 0, depthWrite: false }));
      m.userData.ph = i / 10; m.userData.x = rnd(-0.6, 0.6); m.userData.z = rnd(-0.6, 0.6);
      root.add(m); steamParts.push(m);
    }
  }
  t = reduce ? total : 0;
  apply();
}

function apply() {
  let active = -1;
  timeline.forEach((e, i) => {
    if (t >= e.start) active = i;
    e.pieces.forEach(p => {
      const local = MathUtils.clamp((t - e.start - p.userData.delay) / 0.85, 0, 1);
      const h = p.userData.home;
      p.visible = t >= e.start + p.userData.delay;
      if (!p.visible) return;
      p.position.copy(h.p); p.rotation.copy(h.r); p.scale.copy(h.s);
      if (e.st.anim === "drop" || e.st.anim === "sprinkle") {
        p.position.y = h.p.y + p.userData.h * settle(local);
        p.rotation.y = h.r.y + p.userData.spin * (1 - easeOut(local));
      } else if (e.st.anim === "pour") {
        const k = easeOut(MathUtils.clamp(local * 1.1 - 0.1, 0, 1));
        p.scale.set(h.s.x * Math.max(0.02, k), h.s.y * Math.max(0.05, k), h.s.z * Math.max(0.02, k));
      } else if (e.st.anim === "pop") {
        p.scale.copy(h.s).multiplyScalar(Math.max(0.001, easeBack(local)));
      }
    });
    if (e.stream) {
      const k = (t - e.start) / e.dur;
      e.stream.visible = k > 0 && k < 0.75;
      if (e.stream.visible) {
        const topY = 5.2, bottom = e.top + 0.05 + (k > 0.5 ? (k - 0.5) * 8 : 0);
        e.stream.scale.set(1, Math.max(0.01, topY - bottom), 1);
        e.stream.position.y = (topY + bottom) / 2;
      }
    }
  });
  onStep(active, t >= total);
}

function frame(now) {
  raf = requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - (last || now)) / 1000); last = now;
  if (t < total) { t = Math.min(total, t + dt); apply(); }
  if (!dragging && !reduce && (autoSpin || now > idleUntil)) az += dt * (t < total ? 0.28 : 0.18);
  if (steamParts.length && t >= total - 0.4) {
    steamParts.forEach(m => {
      m.userData.ph = (m.userData.ph + dt * 0.35) % 1;
      const ph = m.userData.ph;
      m.position.set(m.userData.x + Math.sin(ph * 6 + m.userData.z * 5) * 0.15, (dish.steam || 1) + 0.3 + ph * 2.2, m.userData.z);
      m.scale.setScalar(0.5 + ph * 1.6);
      m.material.opacity = Math.sin(ph * Math.PI) * 0.35;
    });
  }
  const target = new Vector3(0, 0.15, 0);
  camera.position.set(Math.sin(az) * Math.sin(pol) * dist, Math.cos(pol) * dist + 0.4, Math.cos(az) * Math.sin(pol) * dist);
  camera.lookAt(target);
  renderer.render(scene, camera);
}

/* ------------------------------------------------------------------ API */
export function supported() {
  try { const c = document.createElement("canvas"); return !!(c.getContext("webgl2") || c.getContext("webgl")); } catch (e) { return false; }
}
export function steps(key) { return DISHES[key] ? DISHES[key].steps.map(s => s.label) : []; }
export function open(key, { canvas, stage, onProgress }) {
  if (!renderer) { stageEl = stage; init(canvas); }
  onStep = onProgress || (() => {});
  az = 0.6; autoSpin = true; idleUntil = 0;
  resize();
  pol = camera.aspect < 1 ? 0.7 : 0.95; // vue plus plongeante sur téléphone
  build(key);
  last = 0; cancelAnimationFrame(raf); raf = requestAnimationFrame(frame);
}
export function replay() { if (dish) { t = reduce ? total : 0; autoSpin = true; apply(); } }
export function close() { cancelAnimationFrame(raf); raf = 0; }
