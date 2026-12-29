// doll.js: the 3D people. Every body, garment, hairstyle and face is built from code here.
const PI = Math.PI, TAU = PI * 2;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const C = h => new THREE.Color(h).convertSRGBToLinear();
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const pick = a => a[Math.floor(Math.random() * a.length)];

/* ---------- maths helpers ---------- */
// Smooth function through [x, y] points
function curve(p) {
  const n = p.length, m = p.map((q, i) => {
    const a = p[Math.max(0, i - 1)], b = p[Math.min(n - 1, i + 1)];
    return (b[1] - a[1]) / (b[0] - a[0]);
  });
  return x => {
    if (x <= p[0][0]) return p[0][1];
    if (x >= p[n - 1][0]) return p[n - 1][1];
    let i = 0; while (x > p[i + 1][0]) i++;
    const h = p[i + 1][0] - p[i][0], t = (x - p[i][0]) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * p[i][1] + (t3 - 2 * t2 + t) * h * m[i] + (3 * t2 - 2 * t3) * p[i + 1][1] + (t3 - t2) * h * m[i + 1];
  };
}
// Surface from fn(angle, t) -> [x, y, z]
function surf(rows, segs, fn, o = {}) {
  const a0 = o.a0 || 0, a1 = o.a1 === undefined ? TAU : o.a1, ru = o.ru || 1, rv = o.rv || 1;
  const pos = [], uv = [], idx = [], w = segs + 1;
  for (let i = 0; i <= rows; i++) for (let j = 0; j <= segs; j++) {
    const p = fn(a0 + (a1 - a0) * j / segs, i / rows);
    pos.push(p[0], p[1], p[2]); uv.push(j / segs * ru, i / rows * rv);
  }
  for (let i = 0; i < rows; i++) for (let j = 0; j < segs; j++) {
    const a = i * w + j; idx.push(a, a + w, a + 1, a + 1, a + w, a + w + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  // normals must point away from the middle, or shadows land on the wrong side
  const face = () => { g.setIndex(idx); g.computeVertexNormals(); }; face();
  { const n = g.attributes.normal.array; let sum = 0; for (let i = 0; i <= rows; i++) { let cx = 0, cz = 0; for (let j = 0; j <= segs; j++) { const q = (i * w + j) * 3; cx += pos[q]; cz += pos[q + 2]; } cx /= w; cz /= w; for (let j = 0; j <= segs; j++) { const q = (i * w + j) * 3; sum += n[q] * (pos[q] - cx) + n[q + 2] * (pos[q + 2] - cz); } }
    if (sum < 0) { for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; } face(); } }
  if (a1 - a0 > TAU - .001) { // hide the seam
    const N = g.attributes.normal, v = V(0, 0, 0), u = V(0, 0, 0);
    for (let i = 0; i <= rows; i++) {
      const a = i * w, b = a + segs;
      v.fromBufferAttribute(N, a).add(u.fromBufferAttribute(N, b)).normalize();
      N.setXYZ(a, v.x, v.y, v.z); N.setXYZ(b, v.x, v.y, v.z);
    }
  }
  return g;
}
function merge(list) {
  const pos = [], nor = [], uv = [], idx = []; let o = 0;
  for (const g of list) {
    const p = g.attributes.position, n = g.attributes.normal, t = g.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i));
      uv.push(t ? t.getX(i) : 0, t ? t.getY(i) : 0);
    }
    if (g.index) for (let i = 0; i < g.index.count; i++) idx.push(g.index.getX(i) + o);
    else for (let i = 0; i < p.count; i++) idx.push(i + o);
    o += p.count; g.dispose();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); return g;
}
const ball = (r, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, d = 14) =>
  new THREE.SphereGeometry(r, d + 4, d).scale(sx, sy, sz).translate(x, y, z);
const box = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
const rod = (r0, r1, h, x = 0, y = 0, z = 0, s = 16) => new THREE.CylinderGeometry(r0, r1, h, s).translate(x, y, z);
// Tapered tube through points: hair locks, straps, handles
function lock(pts, r, flat = 1, segs = 10, rows = 18) {
  const c = new THREE.CatmullRomCurve3(pts.map(p => V(...p))), f = c.computeFrenetFrames(rows, false);
  const rf = typeof r === 'function' ? r : () => r;
  return surf(rows, segs, (a, t) => {
    const p = c.getPointAt(t), i = Math.round(t * rows), q = rf(t);
    const n = f.normals[i], b = f.binormals[i], s = Math.sin(a) * q, k = Math.cos(a) * q * flat;
    return [p.x + n.x * k + b.x * s, p.y + n.y * k + b.y * s, p.z + n.z * k + b.z * s];
  }, { ru: 2, rv: 2 });
}

/* ---------- cloth, hair and skin materials ---------- */
const texCache = {};
function canvasTex(w, h, draw, repeat = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
const mix = (h, k) => { const n = parseInt(h.slice(1), 16), f = v => Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k).toString(16).padStart(2, '0'); return '#' + f(n >> 16) + f(n >> 8 & 255) + f(n & 255); };
const auto2 = c => lum(c) > .6 ? mix(c, -.42) : lum(c) > .35 ? '#ffffff' : mix(c, .72);
const lum = h => { const n = parseInt(h.slice(1), 16); return ((n >> 16) * .3 + (n >> 8 & 255) * .59 + (n & 255) * .11) / 255; };
function rnd(seed) { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; }
const PATTERNS = {
  solid: null,
  stripe(x, s, a, b) { x.fillStyle = b; for (let i = 0; i < 4; i++) x.fillRect(0, i * s / 4, s, s / 9); },
  pinstripe(x, s, a, b) { x.fillStyle = b; for (let i = 0; i < 8; i++) x.fillRect(i * s / 8, 0, 3, s); },
  dots(x, s, a, b) { x.fillStyle = b; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { x.beginPath(); x.arc((i + (j % 2) / 2 + .25) * s / 4, (j + .5) * s / 4, s / 20, 0, TAU); x.fill(); } },
  plaid(x, s, a, b) {
    x.fillStyle = b; x.globalAlpha = .45;
    for (const o of [0, .5]) { x.fillRect(o * s, 0, s * .2, s); x.fillRect(0, o * s, s, s * .2); }
    x.globalAlpha = .9; for (const o of [.33, .83]) { x.fillRect(o * s, 0, 3, s); x.fillRect(0, o * s, s, 3); } x.globalAlpha = 1;
  },
  check(x, s, a, b) { x.fillStyle = b; for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) if ((i + j) % 2) x.fillRect(i * s / 6, j * s / 6, s / 6, s / 6); },
  floral(x, s, a, b) {
    const spots = [[.2, .2], [.7, .12], [.45, .5], [.9, .55], [.15, .78], [.65, .85]];
    for (const [u, v] of spots) {
      x.fillStyle = '#5d9b62'; x.beginPath(); x.ellipse(u * s + 17, v * s + 13, 11, 5, .7, 0, TAU); x.fill();
      x.fillStyle = b; for (let k = 0; k < 5; k++) { x.beginPath(); x.arc(u * s + Math.cos(k * 1.257) * 10, v * s + Math.sin(k * 1.257) * 10, 8, 0, TAU); x.fill(); }
      x.fillStyle = '#ffcf4a'; x.beginPath(); x.arc(u * s, v * s, 5, 0, TAU); x.fill();
    }
  },
  leopard(x, s, a, b) {
    const r = rnd(7); x.strokeStyle = b; x.lineWidth = 7; x.lineCap = 'round';
    for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) {
      const u = (i + .2 + r() * .5) * s / 5, v = (j + .2 + r() * .5) * s / 5, q = r() * 6;
      x.beginPath(); x.arc(u, v, 10 + r() * 5, q, q + 2); x.stroke(); x.beginPath(); x.arc(u, v, 11, q + 2.8, q + 4.9); x.stroke();
    }
  },
  sequin(x, s, a, b) {
    const r = rnd(3), n = 20;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      x.fillStyle = r() > .8 ? '#ffffff' : r() > .5 ? a : b; x.globalAlpha = .25 + r() * .6;
      x.beginPath(); x.arc((i + (j % 2) / 2) * s / n, j * s / n, s / n * .55, 0, TAU); x.fill();
    } x.globalAlpha = 1;
  },
  denim(x, s, a, b) { const r = rnd(5); for (let i = 0; i < 2600; i++) { x.fillStyle = r() > .5 ? '#ffffff22' : '#00002022'; x.fillRect(r() * s, r() * s, 2, 9); } },
  hearts(x, s, a, b) {
    x.fillStyle = b;
    for (const [u, v] of [[.25, .25], [.75, .25], [0, .75], [.5, .75], [1, .75]]) {
      const X = u * s, Y = v * s; x.beginPath(); x.moveTo(X, Y + 16);
      x.bezierCurveTo(X - 28, Y - 4, X - 12, Y - 22, X, Y - 7); x.bezierCurveTo(X + 12, Y - 22, X + 28, Y - 4, X, Y + 16); x.fill();
    }
  }
};
const matCache = {};
const FINISH = {
  cloth: { roughness: .88, metalness: 0 }, satin: { roughness: .36, metalness: .12 }, leather: { roughness: .3, metalness: .05 },
  metal: { roughness: .22, metalness: .9 }, sheer: { roughness: .7, metalness: 0, transparent: true, opacity: .55, depthWrite: false }, gem: { roughness: .1, metalness: .25 }
};
function cloth(c, p = 'solid', c2, fin = 'cloth') {
  c2 = c2 || auto2(c);
  if (p === 'sequin') fin = 'sequin';
  const k = [c, p, c2, fin].join();
  if (matCache[k]) return matCache[k];
  const f = FINISH[fin] || { roughness: .28, metalness: .55 };
  const o = Object.assign({ side: THREE.DoubleSide, envMapIntensity: f.metalness > .3 ? .85 : f.roughness < .5 ? .35 : .14 }, f);
  if (PATTERNS[p]) o.map = texCache[c + p + c2] = texCache[c + p + c2] || canvasTex(256, 256, (x, s) => { x.fillStyle = c; x.fillRect(0, 0, s, s); PATTERNS[p](x, s, c, c2); });
  else o.color = C(c);
  return matCache[k] = FX.as(new THREE.MeshStandardMaterial(o), 'RIM', '.5');
}
function hairMat(c) {
  const k = 'hair' + c; if (matCache[k]) return matCache[k];
  const map = canvasTex(256, 64, (x, w, h) => {
    x.fillStyle = c; x.fillRect(0, 0, w, h); const r = rnd(11);
    for (let i = 0; i < 90; i++) { x.fillStyle = r() > .45 ? 'rgba(255,240,225,.13)' : 'rgba(20,0,20,.16)'; x.fillRect(r() * w, 0, 1 + r() * 5, h); }
  });
  return matCache[k] = FX.as(new THREE.MeshStandardMaterial({ map, roughness: .38, metalness: .05, envMapIntensity: .34, side: THREE.DoubleSide }), 'RIM', '.9');
}
const skinMat = c => matCache['skin' + c] = matCache['skin' + c] || FX.as(new THREE.MeshStandardMaterial({ color: C(c), roughness: .5, envMapIntensity: .2, side: THREE.DoubleSide }), 'RIM', '.6');

/* ---------- body ---------- */
const HIP = .98, THIGH = .46, SHIN = .44, ANK = .08, UP = .27, FORE = .25, SHY = .412, SKULL = .705;
const SHAPES = {
  a: { hip: .15, waist: .106, chest: .127, sh: .146, bust: .02, limb: 1 },
  b: { hip: .14, waist: .124, chest: .143, sh: .172, bust: .004, limb: 1.1 },
  c: { hip: .182, waist: .142, chest: .153, sh: .168, bust: .028, limb: 1.24 }
};
function bodyShape(s) {
  const r = curve([[-.1, .0], [-.094, s.hip * .4], [-.07, s.hip * .7], [-.03, s.hip * .93], [.01, s.hip], [.08, lerp(s.hip, s.waist, .55)], [.17, s.waist], [.27, lerp(s.waist, s.chest, .7)], [.35, s.chest], [.4, s.chest * 1.03], [.432, s.chest * .98], [.455, s.chest * .7], [.474, .06], [.492, .043], [.62, .042]]);
  const zs = y => lerp(.72, .98, smooth(.42, .49, y));
  return (a, y, off = 0) => {
    const q = r(y), c = Math.cos(a), b = c > 0 ? s.bust * Math.exp(-(((y - .335) / .055) ** 2)) * c * c : 0;
    return [Math.sin(a) * (q + off), y, c * (q * zs(y) + off) + b];
  };
}
const thighR = curve([[0, .08], [.25, .08], [.6, .066], [1, .052]]);
const shinR = curve([[0, .052], [.28, .057], [.65, .043], [1, .034]]);
const upR = curve([[0, .046], [.3, .043], [1, .034]]);
const foreR = curve([[0, .034], [.3, .035], [1, .024]]);
// tube around a limb, hanging down from its joint
function limb(rf, len, k, off, t0 = 0, t1 = 1, segs = 18) {
  const of = typeof off === 'function' ? off : () => off;
  return surf(12, segs, (a, t) => {
    const u = lerp(t0, t1, t), q = rf(u) * k + of(t); return [Math.sin(a) * q, -len * u, Math.cos(a) * q];
  }, { ru: 1, rv: Math.max(1, Math.round(len * (t1 - t0) / .28)) });
}
function shell(B, y0, y1, off, o = {}) {
  const of = typeof off === 'function' ? off : () => off;
  return surf(24, 40, (a, t) => { const y = lerp(y0, y1, t), p = B(a, o.deep ? y : Math.max(y, .012), of(t, a, y)); p[1] = y; return p; },
    Object.assign({ ru: 3 * ((o.a1 === undefined ? TAU : o.a1) - (o.a0 || 0)) / TAU, rv: (y1 - y0) / .26 }, o));
}
// Skirt: hangs from y0, hem at y1. Moves with the legs every frame.
function skirt(B, y0, y1, o) {
  const { flare = .1, amp = 0, n = 12, hug = 0, pow = 1.2, tiers = 0 } = o;
  const g = surf(20, 72, (a, t) => {
    const y = lerp(y0, y1, t), b = B(a, Math.max(y, .012), .013), rx = Math.hypot(b[0], b[2]);
    const f = hug ? smooth(hug, 1, t) ** 1.3 * flare : t ** pow * flare;
    let rip = 1 + amp * t * Math.cos(n * a), q = f;
    if (tiers) q += (t * tiers % 1) * .035 * (t > .05 ? 1 : 0);
    const nx = b[0] / rx, nz = b[2] / rx, slim = hug ? 1 - .12 * smooth(.35, hug, t) : 1;
    return [(b[0] * slim + nx * q) * rip, y, (b[2] * slim + nz * q * (1 + .15 * t)) * rip];
  }, { ru: 4, rv: Math.max(1, (y0 - y1) / .28) });
  g.userData.cloth = g.attributes.position.array.slice();
  return g;
}
function foot(off, o = {}) {
  const { top = 1, sole = 0, toe = 0 } = o;
  const w = curve([[0, .012], [.08, .028], [.3, .03], [.7, .043], [.88, .036], [1, .012]]);
  const h = curve([[0, .03], [.12, .075], [.32, .085], [.6, .05], [.85, .032], [1, .012]]);
  return surf(20, 20, (a, t) => {
    const s = Math.sin(a), c = Math.cos(a), z = -.055 + t * (.2 + toe) + off * (t * 2 - 1);
    const W = (w(t) + off) * (t < .001 || t > .999 ? .25 : 1);
    return [s * W, c > 0 ? -.075 + c * (h(t) * top + off) : -.075 - sole * (c < -.05 ? 1 : 0), z];
  });
}
const dir = V(0, 0, 0);
function headPoint(x, y, z) { // unit direction to skull surface
  let X = x * .148, Y = y * .176, Z = z * .158;
  if (y < 0) { const t = -y; X *= 1 - .36 * t ** 1.9; if (z > 0) Z *= 1 - .1 * t * t; else Z *= 1 - .3 * t; Y *= .97; }
  if (z > 0) Z *= .95 + .05 * (1 - z);
  X *= 1 + .035 * Math.exp(-(((y + .25) / .22) ** 2));
  if (z > 0) { const nx = X / .015, ny = (Y + .038) / .02; Z += .017 * Math.exp(-nx * nx - ny * ny); Z += .005 * Math.exp(-((X / .035) ** 2) - (((Y + .083) / .018) ** 2)); }
  return [X, Y, Z];
}
let headGeo, faceGeo;
function headGeos() {
  if (headGeo) return;
  const mk = () => { const g = new THREE.SphereGeometry(1, 72, 60), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setXYZ(i, ...headPoint(p.getX(i), p.getY(i), p.getZ(i))); g.computeVertexNormals(); return g; };
  headGeo = mk(); faceGeo = mk();
  const p = faceGeo.attributes.position, uv = faceGeo.attributes.uv, src = faceGeo.index, out = [];
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / .3 + .5, p.getY(i) / .36 + .5);
  for (let i = 0; i < src.count; i += 3) { const t = [src.getX(i), src.getX(i + 1), src.getX(i + 2)]; if (t.every(k => p.getZ(k) > .035)) out.push(...t); }
  faceGeo.setIndex(out); faceGeo.scale(1.006, 1.004, 1.006);
}

/* ---------- face and makeup, painted on a canvas ---------- */
function rgba(h, a) { const n = parseInt(h.slice(1), 16); return `rgba(${n >> 16},${n >> 8 & 255},${n & 255},${a})`; }
function shade(h, k) { const n = parseInt(h.slice(1), 16), f = v => Math.round(clamp(k < 0 ? v * (1 + k) : v + (255 - v) * k, 0, 255)); return `rgb(${f(n >> 16)},${f(n >> 8 & 255)},${f(n & 255)})`; }
function paintFace(x, S, L, shut) {
  const m = L.mk, k = S / 1024; x.setTransform(k, 0, 0, k, 0, 0); x.clearRect(0, 0, 1024, 1024);
  x.lineCap = x.lineJoin = 'round';
  const blob = (X, Y, rx, ry, col, a) => { x.save(); x.translate(X, Y); x.scale(rx, ry); const g = x.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, rgba(col, a)); g.addColorStop(.5, rgba(col, a * .6)); g.addColorStop(1, rgba(col, 0)); x.fillStyle = g; x.fillRect(-1, -1, 2, 2); x.restore(); };
  const dark = shade(L.skin, -.42), hc = L.hairColor;
  if (m.blush !== 'none') for (const s of [-1, 1]) {
    if (m.blush === 'soft') blob(512 + s * 235, 630, 105, 70, m.blushc, .6);
    if (m.blush === 'lifted') blob(512 + s * 275, 590, 125, 75, m.blushc, .72);
    if (m.blush === 'doll') blob(512 + s * 215, 645, 72, 72, m.blushc, .95);
  }
  if (m.blush === 'sunkissed') { blob(512, 590, 330, 62, m.blushc, lum(L.skin) < .4 ? .32 : .6); }
  blob(512, 690, 55, 22, '#000000', .1);
  for (const s of [-1, 1]) {
    x.save(); x.translate(512 + s * 196, 540); x.scale(s * 1.16, 1.16); // drawn as the right eye, outer corner at +x
    if (m.shadow !== 'none') {
      const c = m.shadowc;
      if (m.shadow === 'soft') blob(8, -50, 135, 72, c, .85);
      if (m.shadow === 'smoky') { blob(10, -42, 150, 88, c, 1); blob(30, -20, 125, 60, '#1c1018', .65); blob(20, 58, 100, 30, c, .7); }
      if (m.shadow === 'cut') { x.fillStyle = c; x.beginPath(); x.moveTo(-92, 0); x.bezierCurveTo(-60, -118, 70, -128, 150, -62); x.bezierCurveTo(110, -40, 60, -10, 80, 10); x.fill(); x.strokeStyle = shade(c, -.45); x.lineWidth = 7; x.beginPath(); x.moveTo(-86, -30); x.bezierCurveTo(-50, -120, 70, -128, 150, -64); x.stroke(); }
      if (m.shadow === 'glitter') { blob(8, -50, 140, 80, c, .95); const r = rnd(9); for (let i = 0; i < 70; i++) { const a = r() * PI, q = 70 + r() * 55; x.fillStyle = r() > .5 ? '#fff' : shade(c, .6); x.beginPath(); x.arc(Math.cos(a) * q * 1.25, -Math.sin(a) * q * .85 - 8, 2 + r() * 4.5, 0, TAU); x.fill(); } }
    }
    x.strokeStyle = dark; x.globalAlpha = .55; x.lineWidth = 6; x.beginPath(); x.moveTo(-72, -52); x.bezierCurveTo(-30, -92, 50, -94, 92, -48); x.stroke(); x.globalAlpha = 1;
    const lc = m.linerc, lid = () => { x.beginPath(); x.moveTo(-88, 14); x.bezierCurveTo(-52, -66, 48, -76, 96, -10); };
    if (shut) { x.strokeStyle = '#2a1420'; x.lineWidth = 12; x.beginPath(); x.moveTo(-86, 12); x.bezierCurveTo(-40, 44, 50, 42, 96, 2); x.stroke(); }
    else {
      x.save(); x.beginPath(); x.moveTo(-88, 14); x.bezierCurveTo(-52, -66, 48, -76, 96, -10); x.bezierCurveTo(74, 62, -44, 68, -88, 14); x.closePath();
      x.fillStyle = '#fffdfb'; x.fill(); x.clip();
      const g = x.createRadialGradient(4, 14, 8, 4, 0, 56); g.addColorStop(0, shade(L.eye, .45)); g.addColorStop(.65, L.eye); g.addColorStop(1, shade(L.eye, -.6));
      x.fillStyle = g; x.beginPath(); x.ellipse(4, -2, 50, 56, 0, 0, TAU); x.fill();
      x.fillStyle = '#160a12'; x.beginPath(); x.arc(4, -2, 24, 0, TAU); x.fill();
      x.fillStyle = 'rgba(40,10,30,.28)'; x.beginPath(); x.moveTo(-100, -80); x.lineTo(110, -80); x.lineTo(110, -20); x.bezierCurveTo(48, -56, -52, -46, -100, 10); x.fill();
      x.fillStyle = '#fff'; x.beginPath(); x.arc(s * 18 + 4, -24, 14, 0, TAU); x.fill(); x.beginPath(); x.arc(s * -16 + 4, 20, 7, 0, TAU); x.fill();
      x.restore();
      x.strokeStyle = m.liner === 'none' ? '#3a2028' : lc; x.lineWidth = m.liner === 'none' ? 8 : 15; lid(); x.stroke();
    }
    x.fillStyle = x.strokeStyle = m.liner === 'none' ? '#3a2028' : lc;
    if (m.liner === 'cat') { x.beginPath(); x.moveTo(46, -52); x.quadraticCurveTo(100, -34, 154, -62); x.quadraticCurveTo(124, -8, 84, 12); x.closePath(); x.fill(); }
    if (m.liner === 'graphic') { x.lineWidth = 11; x.beginPath(); x.moveTo(84, 6); x.lineTo(164, -50); x.stroke(); x.beginPath(); x.moveTo(-52, -92); x.bezierCurveTo(0, -126, 90, -118, 150, -86); x.stroke(); }
    if (m.liner === 'smudge') { x.globalAlpha = .5; x.lineWidth = 22; x.beginPath(); x.moveTo(-80, 22); x.bezierCurveTo(-40, 72, 70, 64, 98, 0); x.stroke(); x.globalAlpha = 1; }
    const n = { none: 0, natural: 4, full: 7, dolly: 9 }[m.lash] || 0; x.strokeStyle = '#1d0d16';
    for (let i = 0; i < n; i++) {
      const t = lerp(.28, 1, i / (n - 1)), u = 1 - t, X = u ** 3 * -88 + 3 * u * u * t * -52 + 3 * u * t * t * 48 + t ** 3 * 96, Y = u ** 3 * 14 + 3 * u * u * t * -66 + 3 * u * t * t * -76 + t ** 3 * -10;
      const l = m.lash === 'natural' ? 22 : m.lash === 'full' ? 34 : 42, a = lerp(-2.0, -.45, t), d = shut ? -1 : 1;
      x.lineWidth = 6; x.beginPath(); x.moveTo(X, shut ? 34 - 26 * Math.abs(t - .5) : Y); x.quadraticCurveTo(X + Math.cos(a) * l * .7, (shut ? 34 : Y) + d * Math.sin(a) * l * .4, X + Math.cos(a) * l, (shut ? 34 : Y) + d * Math.sin(a) * l); x.stroke();
    }
    if (m.lash === 'dolly' && !shut) for (let i = 0; i < 4; i++) { x.lineWidth = 4; x.beginPath(); x.moveTo(10 + i * 20, 46 - i * 8); x.lineTo(16 + i * 24, 64 - i * 8); x.stroke(); }
    // brows
    x.strokeStyle = lum(hc) > .7 ? shade(hc, -.45) : shade(hc, -.25); x.globalAlpha = .9;
    const th = { soft: 13, bold: 24, thin: 8, straight: 17 }[m.brow];
    for (let i = 0; i < 16; i++) { const t = i / 15, X = lerp(-88, 112, t), Y = m.brow === 'straight' ? -146 - 8 * Math.sin(t * PI) : -138 - 34 * Math.sin(Math.min(1, t * 1.25) * PI * .62) + (t > .7 ? (t - .7) * 62 : 0); x.lineWidth = th * (1 - .65 * t * t); x.beginPath(); x.moveTo(X, Y); x.lineTo(X + 15, Y - (t < .6 ? 3 : -3)); x.stroke(); }
    x.globalAlpha = 1; x.restore();
  }
  // nose
  x.strokeStyle = dark; x.globalAlpha = .4; x.lineWidth = 7; for (const s of [-1, 1]) { x.beginPath(); x.arc(512 + s * 20, 656, 9, s > 0 ? -.4 : PI * .5, s > 0 ? PI * .5 : PI + .4); x.stroke(); } x.globalAlpha = 1;
  // lips
  x.translate(512, 752); x.scale(1.14, 1.14); x.translate(-512, -752);
  const lip = m.lip === 'bare' ? shade(L.skin, -.22) : m.lipc, W = 74, Y = 752, E = Y - 12;
  const up = () => { x.beginPath(); x.moveTo(512 - W, E); x.bezierCurveTo(480, Y - 34, 494, Y - 32, 512, Y - 20); x.bezierCurveTo(530, Y - 32, 544, Y - 34, 512 + W, E); x.quadraticCurveTo(512, Y + 14, 512 - W, E); };
  const lo = () => { x.beginPath(); x.moveTo(512 - W, E); x.quadraticCurveTo(512, Y + 14, 512 + W, E); x.bezierCurveTo(548, Y + 44, 476, Y + 44, 512 - W, E); };
  x.globalAlpha = m.lip === 'bare' ? .8 : m.lip === 'tint' ? .72 : 1;
  x.fillStyle = m.lip === 'bare' ? lip : shade(m.lipc, -.16); up(); x.fill(); x.fillStyle = lip; lo(); x.fill();
  if (m.lip === 'ombre') { x.save(); lo(); x.clip(); blob(512, Y + 14, 60, 26, '#ffffff', .5); x.restore(); }
  x.globalAlpha = 1;
  x.strokeStyle = m.lip === 'bare' ? dark : shade(m.lipc, -.55); x.lineWidth = 5; x.beginPath(); x.moveTo(512 - W - 5, E - 5); x.quadraticCurveTo(512, Y + 15, 512 + W + 5, E - 5); x.stroke();
  if (m.lip === 'gloss' || m.lip === 'glitter') { x.strokeStyle = 'rgba(255,255,255,.85)'; x.lineWidth = 8; x.beginPath(); x.moveTo(488, Y + 22); x.quadraticCurveTo(512, Y + 28, 534, Y + 22); x.stroke(); }
  if (m.lip === 'glitter') { const r = rnd(4); x.save(); lo(); x.clip(); for (let i = 0; i < 40; i++) { x.fillStyle = '#fff'; x.beginPath(); x.arc(440 + r() * 144, Y + r() * 40, 1.5 + r() * 2.5, 0, TAU); x.fill(); } x.restore(); }
  x.setTransform(k, 0, 0, k, 0, 0);
  // extras
  const star = (X, Y, r, c) => { x.fillStyle = c; x.beginPath(); for (let i = 0; i < 10; i++) { const q = i % 2 ? r * .45 : r, a = i * PI / 5 - PI / 2; x.lineTo(X + Math.cos(a) * q, Y + Math.sin(a) * q); } x.fill(); };
  if (m.extra === 'freckles') { const r = rnd(21); x.fillStyle = dark; for (let i = 0; i < 38; i++) { x.globalAlpha = .3 + r() * .35; x.beginPath(); x.arc(512 + (r() - .5) * 470, 600 + (r() - .5) * 85, 3 + r() * 3.5, 0, TAU); x.fill(); } x.globalAlpha = 1; }
  if (m.extra === 'mole') { x.fillStyle = '#3b1c1c'; x.beginPath(); x.arc(612, 706, 8, 0, TAU); x.fill(); }
  for (const s of [-1, 1]) {
    if (m.extra === 'gems') for (let i = 0; i < 5; i++) { const X = 512 + s * (150 + i * 38), Y = 628 - i * i * 3; x.fillStyle = '#bfeaff'; x.beginPath(); x.arc(X, Y, 10, 0, TAU); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.arc(X - 3, Y - 3, 5, 0, TAU); x.fill(); }
    if (m.extra === 'stars') { star(512 + s * 265, 618, 27, '#ffc93d'); star(512 + s * 215, 656, 16, '#fff3c0'); star(512 + s * 305, 575, 14, '#fff3c0'); }
    if (m.extra === 'hearts') { const X = 512 + s * 245, Y = 640; x.fillStyle = '#f0315f'; x.beginPath(); x.moveTo(X, Y + 24); x.bezierCurveTo(X - 42, Y - 6, X - 18, Y - 34, X, Y - 11); x.bezierCurveTo(X + 18, Y - 34, X + 42, Y - 6, X, Y + 24); x.fill(); }
  }
}

/* ---------- hair (skull-centred coordinates) ---------- */
const hairline = curve([[0, .68], [.6, .57], [.98, .16], [1.3, -.26], [1.65, -.3], [2.2, -.72], [PI, -.85]]);
function capHair(vol = .1, o = {}) {
  const g = new THREE.SphereGeometry(1, 96, 72), p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), az = Math.atan2(Math.abs(x), z), el = Math.asin(clamp(y, -1, 1));
    const hl = hairline(az), sl = Math.min(4, Math.abs(hairline(az + .02) - hl) / .02), m = smooth(-.05, .08, (el - hl - (o.high || 0)) / Math.sqrt(1 + sl * sl)), q = headPoint(x, y, z);
    let k = lerp(.9, 1.03 + vol * (.55 + .45 * smooth(-.2, .7, y)), m);
    if (o.part !== undefined && y > .3) k -= .03 * Math.exp(-(((x - o.part) / .035) ** 2)) * smooth(-.35, .2, z);
    p.setXYZ(i, q[0] * k, q[1] * k, q[2] * k); uv.setXY(i, Math.atan2(x, z) / TAU * 6, y);
  }
  g.computeVertexNormals(); return g;
}
function drape(o) {
  const { len = .5, w = .172, d = .172, span = 1.85, span2 = 1.12, wave = 0, freq = 3, rip = .025, tip = .75, y0 = .09 } = o;
  return surf(28, 60, (a, t) => {
    const s = lerp(span, span2, smooth(.1, .45, t * len / .5)), A = a * s, y = y0 - t * (len + .02 * Math.cos(a * 9));
    const e = t > .75 ? lerp(1, tip, ((t - .75) / .25) ** 2) : 1, r = lerp(.72, 1, smooth(0, .16, t)) * (1 + rip * Math.cos(a * 22) + wave * Math.sin(t * freq * TAU + Math.cos(a * 3) * 1.2) * t);
    return [Math.sin(A) * w * r * e, y, -Math.cos(A) * d * r * (1 - .1 * Math.sin(t * PI))];
  }, { a0: -1, a1: 1, ru: 6 });
}
const bangs = (n = 7, end = .052, sw = 0) => merge(Array.from({ length: n }, (_, i) => {
  const u = n > 1 ? i / (n - 1) * 2 - 1 : 0, x = u * .108;
  return lock([[x * .45, .175, .06], [x * .85 + sw * .02, .15, .135 - .03 * u * u], [x + sw * .035, .095, .164 - .05 * u * u], [x * 1.04 + sw * .05, end - .018 * u * u, .17 - .062 * u * u]], t => .032 * Math.sin(lerp(.7, 2.8, t)), .36, 10, 14);
}));
const curlBalls = (n, f, r0, r1, seed = 5) => { const r = rnd(seed), a = []; for (let i = 0; i < n; i++) { const p = f(i / n, r, i); if (p) a.push(ball(lerp(r0, r1, r()), p[0], p[1], p[2], 1, 1, 1, 7)); } return merge(a); };
const fib = (i, n) => { const y = 1 - 2 * (i + .5) / n, r = Math.sqrt(1 - y * y), a = i * 2.39996; return [Math.sin(a) * r, y, Math.cos(a) * r]; };
const frame = (len = .34) => merge([-1, 1].map(s => lock([[s * .05, .15, .11], [s * .125, .09, .1], [s * .15, -.04, .075], [s * .145, -.2, .075], [s * .125, -len, .115]], t => .034 * Math.sin(lerp(.5, 2.8, t)), .55, 12)));
const braid = (x, y, z, n, dx, dz, r = .034) => merge(Array.from({ length: n }, (_, i) => ball(r * (1 - .35 * i / n), x + dx * i + (i % 2 ? .009 : -.009), y - i * .034, z + dz * i, 1.05, .82, .9, 8)).concat(ball(r * .7, x + dx * n, y - n * .034 - .012, z + dz * n, .8, 1.6, .8, 8)));
const HAIR = {
  straight: () => [capHair(.09, { part: 0 }), drape({ len: .55 })],
  waves: () => [capHair(.12, { part: .25 }), drape({ len: .6, wave: .11, freq: 2.6, d: .18, w: .182 }), frame(.38)],
  bob: () => [capHair(.13), drape({ len: .235, span2: 1.75, w: .178, d: .178, tip: .92 }), bangs(8)],
  hime: () => [capHair(.1), drape({ len: .72, w: .176 }), bangs(9, .045), frame(.2)],
  pony: () => [capHair(.05), ball(.045, 0, .12, -.165), lock([[0, .12, -.17], [0, .15, -.26], [0, .02, -.32], [0, -.2, -.29], [0, -.42, -.3]], t => .068 * Math.sin(lerp(.45, 2.95, t)), .8, 14)],
  buns: () => [capHair(.06, { part: 0 }), ball(.074, .125, .165, -.02), ball(.074, -.125, .165, -.02), bangs(5, .06), frame(.24)],
  braids: () => [capHair(.07, { part: 0 }), braid(.15, -.07, .02, 12, -.002, .009), braid(-.15, -.07, .02, 12, .002, .009)],
  pixie: () => [capHair(.13), bangs(7, .045, 1.1), merge([-1, 1].map(s => lock([[s * .13, .06, .06], [s * .152, -.02, .055], [s * .148, -.085, .045]], t => .02 * Math.sin(lerp(.7, 3, t)), .5)))],
  afro: () => [capHair(.3), curlBalls(260, (t, r, i) => { const d = fib(i, 260), az = Math.atan2(Math.abs(d[0]), d[2]), el = Math.asin(d[1]); return el < hairline(az) + .02 ? null : [d[0] * .245, d[1] * .235 + .035, d[2] * .235 - .02]; }, .036, .05)],
  curls: () => [capHair(.17, { part: .2 }), curlBalls(210, (t, r) => { const a = (r() * 2 - 1) * lerp(1.95, 1.2, smooth(.15, .5, t)); return [Math.sin(a) * (.17 + r() * .03), .08 - t * .52, -Math.cos(a) * (.165 + r() * .035)]; }, .03, .045)],
  topknot: () => [capHair(.05), ball(.085, 0, .235, -.045, 1, .85, 1), lock([[.06, .22, -.1], [0, .19, .04], [-.06, .22, -.1]], .02), frame(.2)],
  fade: () => [capHair(.02, { high: .05 }), curlBalls(150, (t, r, i) => { const d = fib(i, 330); return d[1] < .5 ? null : [d[0] * .15, d[1] * .185, d[2] * .16]; }, .022, .032)],
  halfup: () => [capHair(.1), drape({ len: .5, wave: .06, freq: 2 }), lock([[0, .1, -.17], [0, .13, -.235], [0, 0, -.25], [0, -.16, -.22]], t => .055 * Math.sin(lerp(.5, 2.9, t)), .8, 12), ball(.03, 0, .115, -.175), frame(.3)]
};

/* ---------- garments ---------- */
// k: { B: body surface, s: shape, add(part, geo, material), M: this piece's material, tint(c, finish) }
const both = f => { f('L', -1); f('R', 1); };
function sleeves(k, len, off, m = k.M, puff = 0) {
  const q = k.s.limb;
  both(S => {
    k.add('arm' + S, ball(.0465 * q + off + puff * .55, 0, 0, 0, 1, 1, 1, 12), m);
    const t1 = Math.min(1, len);
    k.add('arm' + S, limb(upR, UP, q, t => off + puff * Math.sin(Math.min(1, t * 1.1) * PI), 0, t1), m);
    if (len > 1) { k.add('fore' + S, ball(.034 * q + off, 0, 0, 0, 1, 1, 1, 10), m); k.add('fore' + S, limb(foreR, FORE, q, t => off + .012 * t, 0, len - 1), m); }
  });
}
function legs(k, len, o0, o1, m = k.M) { // len 0..2: thigh then shin
  const q = k.s.limb;
  k.add('body', shell(k.B, -.099, .165, o0, { deep: 1 }), m);
  both(S => {
    k.add('leg' + S, limb(thighR, THIGH, q, t => lerp(o0, len > 1 ? lerp(o0, o1, .4) : o1, t), 0, Math.min(1, len)), m);
    if (len > 1) { k.add('shin' + S, ball(.052 * q + lerp(o0, o1, .4), 0, 0, 0, 1, 1, 1, 12), m); k.add('shin' + S, limb(shinR, SHIN, q, t => lerp(lerp(o0, o1, .4), o1 + .015, t), 0, len - 1), m); }
  });
}
const waistband = (k, c, y = .155, h = .03, off = .014) => k.add('body', shell(k.B, y, y + h, off), k.tint(c || k.c2, 'leather'));
const open = { a0: .2, a1: TAU - .2 };
function jacket(k, o) {
  const { off = .024, boxy = .01 } = o, y0 = k.hem(o.y0);
  k.add('body', shell(k.B, y0, .462, t => off + boxy * (1 - t), open), k.M); sleeves(k, 1.94, .016);
}
const strap = (k, m = k.M) => both((S, s) => k.add('body', lock([[s * .075, .385, .1], [s * .085, .45, .055], [s * .085, .45, -.05], [s * .07, .385, -.09]], .009, 1, 8), m));
const bodice = (k, y0 = .14, y1 = .385, off = .008) => { k.add('body', shell(k.B, y0, y1, off), k.M); strap(k); };
const G = {
  tee: k => { k.add('body', shell(k.B, .15, .466, .011), k.M); sleeves(k, .62, .011); },
  tank: k => { k.add('body', shell(k.B, .15, .4, .009), k.M); strap(k); },
  puff: k => { k.add('body', shell(k.B, .15, .47, .012), k.M); sleeves(k, .95, .01, k.M, .042); k.add('body', new THREE.TorusGeometry(.052, .014, 8, 24).rotateX(PI / 2).translate(0, .474, 0), k.tint(k.c2)); },
  hoodie: k => {
    k.add('body', shell(k.B, k.hem(-.06), .47, t => .026 + .012 * Math.sin(t * PI)), k.M); sleeves(k, 1.95, .02);
    k.add('body', new THREE.TorusGeometry(.082, .036, 10, 24).rotateX(1.25).translate(0, .468, -.028), k.M);
    k.add('body', shell(k.B, k.hem(0), k.hem(0) + .11, .046, { a0: -.75, a1: .75 }), k.M);
    both((S, s) => k.add('body', rod(.004, .004, .11, s * .025, .4, .145), k.tint(k.c2)));
  },
  turtle: k => { k.add('body', shell(k.B, .15, .545, t => .01 + (t > .92 ? .008 : 0)), k.M); sleeves(k, 1.95, .009); },
  knit: k => {
    k.add('body', shell(k.B, k.hem(-.04), .478, (t, a) => .024 + .003 * Math.cos(a * 26)), k.M); sleeves(k, 1.9, .02);
    k.add('body', new THREE.TorusGeometry(.055, .015, 8, 24).rotateX(PI / 2).translate(0, .474, 0), k.M);
  },
  blazer: k => {
    k.add('body', shell(k.B, .15, .47, .01), k.tint(k.c2)); jacket(k, { y0: -.09, off: .022, boxy: .014 });
    both((S, s) => k.add('body', lock([[s * .055, .47, .01], [s * .062, .41, .108], [s * .03, .3, .142], [s * .022, .2, .115]], t => .03 * Math.sin(lerp(.5, 2.8, t)), .28), k.M));
    k.add('body', merge([.15, .08].map(y => ball(.009, .03, y, .128))), k.tint('#d9b45b', 'metal'));
  },
  halter: k => { k.add('body', shell(k.B, .15, .39, .01), k.M); k.add('body', lock([[-.06, .38, .098], [-.05, .46, .045], [0, .482, -.058], [.05, .46, .045], [.06, .38, .098]], .011, 1, 8, 28), k.M); },
  biker: k => {
    k.add('body', shell(k.B, .15, .46, .01), k.tint(k.c2)); jacket(k, { y0: .03, off: .026, boxy: .004 });
    both((S, s) => k.add('body', lock([[s * .05, .47, .02], [s * .085, .42, .105], [s * .07, .33, .142]], t => .036 * Math.sin(lerp(.5, 2.8, t)), .3), k.M));
    k.add('body', lock([[.036, .36, .14], [.032, .2, .115], [.034, .04, .13]], .005, 1, 6), k.tint('#d8dbe2', 'metal')); k.add('body', shell(k.B, k.hem(.03), k.hem(.03) + .025, .036, open), k.M);
  },
  varsity: k => {
    k.add('body', shell(k.B, .15, .465, .01), k.tint(k.c2)); k.add('body', shell(k.B, k.hem(.01), .46, .028, open), k.M);
    sleeves(k, 1.94, .02, k.tint(k.c2, 'leather')); k.add('body', shell(k.B, k.hem(.01) - .025, k.hem(.01) + .012, .024, open), k.tint(k.c2)); k.add('body', new THREE.TorusGeometry(.06, .016, 8, 24).rotateX(1.4).translate(0, .468, -.006), k.tint(k.c2));
    k.add('body', new THREE.TorusGeometry(.022, .007, 8, 20).translate(.075, .335, .135), k.tint(k.c2));
  },
  jeans: k => { legs(k, 1.96, .011, .012); waistband(k, '#7a4a2a'); },
  shorts: k => { legs(k, .58, .014, .03); waistband(k); },
  pleat: k => { k.add('body', skirt(k.B, .18, -.24, { flare: .11, amp: .05, n: 22 }), k.M); waistband(k, k.c, .16); },
  wide: k => { legs(k, 1.97, .013, .062); waistband(k, k.c); },
  cargo: k => { legs(k, 1.93, .026, .034); waistband(k, k.c2); both((S, s) => { k.add('leg' + S, box(.035, .13, .1, s * .1 * k.s.limb, -.3, 0), k.M); k.add('leg' + S, box(.04, .035, .104, s * .101 * k.s.limb, -.245, 0), k.M); }); },
  maxi: k => { k.add('body', skirt(k.B, .18, -.84, { flare: .2, amp: .06, n: 12 }), k.M); waistband(k, k.c); },
  midi: k => { k.add('body', skirt(k.B, .18, -.52, { flare: .09, amp: .035, n: 8 }), k.M); waistband(k, k.c); },
  leatherpants: k => { legs(k, 1.98, .007, .006); waistband(k, '#1d1a20'); k.add('body', box(.045, .032, .012, 0, .17, .098), k.tint('#e2e4ea', 'metal')); },
  sundress: k => { bodice(k); k.add('body', skirt(k.B, .19, -.36, { flare: .16, amp: .06, n: 14 }), k.M); k.add('body', shell(k.B, .165, .195, .014), k.tint(k.c2)); },
  swimsuit: k => { k.add('body', shell(k.B, -.099, .385, .007, { deep: 1 }), k.M); strap(k); k.add('body', shell(k.B, .165, .185, .009), k.tint(k.c2)); },
  trunks: k => { legs(k, .72, .016, .034); waistband(k, k.c2, .15, .022); },
  shift: k => { k.add('body', shell(k.B, .1, .466, .013), k.M); sleeves(k, .4, .014); k.add('body', skirt(k.B, .24, -.27, { flare: .09, pow: .9 }), k.M); k.add('body', new THREE.TorusGeometry(.055, .018, 8, 24).rotateX(PI / 2).translate(0, .47, 0), k.tint(k.c2)); },
  slip: k => { bodice(k, .1, .39, .007); k.add('body', skirt(k.B, .2, -.86, { flare: .1, hug: .45, amp: .02, n: 7 }), k.M); },
  ball: k => {
    bodice(k); k.add('body', skirt(k.B, .2, -.88, { flare: .46, pow: .62, amp: .045, n: 16 }), k.M);
    k.add('body', skirt(k.B, .195, -.4, { flare: .42, pow: .6, amp: .07, n: 11 }), k.tint(k.c2, 'sheer')); k.add('body', shell(k.B, .165, .2, .017), k.tint(k.c2, 'satin'));
    k.add('body', merge([-1, 1].map(s => ball(.04, s * .05, .18, -.13, 1.3, .8, .6))), k.tint(k.c2, 'satin'));
  },
  tulle: k => {
    bodice(k); for (const [y, f] of [[-.24, .26], [-.46, .33], [-.68, .4]]) k.add('body', skirt(k.B, .2, y, { flare: f, pow: .7, amp: .07, n: 19 }), k.tint(k.c, 'sheer'));
    k.add('body', skirt(k.B, .2, -.62, { flare: .22, pow: .8 }), k.M); k.add('body', merge(Array.from({ length: 9 }, (_, i) => { const p = k.B(i / 9 * TAU, .18, .02); return ball(.02, p[0], p[1], p[2], 1, 1, 1, 7); })), k.tint(k.c2));
  },
  mermaid: k => { bodice(k, .1, .395, .007); k.add('body', skirt(k.B, .2, -.87, { flare: .3, hug: .58, amp: .06, n: 10 }), k.M); k.add('body', shell(k.B, .37, .4, .014), k.tint(k.c2, 'satin')); },
  jumpsuit: k => { k.add('body', shell(k.B, .1, .43, .01), k.M); sleeves(k, 1.95, .012, k.M); legs(k, 1.97, .01, .075); k.add('body', shell(k.B, .15, .19, .017), k.tint('#e0b84f', 'metal')); },
  tux: k => {
    k.add('body', shell(k.B, .0, .49, .008), k.tint(k.c2)); jacket(k, { y0: -.1, off: .021, boxy: .012 }); legs(k, 1.97, .012, .024);
    both((S, s) => { k.add('body', lock([[s * .052, .475, .02], [s * .066, .4, .11], [s * .035, .28, .138], [s * .02, .17, .112]], t => .032 * Math.sin(lerp(.6, 2.8, t)), .25), k.tint('#17141b', 'satin')); k.add('body', ball(.024, s * .024, .475, .058, 1.1, .8, .5, 8), k.tint('#17141b', 'satin')); });
  },
  coat: k => {
    k.add('body', shell(k.B, .1, .47, .026), k.M); sleeves(k, 1.9, .024); k.add('body', skirt(k.B, .26, -.42, { flare: .12, amp: .02, n: 8 }), k.M);
    k.add('body', shell(k.B, .15, .19, .036), k.tint(k.c2, 'leather'));
    k.add('body', curlBalls(34, (t, r, i) => [Math.sin(i / 34 * TAU) * .085, .468, Math.cos(i / 34 * TAU) * .082], .028, .036), k.tint(k.c2)); both(S => k.add('fore' + S, curlBalls(12, (t, r, i) => [Math.sin(i / 12 * TAU) * .045, -.2, Math.cos(i / 12 * TAU) * .045], .02, .026), k.tint(k.c2)));
    k.add('body', merge([.35, .28, .05].map(y => ball(.012, .0, y, .162))), k.tint('#d9b45b', 'metal'));
  }
};
const FOOT = {
  sneaker: { h: .02, f: k => { k.foot(foot(.008, { top: 1.02 }), k.M); k.foot(foot(.012, { top: .15, sole: .022 }), k.tint('#ffffff')); k.foot(merge([.02, .045, .07].map(z => box(.05, .007, .01, 0, -.005 - (z - .02) * .55, z))), k.tint(k.c2)); } },
  flat: { h: .004, f: k => { k.foot(foot(.006, { top: .6, sole: .004 }), k.M); k.foot(ball(.014, 0, -.038, .098, 1.5, .8, .8, 8), k.tint(k.c2)); } },
  loafer: { h: .014, f: k => { k.foot(foot(.008, { top: .84 }), k.M); k.foot(foot(.009, { top: .1, sole: .016 }), k.tint('#2b1a18')); k.foot(box(.062, .012, .022, 0, -.022, .06), k.tint('#d9b45b', 'metal')); } },
  block: { h: .07, f: k => { k.foot(foot(.006, { top: .55, sole: .006 }), k.M); k.heel(.019, .021); k.foot(new THREE.TorusGeometry(.038, .006, 6, 20).rotateX(PI / 2).translate(0, .012, -.004), k.M); } },
  stiletto: { h: .095, f: k => { k.foot(foot(.006, { top: .5, sole: .005, toe: .02 }), k.M); k.heel(.013, .005); } },
  boot: { h: .04, f: k => { k.foot(foot(.011, { sole: .01 }), k.M); k.heel(.026, .026); k.shaft(.62, .016); } },
  knee: { h: .07, f: k => { k.foot(foot(.01, { sole: .008 }), k.M); k.heel(.02, .02); k.shaft(.04, .011); } },
  platform: { h: .1, flat: 1, f: k => { k.foot(foot(.01, { top: .9 }), k.M); k.foot(foot(.014, { top: .1, sole: .1 }), k.tint(k.c2, 'leather')); k.foot(new THREE.TorusGeometry(.04, .009, 6, 20).rotateX(PI / 2).translate(0, .016, -.004), k.M); } },
  cowboy: { h: .045, f: k => { k.foot(foot(.011, { sole: .008, toe: .025 }), k.M); k.heel(.025, .02); k.shaft(.3, .02); both(S => k.add('shin' + S, new THREE.TorusGeometry(.076 * k.s.limb, .005, 6, 24).rotateX(PI / 2).translate(0, -.14, 0), k.tint(k.c2))); } }
};
const ACC = {
  tiara: k => { const a = []; for (let i = -4; i <= 4; i++) { const u = i * .2, h = .06 - Math.abs(i) * .009; a.push(new THREE.ConeGeometry(.013, h, 6).translate(Math.sin(u) * .155, .125 + h / 2, Math.cos(u) * .15)); } k.add('skull', merge(a), k.tint(k.c, 'metal')); k.add('skull', new THREE.TorusGeometry(.157, .007, 8, 40, PI).rotateX(PI / 2).translate(0, .125, 0), k.tint(k.c, 'metal')); k.add('skull', merge([-2, 0, 2].map(i => ball(.012, Math.sin(i * .2) * .163, .136, Math.cos(i * .2) * .163, 1, 1, 1, 8))), k.tint(k.c2 || '#ff5c8a', 'gem')); },
  beret: k => k.add('skull', merge([ball(.19, .035, .165, -.01, 1.03, .34, 1.02), rod(.006, .006, .035, .04, .24, -.01)]), k.M),
  sunhat: k => { k.add('skull', surf(10, 48, (a, t) => { const r = .16 + t * .2; return [Math.sin(a) * r, .115 - .055 * t * t + .012 * Math.cos(a * 3) * t, Math.cos(a) * r]; }, { ru: 4 }), k.M); k.add('skull', surf(10, 32, (a, t) => [Math.sin(a) * .172 * Math.cos(t * 1.57) ** .35, .11 + .13 * t, Math.cos(a) * .178 * Math.cos(t * 1.57) ** .35]), k.M); k.add('skull', new THREE.TorusGeometry(.172, .014, 8, 40).rotateX(PI / 2).translate(0, .135, 0), k.tint(k.c2, 'satin')); },
  cat: k => both((S, s) => { k.add('skull', new THREE.ConeGeometry(.05, .1, 4).rotateY(PI / 4).scale(1, 1, .5).rotateZ(-s * .35).translate(s * .098, .215, .02), k.M); k.add('skull', new THREE.ConeGeometry(.03, .065, 4).rotateY(PI / 4).scale(1, 1, .4).rotateZ(-s * .35).translate(s * .097, .208, .037), k.tint(k.c2)); }),
  flowers: k => { const cs = [k.c, k.c2 || '#ffffff', '#ffd35c']; for (let q = 0; q < 3; q++) k.add('skull', merge(Array.from({ length: 5 }, (_, i) => { const u = (i * 3 + q) / 15 * TAU; return ball(.031, Math.sin(u) * .168, .125 + .01 * Math.cos(u), Math.cos(u) * .172, 1, .8, 1, 7); })), k.tint(cs[q])); k.add('skull', new THREE.TorusGeometry(.165, .012, 6, 40).rotateX(PI / 2).translate(0, .118, 0), k.tint('#5d9b62')); },
  beanie: k => { k.add('skull', surf(14, 40, (a, t) => [Math.sin(a) * .176 * Math.cos(t * 1.57) ** .5 * (1 + .01 * Math.cos(a * 24)), .075 + .17 * t, Math.cos(a) * .182 * Math.cos(t * 1.57) ** .5], { ru: 3 }), k.M); k.add('skull', new THREE.TorusGeometry(.172, .022, 8, 40).rotateX(PI / 2).scale(1, 1.3, 1.03).translate(0, .085, 0), k.tint(k.c2)); k.add('skull', ball(.04, 0, .262, 0), k.tint(k.c2)); },
  bow: k => k.add('skull', merge([ball(.055, .06, .2, -.03, 1.1, .8, .45), ball(.055, -.06, .2, -.03, 1.1, .8, .45), ball(.022, 0, .2, -.022)]), k.M),
  round: k => shades(k, 0), cateye: k => shades(k, 1), starshades: k => shades(k, 2),
  pearls: k => k.add('body', merge(Array.from({ length: 26 }, (_, i) => { const u = i / 26 * TAU; return ball(.0105, Math.sin(u) * .068, .468 - .022 * Math.cos(u), .008 + Math.cos(u) * .066, 1, 1, 1, 7); })), k.tint(k.c, 'gem')),
  choker: k => { k.add('body', surf(3, 28, (a, t) => [Math.sin(a) * .047, .525 + t * .018, Math.cos(a) * .047]), k.tint(k.c, 'satin')); k.add('body', ball(.011, 0, .527, .051), k.tint(k.c2 || '#ff5c8a', 'gem')); },
  scarf: k => { k.add('body', new THREE.TorusGeometry(.068, .032, 10, 28).rotateX(PI / 2).translate(0, .495, .006), k.M); k.add('body', surf(12, 12, (a, t) => [.045 + Math.sin(a) * .036, .48 - t * .32, .135 + Math.cos(a) * .012 + .012 * Math.sin(t * 3)]), k.M); },
  chain: k => { k.add('body', new THREE.TorusGeometry(.085, .008, 8, 36).scale(1, 1.25, 1).rotateX(-.42).translate(0, .4, .082), k.tint(k.c, 'metal')); k.add('body', ball(.02, 0, .3, .152, 1, 1, .5), k.tint(k.c, 'metal')); },
  hoops: k => both((S, s) => k.add('skull', new THREE.TorusGeometry(.03, .0045, 8, 24).rotateY(PI / 2).translate(s * .155, -.082, .005), k.tint(k.c, 'metal'))),
  drops: k => both((S, s) => k.add('skull', merge([ball(.009, s * .154, -.052, .005), new THREE.OctahedronGeometry(.017).scale(.8, 1.6, .8).translate(s * .155, -.09, .005)]), k.tint(k.c, 'gem'))),
  tote: k => { k.add('foreL', box(.085, .2, .22, 0, -.44, .0), k.M); k.add('foreL', new THREE.TorusGeometry(.065, .007, 6, 20, PI).rotateY(PI / 2).translate(0, -.34, 0), k.tint(k.c2, 'leather')); },
  mini: k => { k.add('foreL', box(.07, .1, .15, 0, -.4, 0), k.M); k.add('foreL', box(.076, .045, .154, 0, -.368, 0), k.M); k.add('foreL', new THREE.TorusGeometry(.055, .008, 8, 20, PI).rotateY(PI / 2).translate(0, -.345, 0), k.M); k.add('foreL', ball(.012, -.041, -.39, 0), k.tint('#e0b84f', 'metal')); },
  clutch: k => { k.add('foreL', box(.032, .1, .19, 0, -.31, .02), k.M); k.add('foreL', box(.036, .01, .194, 0, -.26, .02), k.tint('#e0b84f', 'metal')); },
  wings: k => both((S, s) => {
    const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.bezierCurveTo(.12, .3, .4, .42, .52, .36); sh.bezierCurveTo(.5, .18, .4, .06, .26, .0); sh.bezierCurveTo(.36, -.08, .36, -.26, .26, -.34); sh.bezierCurveTo(.14, -.3, .04, -.16, 0, 0);
    k.add('wing' + S, new THREE.ShapeGeometry(sh, 16).scale(s, 1, 1), k.tint(k.c, 'fairy'));
    k.add('wing' + S, lock([[0, 0, .002], [s * .15, .2, .002], [s * .5, .355, .002]], t => .009 * (1 - t) + .002, 1, 6), k.tint(k.c2 || '#ffffff', 'satin'));
  }),
  cape: k => { k.add('body', Object.assign(surf(20, 40, (a, t) => { const y = .445 - t * 1.18, r = lerp(.15, .33, t ** .7) * (1 + .05 * t * Math.cos(a * 9)); return [Math.sin(a) * r * 1.1, y, -.0 - Math.cos(a) * (r * .8 + .02)]; }, { a0: -1.45, a1: 1.45, ru: 3, rv: 4 }), {}), k.M); k.add('body', new THREE.TorusGeometry(.072, .018, 8, 28).rotateX(PI / 2).translate(0, .468, 0), k.tint(k.c2, 'satin')); }
};
const crown = (r, y0, h, k = .45) => surf(14, 40, (a, t) => [Math.sin(a) * r * Math.cos(t * 1.57) ** k, y0 + h * t, Math.cos(a) * r * 1.03 * Math.cos(t * 1.57) ** k], { ru: 3 });
const starGeo = (R, d = .008) => { const s = new THREE.Shape(); for (let i = 0; i <= 10; i++) { const q = i % 2 ? R * .45 : R, a = i * PI / 5 + PI / 2; i ? s.lineTo(Math.cos(a) * q, Math.sin(a) * q) : s.moveTo(Math.cos(a) * q, Math.sin(a) * q); } return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }); };
const band = (r, y, h, off = 0) => surf(4, 28, (a, t) => [Math.sin(a) * (r + off), y + (t - .5) * h, Math.cos(a) * (r + off)]);
const rose = (x, y, z, r) => merge([ball(r * .55, x, y, z, 1, 1, 1, 7), ...Array.from({ length: 6 }, (_, i) => { const a = i / 6 * TAU; return ball(r * .55, x + Math.cos(a) * r * .55, y + Math.sin(a) * r * .55, z - r * .15, 1, 1, .7, 7); })]);
Object.assign(ACC, {
  cap: k => { k.add('skull', crown(.176, .07, .165), k.M); k.add('skull', surf(8, 24, (a, t) => { const q = .172 + t * .115; return [Math.sin(a) * q * .82, .078 - .03 * t * t - .02 * Math.abs(Math.sin(a)) * t, Math.cos(a) * q]; }, { a0: -.95, a1: .95 }), k.tint(k.c2)); k.add('skull', ball(.012, 0, .236, 0), k.tint(k.c2)); k.add('skull', starGeo(.028).translate(0, .135, .168), k.tint(k.c2)); },
  bucket: k => { k.add('skull', surf(12, 40, (a, t) => { const q = t < .6 ? lerp(.185, .15, t / .6) : .15 * Math.sqrt(1 - ((t - .6) / .4) ** 2); return [Math.sin(a) * q, .075 + (t < .6 ? t / .6 * .13 : .13 + (t - .6) * .02), Math.cos(a) * q * 1.03]; }, { ru: 3 }), k.M); k.add('skull', surf(6, 40, (a, t) => { const q = .184 + t * .07; return [Math.sin(a) * q, .08 - t * .075, Math.cos(a) * q * 1.03]; }, { ru: 4 }), k.M); k.add('skull', band(.182, .092, .02, .003), k.tint(k.c2)); },
  headband: k => k.add('skull', new THREE.TorusGeometry(.17, .017, 10, 40, PI).scale(1, 1.13, 1).translate(0, .012, .012), k.M),
  sweatband: k => { k.add('skull', surf(5, 40, (a, t) => [Math.sin(a) * (.166 + .008 * Math.sin(t * PI)), .075 + t * .045, Math.cos(a) * (.172 + .008 * Math.sin(t * PI))]), k.M); k.add('skull', surf(2, 40, (a, t) => [Math.sin(a) * .1755, .092 + t * .012, Math.cos(a) * .1815]), k.tint(k.c2)); },
  clips: k => both((S, s) => [[.12, .13, .09], [.085, .175, .085]].forEach(([x, y, z], i) => { const c = [k.c, k.c2 || '#ff5c9a'][i]; k.add('skull', merge([-1, 1].flatMap(q => [ball(.017, s * x + q * .015, y + .008, z + .03, 1, 1.1, .35, 7), ball(.012, s * x + q * .012, y - .012, z + .034, 1, 1, .35, 7)])), k.tint(c, 'satin')); })),
  western: k => { k.add('skull', surf(8, 48, (a, t) => { const q = .165 + t * .17; return [Math.sin(a) * q, .1 + .085 * t * t * Math.abs(Math.sin(a)) ** 1.5 - .02 * t * Math.abs(Math.cos(a)), Math.cos(a) * q * 1.12]; }, { ru: 4 }), k.M); k.add('skull', surf(14, 36, (a, t) => { const q = .166 * (1 - .22 * t) * (t > .85 ? Math.sqrt(Math.max(0, 1 - ((t - .85) / .15) ** 2)) : 1); return [Math.sin(a) * q, .1 + .155 * t - .035 * smooth(.7, 1, t) * Math.exp(-((Math.sin(a) * q / .035) ** 2)), Math.cos(a) * q * 1.05]; }), k.M); k.add('skull', band(.167, .115, .018, .003), k.tint(k.c2, 'leather')); },
  fedora: k => { k.add('skull', surf(6, 44, (a, t) => { const q = .165 + t * .085; return [Math.sin(a) * q, .1 - .015 * t * Math.cos(a) + .02 * t * (Math.cos(a) < 0 ? -Math.cos(a) : 0), Math.cos(a) * q * 1.08]; }, { ru: 4 }), k.M); k.add('skull', surf(14, 36, (a, t) => { const q = .166 * (1 - .2 * t) * (t > .85 ? Math.sqrt(Math.max(0, 1 - ((t - .85) / .15) ** 2)) : 1); return [Math.sin(a) * q, .1 + .14 * t - .03 * smooth(.7, 1, t) * Math.exp(-((Math.sin(a) * q / .03) ** 2)), Math.cos(a) * q * 1.05]; }), k.M); k.add('skull', band(.166, .118, .032, .003), k.tint(k.c2, 'satin')); },
  phones: k => { k.add('skull', new THREE.TorusGeometry(.182, .012, 8, 36, PI).scale(1, 1.12, 1).translate(0, .01, 0), k.M); both((S, s) => { k.add('skull', rod(.052, .052, .035, 0, 0, 0, 22).rotateZ(PI / 2).translate(s * .172, -.02, 0), k.M); k.add('skull', rod(.032, .032, .006, 0, 0, 0, 20).rotateZ(PI / 2).translate(s * .193, -.02, 0), k.tint(k.c2, 'gem')); }); },
  bunnyears: k => both((S, s) => { const e = (r, z) => ball(r, 0, 0, 0, 1, 4.4, .55, 10).rotateZ(-s * .16).translate(s * .075, .31, z); k.add('skull', e(.032, -.01), k.M); k.add('skull', e(.02, .006), k.tint(k.c2)); }),
  halo: k => k.add('skull', new THREE.TorusGeometry(.12, .011, 10, 40).rotateX(PI / 2 - .15).translate(0, .31, -.01), k.tint(k.c, 'metal')),
  square: k => shades(k, 3), aviator: k => shades(k, 4), heartshades: k => shades(k, 5),
  goggles: k => { k.add('skull', surf(6, 28, (a, t) => { const e = Math.sin(t * PI) ** .4; return [Math.sin(a) * .166, -.012 + (t - .5) * .095 * (1 - .25 * Math.abs(a) / 1.15), Math.cos(a) * (.172 + .02 * e)]; }, { a0: -1.15, a1: 1.15 }), k.tint(k.c2, 'gem')); k.add('skull', surf(4, 40, (a, t) => [Math.sin(a) * .168, -.004 + t * .032, Math.cos(a) * .174], { a0: 1.1, a1: TAU - 1.1 }), k.M); },
  pendant: k => { k.add('body', new THREE.TorusGeometry(.066, .0022, 6, 40).scale(1, 1.35, 1).rotateX(-.42).translate(0, .415, .07), k.tint(k.c, 'metal')); k.add('body', merge([ball(.011, -.007, .338, .142, 1, 1, .6, 8), ball(.011, .007, .338, .142, 1, 1, .6, 8), new THREE.ConeGeometry(.0165, .022, 12).rotateX(PI).scale(1, 1, .6).translate(0, .324, .142)]), k.tint(k.c2 || '#e3372e', 'gem')); },
  bowtie: k => k.add('body', merge([-1, 1].map(s => new THREE.ConeGeometry(.026, .05, 14).rotateZ(s * PI / 2).scale(1, 1, .5).translate(s * .026, .478, .068)).concat(ball(.011, 0, .478, .072))), k.M),
  tie: k => { k.add('body', ball(.017, 0, .47, .07, 1, 1, .6), k.M); k.add('body', surf(14, 10, (a, t) => { const w = lerp(.012, .028, t) * (t > .92 ? (1 - t) / .08 : 1), y = .465 - t * .3, p = k.B(0, y, .034); return [Math.sin(a) * w, y, p[2] + Math.cos(a) * .005]; }), k.M); },
  bandana: k => k.add('body', surf(10, 32, (a, t) => { const f = Math.max(0, Math.cos(a)); return [Math.sin(a) * (.058 + .03 * t), .5 - t * (.03 + .1 * f ** 6), .004 + Math.cos(a) * (.056 + .04 * t + .03 * t * f)]; }, { ru: 2 }), k.M),
  lei: k => { const cs = [k.c, k.c2 || '#ffc93d', '#ffffff']; for (let q = 0; q < 3; q++) k.add('body', merge(Array.from({ length: 9 }, (_, i) => { const u = (i * 3 + q) / 27 * TAU, c = Math.cos(u); return ball(.024, Math.sin(u) * .098, .44 - .075 * Math.max(0, c) - .012 * Math.abs(c), .012 + c * (c > 0 ? .13 : .085), 1, .8, 1, 7); })), k.tint(cs[q])); },
  beads: k => { const cs = ['#e3372e', '#ffc93d', '#2fb7b0', '#7a3fb0', k.c]; cs.forEach((c, q) => k.add('body', merge(Array.from({ length: 7 }, (_, i) => { const u = (i * 5 + q) / 35 * TAU, z = Math.cos(u); return ball(.0085, Math.sin(u) * .07, .462 - .05 * Math.max(0, z), .008 + z * (z > 0 ? .098 : .064), 1, 1, 1, 6); })), k.tint(c, 'gem'))); },
  studs: k => both((S, s) => k.add('skull', ball(.0075, s * .16, -.052, .003, 1, 1, 1, 8), k.tint(k.c, 'gem'))),
  starsE: k => both((S, s) => k.add('skull', starGeo(.022, .005).rotateY(s * .9).translate(s * .157, -.09, .01), k.tint(k.c, 'metal'))),
  featherE: k => both((S, s) => { k.add('skull', ball(.006, s * .157, -.055, .004), k.tint('#d9b45b', 'metal')); k.add('skull', ball(.013, s * .16, -.115, .004, .3, 4, 1, 8), k.M); }),
  cherries: k => both((S, s) => { k.add('skull', merge([ball(.013, s * .157, -.105, .012), ball(.013, s * .16, -.115, -.012)]), k.tint(k.c, 'gem')); k.add('skull', merge([lock([[s * .156, -.055, .003], [s * .157, -.08, .01], [s * .157, -.097, .012]], .002, 1, 5, 5), lock([[s * .156, -.055, .003], [s * .159, -.085, -.008], [s * .16, -.105, -.012]], .002, 1, 5, 5)]), k.tint('#5d9b62')); }),
  watch: k => { k.add('foreR', band(.027, -.228, .018), k.tint(k.c, 'leather')); k.add('foreR', rod(.019, .019, .008, 0, 0, 0, 22).rotateZ(PI / 2).translate(.031, -.228, 0), k.tint(k.c2, 'metal')); k.add('foreR', rod(.015, .015, .002, 0, 0, 0, 20).rotateZ(PI / 2).translate(.036, -.228, 0), k.tint('#ffffff', 'gem')); },
  sportband: k => { k.add('foreR', band(.0275, -.228, .024), k.M); k.add('foreR', box(.01, .034, .03, .031, -.228, 0), k.M); k.add('foreR', box(.002, .026, .023, .037, -.228, 0), k.tint(k.c2, 'gem')); },
  bangles: k => k.add('foreR', merge([-.2, -.212, -.224, -.236].map((y, i) => new THREE.TorusGeometry(.031 + i % 2 * .002, .0032, 6, 26).rotateX(PI / 2 + (i % 2 ? .12 : -.1)).translate(0, y, 0))), k.tint(k.c, 'metal')),
  friend: k => [k.c, '#ffc93d', '#2fb7b0', '#7a3fb0'].forEach((c, i) => k.add('foreR', new THREE.TorusGeometry(.0285, .0035, 6, 24).rotateX(PI / 2).translate(0, -.205 - i * .009, 0), k.tint(c))),
  cuff: k => { k.add('foreR', band(.0285, -.215, .046), k.M); k.add('foreR', merge(Array.from({ length: 14 }, (_, i) => { const a = i / 7 * TAU; return ball(.0042, Math.sin(a) * .031, -.205 - (i > 6 ? .02 : 0), Math.cos(a) * .031, 1, 1, 1, 6); })), k.tint(k.c2 || '#cfd5e0', 'metal')); },
  corsage: k => { k.add('foreR', band(.0275, -.225, .012), k.tint('#ffffff', 'satin')); k.add('foreR', rose(0, 0, 0, .024).rotateY(PI / 2).translate(.036, -.225, 0), k.M); k.add('foreR', merge([ball(.012, .032, -.205, .016, .5, 1.4, 1, 6), ball(.012, .032, -.245, -.014, .5, 1.4, 1, 6)]), k.tint('#5d9b62')); },
  crossbody: k => { k.add('body', lock([[-.075, .455, .02], [-.02, .36, .15], [.09, .16, .125], [.165, -.02, .02], [.1, .16, -.105], [-.01, .36, -.11], [-.075, .455, -.02]], .005, 1, 6, 40), k.tint(k.c2, 'leather')); k.add('body', box(.045, .1, .14, .19, -.06, .01), k.M); k.add('body', box(.05, .045, .144, .19, -.03, .01), k.M); k.add('body', ball(.008, .217, -.05, .01), k.tint('#e0b84f', 'metal')); },
  basket: k => { k.add('foreL', surf(8, 28, (a, t) => { const q = .07 + .03 * t; return [Math.sin(a) * q * .75, -.5 + t * .1, Math.cos(a) * q * 1.25]; }, { ru: 5, rv: 2 }), k.tint(k.c)); k.add('foreL', rod(.05, .05, .006, 0, -.5, 0, 20).scale(1, 1, 1.6), k.tint(k.c)); k.add('foreL', ball(.07, 0, -.405, 0, .95, .35, 1.6, 10), cloth('#ffffff', 'check', '#e3372e')); k.add('foreL', new THREE.TorusGeometry(.08, .007, 6, 22, PI).rotateY(PI / 2).translate(0, -.4, 0), k.tint(k.c)); },
  skate: k => { const g = new THREE.Shape(); g.absarc(0, .2, .05, 0, PI); g.absarc(0, -.2, .05, PI, TAU); k.add('foreL', new THREE.ExtrudeGeometry(g, { depth: .012, bevelEnabled: false, curveSegments: 14 }).rotateY(PI / 2).translate(-.06, -.3, 0), k.M); k.add('foreL', merge([.14, -.14].flatMap(y => [-.034, .034].map(z => rod(.016, .016, .014, 0, 0, 0, 12).rotateX(PI / 2).translate(-.078, -.3 + y, z)))), k.tint(k.c2)); },
  backpack: k => { k.add('body', ball(.11, 0, .25, -.19, 1, 1.3, .62, 16), k.M); k.add('body', ball(.075, 0, .19, -.245, 1, .8, .45, 12), k.tint(k.c2)); k.add('body', new THREE.TorusGeometry(.025, .006, 6, 16, PI).translate(0, .39, -.17), k.tint(k.c2)); both((S, s) => k.add('body', lock([[s * .08, .37, -.12], [s * .09, .458, -.02], [s * .088, .4, .1], [s * .1, .27, .12], [s * .125, .17, -.03]], .011, .5, 8, 22), k.tint(k.c2))); },
  butterfly: k => both((S, s) => { for (const [K, m, z] of [[1, k.tint('#2a1a26', 'satin'), 0], [.86, k.tint(k.c, 'satin'), .004], [.45, k.tint(k.c2 || '#ffc93d', 'satin'), .008]]) { const u = new THREE.Shape(), q = .5 + (1 - K) * .12; u.moveTo(q * 0 + (1 - K) * .16, (1 - K) * .12); u.bezierCurveTo(.1 * K + .08, .34 * K + .06, .34 * K + .06, .5 * K + .02, .46 * K + .05, .3 * K + .05); u.bezierCurveTo(.46 * K + .04, .12 * K + .04, .3 * K + .04, .04 * K + .02, .16 * K + .03, 0); u.bezierCurveTo(.36 * K + .02, -.04, .36 * K + .02, -.3 * K - .02, .2 * K + .02, -.32 * K); u.bezierCurveTo(.08 * K + .03, -.3 * K, .03, -.12 * K, (1 - K) * .16, (1 - K) * .12); k.add('wing' + S, new THREE.ShapeGeometry(u, 14).scale(s, 1, 1).translate(0, 0, -z), m); if (K < 1) k.add('wing' + S, new THREE.ShapeGeometry(u, 14).scale(s, 1, 1).translate(0, 0, z), m); } })
});
FINISH.fairy = { roughness: .15, metalness: .2, transparent: true, opacity: .62, depthWrite: false };
function shades(k, t) {
  const lens = [], rim = [];
  for (const s of [-1, 1]) {
    const x = s * .058, y = -.012, z = .168; let sh = new THREE.Shape();
    if (t === 0) sh.absarc(0, 0, .04, 0, TAU);
    if (t === 1) { sh.moveTo(-s * .04, .012); sh.quadraticCurveTo(0, .036, s * .062, .044); sh.quadraticCurveTo(s * .056, -.03, 0, -.032); sh.quadraticCurveTo(-s * .042, -.028, -s * .04, .012); }
    if (t === 2) for (let i = 0; i <= 10; i++) { const q = i % 2 ? .027 : .056, a = i * PI / 5 + PI / 2; i ? sh.lineTo(Math.cos(a) * q, Math.sin(a) * q) : sh.moveTo(Math.cos(a) * q, Math.sin(a) * q); }
    if (t === 3) { const a = .037, b = .027, q = .012; sh.moveTo(-a + q, -b); sh.lineTo(a - q, -b); sh.quadraticCurveTo(a, -b, a, -b + q); sh.lineTo(a, b - q); sh.quadraticCurveTo(a, b, a - q, b); sh.lineTo(-a + q, b); sh.quadraticCurveTo(-a, b, -a, b - q); sh.lineTo(-a, -b + q); sh.quadraticCurveTo(-a, -b, -a + q, -b); }
    if (t === 4) { sh.moveTo(-s * .036, .022); sh.quadraticCurveTo(0, .03, s * .044, .022); sh.quadraticCurveTo(s * .046, -.03, s * .004, -.042); sh.quadraticCurveTo(-s * .034, -.034, -s * .036, .022); }
    if (t === 5) { sh.moveTo(0, -.044); sh.bezierCurveTo(-.07, -.004, -.042, .05, 0, .02); sh.bezierCurveTo(.042, .05, .07, -.004, 0, -.044); }
    lens.push(new THREE.ShapeGeometry(sh, 20).rotateY(s * .22).translate(x, y, z + .006));
    rim.push(new THREE.ExtrudeGeometry(sh, { depth: .006, bevelEnabled: true, bevelSize: .005, bevelThickness: .003, bevelSegments: 2, curveSegments: 20 }).rotateY(s * .22).translate(x, y, z - .006));
    rim.push(lock([[s * .1, y + .006, z - .012], [s * .152, y + .008, .08], [s * .156, y, -.01]], .0045, 1, 6, 10));
  }
  rim.push(lock([[-.02, y0b(), .172], [0, y0b() + .006, .178], [.02, y0b(), .172]], .0045, 1, 6, 8));
  k.add('skull', merge(rim), k.tint(k.c, 'leather')); k.add('skull', merge(lens), t === 3 ? k.tint('#dff1f7', 'sheer') : k.tint(k.c2 || '#2a1626', 'gem'));
}
const y0b = () => -.004;

/* ---------- the doll ---------- */
const JOINTS = ['body', 'head', 'armL', 'armR', 'foreL', 'foreR', 'legL', 'legR', 'shinL', 'shinR', 'footL', 'footR'];
class Doll {
  constructor(look, o = {}) {
    this.hi = o.hi; this.root = new THREE.Group(); const j = this.j = {}; const G3 = () => new THREE.Group();
    for (const n of JOINTS.concat('skull', 'wingL', 'wingR')) j[n] = G3();
    this.root.add(j.body); j.body.add(j.head, j.armL, j.armR, j.legL, j.legR, j.wingL, j.wingR); j.head.add(j.skull);
    for (const s of 'LR') { j['arm' + s].add(j['fore' + s]); j['leg' + s].add(j['shin' + s]); j['shin' + s].add(j['foot' + s]); j['fore' + s].position.y = -UP; j['shin' + s].position.y = -THIGH; j['foot' + s].position.y = -SHIN; }
    j.head.position.y = .6; j.skull.position.y = SKULL - .6;
    j.wingL.position.set(-.04, .33, -.12); j.wingR.position.set(.04, .33, -.12);
    this.meshes = []; this.t = Math.random() * 20; this.phase = Math.random() * 6; this.speed = 0; this.pose = null; this.lift = 0; this.blink = 2 + Math.random() * 4;
    this.cur = {}; for (const n of JOINTS) this.cur[n] = [0, 0, 0]; this.bob = 0; this.hipX = 0;
    const S = this.hi ? 1024 : 512; this.faces = [0, 1].map(() => { const c = document.createElement('canvas'); c.width = c.height = S; const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 8; return { c, t }; });
    this.faceM = FX.as(new THREE.MeshStandardMaterial({ map: this.faces[0].t, transparent: true, roughness: .5, envMapIntensity: .15, polygonOffset: true, polygonOffsetFactor: -2 }), 'RIM', '0.');
    this.apply(look);
  }
  add(part, geo, mat) { const m = new THREE.Mesh(geo, mat); m.castShadow = !mat.transparent; m.receiveShadow = true; this.j[part].add(m); this.meshes.push(m); return m; }
  apply(look) {
    this.look = look; headGeos();
    for (const m of this.meshes) { m.parent.remove(m); if (m.geometry !== headGeo && m.geometry !== faceGeo) m.geometry.dispose(); } this.meshes = [];
    const s = SHAPES[look.shape] || SHAPES.a, B = bodyShape(s), q = s.limb, sk = skinMat(look.skin), j = this.j;
    for (const [S, x] of [['L', -1], ['R', 1]]) { j['arm' + S].position.set(x * s.sh, SHY, 0); j['leg' + S].position.set(x * s.hip * .47, 0, 0); }
    const base = cloth(lum(look.skin) > .5 ? '#f6e9e4' : '#e9dcd6');
    const low = look.dress || look.bottom, under = low ? cloth(low.c, 'solid', null, ITEM[low.id].fin) : base;
    this.add('body', shell(B, -.1, .62, 0, { deep: 1 }), sk); this.add('body', shell(B, -.1, .4, .003, { deep: 1 }), base);
    both(S => {
      this.add('arm' + S, merge([ball(.046 * q), limb(upR, UP, q, 0)]), sk);
      this.add('fore' + S, merge([ball(.034 * q, 0, 0, 0, 1, 1, 1, 10), limb(foreR, FORE, q, 0), ball(.03, 0, -FORE - .035, .004, .62, 1.45, 1, 12), ball(.0105, 0, -FORE - .035, .034, 1, 2.6, 1, 8).rotateX(-.08)]), sk);
      this.add('leg' + S, limb(thighR, THIGH, q, 0), sk); this.add('leg' + S, limb(thighR, THIGH, q, .003, 0, .34), under);
      this.add('shin' + S, merge([ball(.052 * q), limb(shinR, SHIN, q, 0)]), sk);
      this.add('foot' + S, merge([foot(0), ball(.036, 0, 0, -.004)]), sk);
    });
    this.add('skull', headGeo, sk); this.add('skull', merge([ball(.026, .148, -.025, -.005, .5, 1.15, .8), ball(.026, -.148, -.025, -.005, .5, 1.15, .8)]), sk);
    const fm = this.add('skull', faceGeo, this.faceM); fm.castShadow = false;
    this.faces.forEach((f, i) => { paintFace(f.c.getContext('2d'), f.c.width, look, i); f.t.needsUpdate = true; });
    if (HAIR[look.hair]) for (const g of HAIR[look.hair]()) this.add('skull', g, hairMat(look.hairColor));
    const over = !look.dress && look.bottom && ['pleat', 'maxi', 'midi'].includes(look.bottom.id);
    const kit = (p, fin) => ({ B, s, hem: y => over ? Math.max(y, .115) : y, c: p.c, c2: p.c2 || auto2(p.c), M: cloth(p.c, p.p, p.c2, fin), tint: (c, f) => cloth(c, 'solid', null, f), add: (a, g, m) => this.add(a, g, m) });
    const wear = slot => { const p = look[slot]; if (p && G[ITEM[p.id].g]) G[ITEM[p.id].g](kit(p, ITEM[p.id].fin)); };
    if (look.dress) wear('dress'); else { wear('bottom'); wear('top'); }
    this.lift = 0; this.pitch = 0;
    if (look.shoes) {
      const it = ITEM[look.shoes.id], f = FOOT[it.g], k = kit(look.shoes, it.fin || 'leather'); this.lift = f.h; this.pitch = f.flat ? 0 : Math.asin(clamp((f.h - .012) / .15, 0, .7));
      k.foot = (g, m) => { this.add('footL', g.clone(), m); this.add('footR', g, m); };
      k.heel = (a, b) => k.foot(rod(a, b, f.h + .012, 0, 0, 0, 14).rotateX(-this.pitch).translate(0, -.078 - f.h * .46, -.038 - Math.sin(this.pitch) * f.h * .45), k.M);
      k.shaft = (t0, off) => both(S => this.add('shin' + S, limb(shinR, SHIN, q, t => off + .006 * (1 - t), t0, 1.02), k.M));
      f.f(k);
    }
    for (const a of ['headwear', 'eyewear', 'neck', 'ears', 'wrist', 'bag', 'back']) if (look[a]) ACC[ITEM[look[a].id].g](kit(look[a], ITEM[look[a].id].fin));
    this.cloths = this.meshes.filter(m => m.geometry.userData.cloth); this.long = this.cloths.some(m => m.geometry.userData.cloth[m.geometry.userData.cloth.length - 2] < -.6);
    this.root.scale.setScalar(1);
  }
  play(name, secs = 2.6) { this.pose = name; this.poseT = 0; this.poseEnd = secs; }
  update(dt, speed = 0, strut = false) {
    this.t += dt; this.speed = lerp(this.speed, speed, clamp(dt * 10));
    const T = {}; for (const n of JOINTS) T[n] = [0, 0, 0]; let bob = 0, sway = 0;
    const v = this.speed, w = clamp(v / 1.2), run = smooth(3, 5, v), P = this.phase += dt * (v < .05 ? 0 : (strut ? 6.44 /* two steps a cycle: 123 a minute, like the tracks */ : 3.4 + v * 1.45));
    const breathe = Math.sin(this.t * 1.8);
    T.armL = [.04 * breathe, 0, -.13]; T.armR = [-.04 * breathe, 0, .13]; T.foreL = [-.18, 0, 0]; T.foreR = [-.18, 0, 0]; T.head = [.02 * breathe, .12 * Math.sin(this.t * .5), 0]; bob = .002 * breathe;
    if (w > .01) {
      const A = lerp(.46, .85, run) * w * (this.long ? .72 : 1), s = Math.sin(P), c = Math.cos(P);
      T.legL[0] = -A * s; T.legR[0] = A * s;
      T.shinL[0] = w * (lerp(.12, .5, run) + lerp(.62, 1.1, run) * Math.max(0, c)); T.shinR[0] = w * (lerp(.12, .5, run) + lerp(.62, 1.1, run) * Math.max(0, -c));
      T.legL[0] -= .1 * w * Math.max(0, c); T.legR[0] -= .1 * w * Math.max(0, -c);
      T.footL[0] = -.25 * w * s; T.footR[0] = .25 * w * s;
      T.armL[0] = A * .85 * s; T.armR[0] = -A * .85 * s; T.foreL[0] = T.foreR[0] = -lerp(.3, 1.5, run) * w - .1;
      T.body = [lerp(.02, .16, run) * w, .1 * s * w, 0]; bob = w * lerp(.012, .045, run) * Math.cos(P * 2) - .014 * w;
      T.head[1] *= 1 - w;
      if (strut) { T.body[2] = .06 * c; T.body[1] = .16 * s; sway = .024 * c; T.legL[2] = .07 - .06 * c; T.legR[2] = -.07 - .06 * c; T.armL[0] *= .8; T.armR = [.1, 0, .78]; T.foreR = [0, 0, -1.66]; T.head = [-.05, -.13 * s, -.04 * c]; }
    }
    if (this.pose) {
      this.poseT += dt; const f = POSES[this.pose], q = f(this.poseT, this.t); for (const n in q) if (n === 'bob') bob = q.bob; else if (n === 'sway') sway = q.sway; else T[n] = q[n];
      if (this.poseT > this.poseEnd || (v > .6 && !strut)) { if (this.pose === 'crawl') for (const n of ['armL', 'armR']) this.cur[n][0] = Math.atan2(Math.sin(this.cur[n][0]), Math.cos(this.cur[n][0])); this.pose = null; }
    }
    if (this.air) { T.legL[0] = -.5; T.shinL[0] = .9; T.legR[0] = .15; T.shinR[0] = .5; T.armL[2] = -.9; T.armR[2] = .9; }
    const k = 1 - Math.exp(-dt * (w > .3 && !this.pose ? 22 : 11)), j = this.j;
    for (const n of JOINTS) { const c = this.cur[n], t = T[n]; for (let i = 0; i < 3; i++) c[i] += (t[i] - c[i]) * k; j[n].rotation.set(c[0] + (n[0] === 'f' && n[2] === 'o' && n[3] === 't' ? this.pitch : 0), c[1], c[2]); }
    this.bob += (bob - this.bob) * k; this.hipX += (sway - this.hipX) * k;
    // keep the lower foot on the ground
    const reach = s => THIGH * Math.cos(this.cur['leg' + s][0]) * Math.cos(this.cur['leg' + s][2]) + SHIN * Math.cos(this.cur['leg' + s][0] + this.cur['shin' + s][0]);
    j.body.position.set(this.hipX, Math.max(reach('L'), reach('R')) + ANK + this.lift + Math.max(0, this.bob), 0);
    if (this.look.back && ['wings', 'butterfly'].includes(ITEM[this.look.back.id].g)) { const f = .35 + .22 * Math.sin(this.t * 3); j.wingL.rotation.y = -f; j.wingR.rotation.y = f; }
    if ((this.blink -= dt) < 0) { const shut = this.faceM.map === this.faces[1].t; this.faceM.map = this.faces[shut ? 0 : 1].t; this.blink = shut ? 2 + Math.random() * 4 : .12; }
    this.drapeCloth();
  }
  drapeCloth() {
    const c = this.cur, d = (s, dy) => { const a = c['leg' + s][0], b = a + c['shin' + s][0]; return -(Math.sin(a) * Math.min(dy, THIGH) + Math.sin(b) * Math.max(0, Math.min(dy, .9) - THIGH)); };
    const ex = Math.abs(c.legL[0]) + Math.abs(c.legR[0]) + Math.abs(c.shinL[0]) + Math.abs(c.shinR[0]);
    for (const m of this.cloths) {
      const p = m.geometry.attributes.position, a = p.array, b = m.geometry.userData.cloth;
      if (ex < .02 && m.still) continue; m.still = ex < .02;
      for (let i = 0; i < a.length; i += 73 * 3) {
        const dy = Math.max(0, -b[i + 1]); if (!dy) continue; const l = d('L', dy), r = d('R', dy);
        for (let q = i; q < i + 73 * 3; q += 3) {
          const x = b[q], z = b[q + 2], e = smooth(-.09, .09, x), f = lerp(l, r, e), R = Math.hypot(x, z) || 1, n = z / R, room = Math.max(0, R - .13) * .8;
          a[q + 2] = z + (n > 0 ? Math.max(0, Math.max(f, Math.max(l, r) * .55) - room) : Math.min(0, Math.min(f, Math.min(l, r) * .55) + room)) * Math.sqrt(Math.abs(n));
        }
      }
      p.needsUpdate = true;
    }
  }
  dispose() { for (const m of this.meshes) if (m.geometry !== headGeo && m.geometry !== faceGeo) m.geometry.dispose(); this.faces.forEach(f => f.t.dispose()); this.faceM.dispose(); if (this.root.parent) this.root.parent.remove(this.root); }
}
/* ---------- poses and emotes: joint angles over time ---------- */
const POSES = {
  hip: () => ({ armR: [.1, 0, .78], foreR: [0, 0, -1.66], armL: [.05, 0, -.18], foreL: [-.15, 0, 0], body: [0, -.25, .07], legR: [-.1, .3, .12], shinR: [.2, 0, 0], legL: [0, 0, -.1], head: [-.06, .3, -.08], sway: -.03 }),
  power: () => ({ armR: [.1, 0, .8], foreR: [0, 0, -1.68], armL: [.1, 0, -.8], foreL: [0, 0, 1.68], legL: [0, 0, -.2], legR: [0, 0, .2], head: [-.12, 0, 0] }),
  peace: () => ({ armR: [-.5, 0, .7], foreR: [-1.9, 0, -.35], armL: [.1, 0, -.78], foreL: [0, 0, 1.66], body: [0, .15, -.08], legL: [-.15, 0, -.05], shinL: [.35, 0, 0], head: [0, .1, .2], sway: .03 }),
  star: () => ({ armR: [-.1, 0, 2.35], foreR: [-.1, 0, .1], armL: [-.1, 0, -2.35], foreL: [-.1, 0, -.1], legL: [0, 0, -.28], legR: [0, 0, .28], head: [-.15, 0, 0] }),
  vogue: () => ({ armR: [-.3, 0, 2.55], foreR: [0, 0, -2.1], armL: [-.3, 0, -1.0], foreL: [-.5, 0, 1.9], body: [0, .3, .06], legL: [-.35, 0, 0], shinL: [.75, 0, 0], head: [-.08, -.35, .1], sway: -.03 }),
  kiss: t => ({ armR: t < .9 ? [-1.2, 0, .1] : [-1.35, 0, .5], foreR: t < .9 ? [-2.0, 0, -.3] : [-.3, 0, 0], armL: [.1, 0, -.78], foreL: [0, 0, 1.66], legR: [.15, 0, 0], shinR: [.9, 0, 0], body: [.06, 0, 0], head: [.02, 0, .12] }),
  wave: t => ({ armR: [-.2, 0, 2.2], foreR: [0, 0, .35 + .45 * Math.sin(t * 9)], head: [0, 0, .1], body: [0, 0, -.04] }),
  twirl: () => ({ armR: [0, 0, 1.25], armL: [0, 0, -1.25], foreR: [0, 0, .1], foreL: [0, 0, -.1], legR: [-.35, 0, 0], shinR: [1.0, 0, 0], head: [-.1, 0, 0] }),
  dance: t => { const b = t * 7.6, s = Math.sin(b), c = Math.sin(b * .5); return { armR: [-1.1 + .5 * s, 0, .6 + .5 * c], foreR: [-1.2, 0, 0], armL: [-1.1 - .5 * s, 0, -.6 + .5 * c], foreL: [-1.2, 0, 0], legL: [-.25 - .2 * s, 0, -.12], shinL: [.5 + .3 * s, 0, 0], legR: [-.25 + .2 * s, 0, .12], shinR: [.5 - .3 * s, 0, 0], body: [.04, .25 * c, .08 * s], head: [.08 * s, 0, -.1 * s], sway: .05 * s }; },
  cheer: t => ({ armR: [-.2, 0, 2.6 + .2 * Math.sin(t * 12)], armL: [-.2, 0, -2.6 - .2 * Math.sin(t * 12)], bob: .06 * Math.abs(Math.sin(t * 7)), head: [-.15, 0, 0] }),
  clap: t => ({ armR: [-1.0, 0, .15], foreR: [-.9, 0, -.55 + .3 * Math.sin(t * 16)], armL: [-1.0, 0, -.15], foreL: [-.9, 0, .55 - .3 * Math.sin(t * 16)] }),
  drive: () => ({ legL: [-1.45, 0, -.08], legR: [-1.45, 0, .08], shinL: [1.0, 0, 0], shinR: [1.0, 0, 0], armL: [-1.05, 0, -.05], armR: [-1.05, 0, .05], foreL: [-.5, 0, .12], foreR: [-.5, 0, -.12], head: [-.04, 0, 0] }),
  sit: t => ({ legL: [-1.5, 0, -.07], legR: [-1.5, 0, .07], shinL: [1.45, 0, 0], shinR: [1.45, 0, 0], armL: [-.35, 0, -.1], armR: [-.35, 0, .1], foreL: [-.75, 0, .25], foreR: [-.75, 0, -.25], head: [0, .25 * Math.sin(t * .6), 0] }),
  crawl: t => { const a = t * 5.2, s = Math.sin(t * 13); return { armR: [a - PI, 0, .12], armL: [a, 0, -.12], foreR: [-.25 - .35 * Math.max(0, -Math.cos(a)), 0, 0], foreL: [-.25 - .35 * Math.max(0, Math.cos(a)), 0, 0], legL: [.22 * s, 0, -.04], legR: [-.22 * s, 0, .04], shinL: [.25, 0, 0], shinR: [.25, 0, 0], footL: [.9, 0, 0], footR: [.9, 0, 0], head: [-.75, .35 * Math.sin(a), 0], body: [0, .22 * Math.sin(a), 0] }; },
  tread: t => { const s = Math.sin(t * 3.4); return { armL: [-.55, 0, -.95 + .3 * s], armR: [-.55, 0, .95 - .3 * s], foreL: [-.5, 0, .3 * s], foreR: [-.5, 0, -.3 * s], legL: [-.35 + .4 * s, 0, -.14], legR: [-.35 - .4 * s, 0, .14], shinL: [.7 - .3 * s, 0, 0], shinR: [.7 + .3 * s, 0, 0], head: [-.12, .2 * Math.sin(t * .7), 0] }; },
  leap: () => ({ armL: [-2.9, 0, -.12], armR: [-2.9, 0, .12], foreL: [-.1, 0, 0], foreR: [-.1, 0, 0], legL: [.06, 0, -.03], legR: [.06, 0, .03], footL: [.9, 0, 0], footR: [.9, 0, 0], head: [.1, 0, 0] }),
  soak: t => ({ legL: [-1.5, 0, -.05], legR: [-1.5, 0, .05], shinL: [.1, 0, 0], shinR: [.1, 0, 0], armL: [-.5, 0, -.5], armR: [-.5, 0, .5], foreL: [-.5, 0, .2], foreR: [-.5, 0, -.2], head: [-.08, .2 * Math.sin(t * .5), 0] }),
  lie: () => ({ armL: [0, 0, -.45], armR: [0, 0, .45], foreL: [-.2, 0, .5], foreR: [-.2, 0, -.5], legL: [0, 0, -.06], legR: [0, 0, .06], head: [.06, 0, 0] }),
  keys: t => ({ legL: [-1.5, 0, -.07], legR: [-1.5, 0, .07], shinL: [1.45, 0, 0], shinR: [1.45, 0, 0], armL: [-.75, 0, -.12], armR: [-.75, 0, .12], foreL: [-.7 + .12 * Math.sin(t * 9), 0, .1], foreR: [-.7 + .12 * Math.cos(t * 7), 0, -.1], head: [.12, .1 * Math.sin(t * 1.3), .06 * Math.sin(t * 2)] })
};
