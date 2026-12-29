// world.js: the three sets. Town square, styling studio, runway hall.
const FONT = "'Bagel Fat One', 'Arial Rounded MT Bold', sans-serif";
const flat = (c, r = .8, m = 0, e) => { const k = 'w' + [c, r, m, e]; return matCache[k] = matCache[k] || new THREE.MeshStandardMaterial({ color: C(c), roughness: r, metalness: m, side: THREE.DoubleSide, envMapIntensity: m > .3 ? .85 : r < .5 ? .3 : .12, emissive: e ? C(e) : 0x000000 }); };
const kind = (c, k, r = .85) => { const id = k + c + r; return matCache[id] = matCache[id] || FX.as(new THREE.MeshStandardMaterial({ color: C(c), roughness: r, side: THREE.DoubleSide, envMapIntensity: k === 'LEAF' ? .1 : .16 }), k); };
const texMat = (t, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ map: t, roughness: .8, envMapIntensity: .12 }, o));
// Collects geometry by material and merges it, so a whole town is a few draw calls
class Batch {
  constructor() { this.m = new Map(); }
  add(g, mat, x = 0, y = 0, z = 0, ry = 0) { if (ry) g.rotateY(ry); g.translate(x, y, z); if (this.x) g.applyMatrix4(this.x); if (!this.m.has(mat)) this.m.set(mat, []); this.m.get(mat).push(g); }
  at(x, z, ry, f) { this.x = new THREE.Matrix4().makeRotationY(ry).setPosition(x, 0, z); f(); this.x = null; }
  flush(scene) { for (const [mat, gs] of this.m) { const m = new THREE.Mesh(merge(gs), mat); m.castShadow = m.receiveShadow = true; if (mat.transparent) m.castShadow = false; scene.add(m); } }
}
function sign(text, bg, fg, w = 1024, h = 200) {
  return canvasTex(w, h, x => {
    x.fillStyle = bg; x.fillRect(0, 0, w, h); x.strokeStyle = fg; x.lineWidth = 8; x.strokeRect(16, 16, w - 32, h - 32);
    let s = h * .6; x.font = s + 'px ' + FONT; while (x.measureText(text).width > w * .86) x.font = (s -= 4) + 'px ' + FONT;
    x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, w / 2, h / 2 + 6);
  }, false);
}
const PLACES = [
  { id: 'hall', n: 'The Runway Hall', x: 0, z: -27, c: '#e3372e', w: 15, h: 8, act: 'Enter a show' },
  { id: 'clothes', n: 'Hem & Haw Clothes', x: -19.5, z: -17, c: '#ff9db8', w: 9.5, h: 5.4, act: 'Go in', shop: 1 },
  { id: 'hair', n: 'Curl Up Salon', x: 19.5, z: -17, c: '#ffd166', w: 9.5, h: 5.4, act: 'Go in', shop: 1 },
  { id: 'beauty', n: 'Blush Beauty Bar', x: -26, z: 1, c: '#7fd1c7', w: 9, h: 5, act: 'Go in', shop: 1 },
  { id: 'shoes', n: 'Sole Mates Shoes', x: 26, z: 1, c: '#8ec9f0', w: 9, h: 5, act: 'Go in', shop: 1 },
  { id: 'dash', n: 'Coin Dash', x: -18.5, z: 18, c: '#ffc93d', w: 7, h: 4, act: 'Play Coin Dash' },
  { id: 'copy', n: 'Copycat Studio', x: 0, z: 26, c: '#b7e07a', w: 9, h: 5, act: 'Play Copycat' },
  { id: 'beat', n: 'Beat Booth', x: 18.5, z: 18, c: '#ff8a5c', w: 7, h: 4, act: 'Play Beat Strut' },
  { id: 'market', n: 'Fresh Pick Market', x: -26.4, z: -8.3, c: '#a5d67a', w: 6.4, h: 4.6, act: 'Shop for groceries', shop: 1 },
  { id: 'bakery', n: 'Crumbs Bakery', x: 26.4, z: -8.3, c: '#ffb3cf', w: 6.4, h: 4.6, act: 'Go into the bakery', shop: 1 },
  { id: 'diner', n: 'Sunny Side Diner', x: 10.3, z: 25.8, c: '#ff8f7a', w: 6.4, h: 4.6, act: 'Go in to eat', shop: 1 },
  { id: 'pizza', n: 'Dough Re Mi Pizza', x: -10.3, z: 25.8, c: '#6cc08b', w: 6.4, h: 4.6, act: 'Go in to eat', shop: 1 },
  { id: 'design', n: 'Room Rumble', x: -26.2, z: 11.5, c: '#b79be8', w: 6, h: 4.2, act: 'Enter a decorating contest' },
  { id: 'home', gate: true, n: 'Maple Lane', x: 26.2, z: 11, get act() { return OWN_HOME ? 'Go home' : 'See the house for sale'; } }
];
const ROOFS = { market: 'apple', bakery: 'cupcake', diner: 'burger', pizza: 'pizza' }; // giant food on the food shops
const SPEAKERS = []; // where the town's speakers hang: x, y, z
let OWN_HOME = false; // set by the game once the house is bought
const BLOCKS = []; // things you cannot walk through
function buildTown() {
  const s = new THREE.Scene(), b = new Batch(); s.fog = new THREE.Fog(C('#ffd0ba'), 48, 135);
  s.add(makeSky(150));
  s.add(new THREE.HemisphereLight(C('#cfe4ff'), C('#f0a48c'), .42));
  const sun = new THREE.DirectionalLight(C('#ffe3b4'), 1.02); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -17, right: 17, top: 17, bottom: -17, near: 1, far: 70 }); sun.shadow.normalBias = .03; sun.shadow.bias = -.0004; s.add(sun, sun.target); s.userData.sun = sun;
  // paving
  const PS = FX.touch ? 2048 : 4096, stones = (x, w, bumpy) => { // rings of cut stone
    const c = w / 2, R = q => q / 34 * c, r = rnd(5); x.fillStyle = bumpy ? '#404040' : '#c98f84'; x.fillRect(0, 0, w, w);
    for (let q = 9; q < 34; q++) { const n = Math.round(q * 5), g = .035; for (let k = 0; k < n; k++) { const a = (k + (q % 2) / 2) / n * TAU, b = a + TAU / n, v = r(), e = g / q; if (bumpy) { const l = 190 + v * 55 | 0; x.fillStyle = `rgb(${l},${l},${l})`; } else x.fillStyle = mix(q % 2 ? '#ffc7ba' : '#ffdccf', (v - .55) * .22); x.beginPath(); x.arc(c, c, R(q + 1 - g), a + e, b - e); x.arc(c, c, R(q + g), b - e, a + e, true); x.fill(); } }
    if (bumpy) { x.fillStyle = '#d8d8d8'; x.beginPath(); x.arc(c, c, R(9), 0, TAU); x.fill(); return; }
    x.fillStyle = '#fff1e4'; x.beginPath(); x.arc(c, c, R(9), 0, TAU); x.fill();
    for (let k = 0; k < 16; k++) { x.fillStyle = k % 2 ? '#de2f28' : '#ffa9c6'; x.beginPath(); x.moveTo(c, c); x.arc(c, c, R(8.4), k / 16 * TAU, (k + 1) / 16 * TAU); x.fill(); } x.strokeStyle = '#e0b84f'; x.lineWidth = R(.09); for (const q of [8.4, 5.6]) { x.beginPath(); x.arc(c, c, R(q), 0, TAU); x.stroke(); }
    x.fillStyle = '#fff1e4'; x.beginPath(); x.arc(c, c, R(5.55), 0, TAU); x.fill();
    x.fillStyle = '#d42a24'; x.fillRect(c - R(2), c - R(24), R(4), R(15)); x.fillStyle = '#e0b84f'; x.fillRect(c - R(1.86), c - R(24), R(.12), R(15)); x.fillRect(c + R(1.74), c - R(24), R(.12), R(15));
  }, pave = canvasTex(PS, PS, (x, w) => stones(x, w), false), bumps = canvasTex(PS / 2, PS / 2, (x, w) => stones(x, w, 1), false); bumps.encoding = THREE.LinearEncoding; pave.anisotropy = 16;
  const pm = FX.as(texMat(pave, { roughness: .72, envMapIntensity: .35, bumpMap: bumps, bumpScale: .05 }), 'STONE'); const gr = new THREE.Mesh(new THREE.CircleGeometry(34, 72).rotateX(-PI / 2), pm); gr.receiveShadow = true; s.add(gr);
  const lawn = new THREE.Mesh(new THREE.CircleGeometry(150, 48).rotateX(-PI / 2), kind('#8cc65c', 'LAWN', 1)); lawn.position.y = -.05; lawn.receiveShadow = true; s.add(lawn);
  const white = flat('#fffaf4'), glass = new THREE.MeshStandardMaterial({ color: C('#bfe9f5'), roughness: .08, metalness: .3, transparent: true, opacity: .32, depthWrite: false, side: THREE.DoubleSide }), wood = kind('#a8643c', 'PLANK'), warm = shine('#ffe2a0', 2.6), leaf = [kind('#4fa64c', 'LEAF', .9), kind('#79c353', 'LEAF', .9), kind('#ff86ad', 'LEAF', .9)], gold = flat('#e0b84f', .3, .8);
  const mk = [];
  for (const p of PLACES) {
    if (p.gate) { // a garden arch with a sign, the way to the house
      const ry = Math.atan2(-p.x, -p.z), G = kind('#4fa64c', 'LEAF', .9), pk = kind('#ff86ad', 'LEAF', .9);
      b.at(p.x, p.z, ry, () => { for (const q of [-1, 1]) { b.add(box(.45, 2.8, .45, q * 1.6, 1.4, 0), white); b.add(ball(.27, q * 1.6, 3, 0), gold); for (let i = 0; i < 3; i++) b.add(ball(.62, q * (2.3 + i * .75), .5, 0, 1, 1, .9, 8), i % 2 ? pk : G); } b.add(new THREE.TorusGeometry(1.6, .1, 8, 28, PI).translate(0, 2.8, 0), white); for (let i = 0; i <= 14; i++) { const a = i / 14 * PI; b.add(ball(.2, Math.cos(a) * 1.6, 2.85 + Math.sin(a) * 1.6, 0, 1, 1, 1, 7), i % 3 ? G : pk); } b.add(box(3, .75, .12, 0, 2.55, .1), gold); b.add(new THREE.PlaneGeometry(2.86, .62), texMat(sign('Maple Lane', '#fff6ee', '#4a0d2a', 512, 110)), 0, 2.55, .17); b.add(new THREE.PlaneGeometry(2.86, .62).rotateY(PI), texMat(sign('Strut Street', '#fff6ee', '#4a0d2a', 512, 110)), 0, 2.55, .03); b.add(box(2.4, .03, 2.6, 0, .015, .4), white); });
      BLOCKS.push({ x: p.x, z: p.z, c: Math.cos(ry), s: Math.sin(ry), hw: 4.2, hd: .3, low: 1 }); const k = Math.hypot(p.x, p.z), D = (k - 2.2) / k; p.dx = p.x * D; p.dz = p.z * D;
      const ring = new THREE.Mesh(new THREE.RingGeometry(.95, 1.2, 40).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: C('#e3372e'), transparent: true, opacity: .9 })); ring.position.set(p.dx, .035, p.dz); s.add(ring); mk.push(ring); continue;
    }
    const ry = Math.atan2(-p.x, -p.z), { w, h } = p, d = 6, wall = kind(p.c, 'SIDING', .7), dk = flat(mix(p.c, -.28)), f = d / 2;
    b.at(p.x, p.z, ry, () => {
      b.add(box(w, h, d - 1.4, 0, h / 2, -.7), wall); b.add(box(w + .5, .4, d - .9, 0, h + .1, -.7), white); b.add(box(w + .16, .5, d - 1.24, 0, .25, -.7), dk);
      b.add(box(w, h * .42, 1.4, 0, h * .79, f - .7), wall); for (const q of [-1, 1]) b.add(box(.45, h, 1.4, q * (w / 2 - .22), h / 2, f - .7), wall);
      const H = h * .58, ww = w / 2 - 1.35; // window bays with a door between
      for (const q of [-1, 1]) {
        const cx = q * (.85 + ww / 2);
        b.add(box(ww, .6, 1.4, cx, .3, f - .7), dk); b.add(box(ww, H - .6, .05, cx, .6 + (H - .6) / 2, f - .06), glass); b.add(box(ww, H - .6, .05, cx, .6 + (H - .6) / 2, f - 1.38), flat(mix(p.c, .62)));
        for (const e of [-1, 0, 1]) b.add(box(.09, H - .6, .12, cx + e * ww / 2, .6 + (H - .6) / 2, f), white); b.add(box(ww, .1, .14, cx, .62, f), white);
        b.add(box(ww * .8, .08, .4, cx, H - .12, f - .7), warm); display(b, p, cx, ww, f - .7, q);
      }
      b.add(box(1.5, H - .1, .1, 0, H / 2, f - .5), flat(mix(p.c, -.5))); b.add(box(.95, H - 1, .06, 0, H / 2 + .2, f - .44), glass); b.add(ball(.07, .5, H * .45, f - .38), gold); b.add(box(1.7, .12, 1, 0, .04, f), white);
      const n = Math.round(w / .75), sw = w / n; // striped awning
      for (let i = 0; i < n; i++) { const m = i % 2 ? white : dk, x = -w / 2 + sw * (i + .5); b.add(new THREE.BoxGeometry(sw, .07, 1.5).rotateX(.42).translate(x, H + .06, f + .6), m); b.add(rod(sw / 2, sw / 2, .07, 0, 0, 0, 14).rotateX(PI / 2).translate(x, H - .28, f + 1.27), m); }
      const sg = sign(p.n, '#fff6ee', '#4a0d2a'), sm = texMat(sg); sm.emissive = C('#ffffff'); sm.emissiveMap = sg; sm.emissiveIntensity = .25;
      const sW = Math.min(w * .82, 9), sH = sW * .195, sy = H + (h - H) * .56; b.add(box(sW + .2, sH + .2, .16, 0, sy, f + .04), gold); b.add(new THREE.PlaneGeometry(sW, sH), sm, 0, sy, f + .13);
      if (p.id === 'hall') {
        for (const q of [-1, 1]) { b.add(rod(.38, .42, H + .3, q * 3, H / 2, f + 1.6), white); b.add(ball(.55, q * 3, H + .6, f + 1.6), gold); }
        b.add(new THREE.CylinderGeometry(4.6, 4.6, d - 1.6, 40, 1, false, -PI / 2, PI).rotateX(-PI / 2).translate(0, h + .2, -.7), dk); 
        const st = new THREE.Shape(); for (let i = 0; i < 10; i++) { const r = i % 2 ? .8 : 1.8, a = i * PI / 5 + PI / 2; st[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } b.add(new THREE.ExtrudeGeometry(st, { depth: .3, bevelEnabled: true, bevelSize: .06, bevelThickness: .06 }), gold, 0, h + 2.4, f - 1.4);
        for (let i = 0; i <= 26; i++) { const a = i / 26 * PI; b.add(ball(.13, Math.cos(a) * 4.3, h + .25 + Math.sin(a) * 4.3, f - 1.45, 1, 1, 1, 8), warm); }
      } else { // rooftop: a big emblem so each shop reads from afar
        const y = h + .3; b.add(rod(.9, 1.1, .3, 0, y + .1, -.6), dk);
        const g = p.id;
        if (g === 'clothes') { b.add(lock([[-1.5, y + .8, 0], [0, y + 1.7, 0], [1.5, y + .8, 0], [0, y + .78, 0], [-1.5, y + .8, 0]], .1, 1, 8, 40), gold, 0, 0, -.6); b.add(new THREE.TorusGeometry(.28, .08, 8, 20, 4.4).rotateZ(-.8).translate(0, y + 2.05, -.6), gold); }
        if (g === 'hair') { b.add(rod(.5, .5, 2.2, 0, y + 1.3, -.6, 24), white); for (let i = 0; i < 3; i++) b.add(lock(Array.from({ length: 13 }, (_, k) => { const a = k / 12 * TAU * 1.5 + i * TAU / 3; return [Math.sin(a) * .5, y + .3 + k / 12 * 2, Math.cos(a) * .5]; }), .09, 1, 6, 40), flat(['#e3372e', '#2a5bd7', '#ff5c9a'][i]), 0, 0, -.6); b.add(ball(.6, 0, y + 2.6, -.6), gold); }
        if (g === 'beauty') { b.add(rod(.55, .6, 1.1, 0, y + .8, -.6), gold); b.add(rod(.42, .42, .8, 0, y + 1.6, -.6), flat('#d9304c', .3)); b.add(ball(.42, 0, y + 2, -.6, 1, 1.25, 1), flat('#d9304c', .3)); }
        if (g === 'shoes') { const S = [foot(.006, { top: .55, sole: .006, toe: .02 }), rod(.016, .006, .11, 0, -.12, -.045)]; const m = merge(S); m.rotateX(.6).scale(13, 13, 13).rotateY(PI / 2).translate(-.5, y + 2.1, -.6); b.add(m, flat('#e3372e', .25)); }
        if (FOODS[ROOFS[g]]) { const f = new Batch(); FOODS[ROOFS[g]].m(f); const k = g === 'pizza' ? 7 : 13; for (const [m, gs] of f.m) for (const q of gs) b.add(g === 'pizza' ? q.rotateX(1.15).scale(k, k, k).translate(0, y + 1.35, -.6) : q.scale(k, k, k).translate(0, y + .3, -.6), m); }
        if (g === 'dash') for (let i = 0; i < 4; i++) b.add(rod(.8, .8, .22, .06 * (i % 2), y + .35 + i * .26, -.6, 28), gold);
        if (g === 'copy') for (const q of [-1, 1]) { b.add(new THREE.ConeGeometry(.55, 1.1, 4).rotateY(PI / 4), dk, q * 1.1, y + .8, -.6); }
        if (g === 'beat') { b.add(ball(1, 0, y + 1.2, -.6), cloth('#cfd5e0', 'sequin', '#ff5c9a')); }
      }
    });
    BLOCKS.push({ x: p.x, z: p.z, c: Math.cos(ry), s: Math.sin(ry), hw: w / 2 + .45, hd: d / 2 + .5 });
    const k = Math.hypot(p.x, p.z), D = (k - 5.6) / k; p.dx = p.x * D; p.dz = p.z * D;
    const ring = new THREE.Mesh(new THREE.RingGeometry(.95, 1.2, 40).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: C('#e3372e'), transparent: true, opacity: .9 })); ring.position.set(p.dx, .03, p.dz); s.add(ring); mk.push(ring);
  }
  s.userData.rings = mk;
  // fountain
  const stone = kind('#f6e4d6', 'STONE', .6), water = flat('#3fb4dc', .05, .25);
  b.add(rod(3.1, 3.3, .7, 0, .35, 0, 40), stone); b.add(rod(2.8, 2.8, .1, 0, .68, 0, 40), water); b.add(rod(.35, .55, 1.9, 0, 1.2, 0), stone); b.add(new THREE.CylinderGeometry(1.4, .4, .4, 32).translate(0, 2.1, 0), stone); b.add(rod(1.25, 1.25, .06, 0, 2.29, 0, 32), water); b.add(rod(.12, .2, .9, 0, 2.7, 0), stone); b.add(ball(.36, 0, 3.3, 0), gold);
  BLOCKS.push({ x: 0, z: 0, r: 3.75 });
  const dg = new THREE.BufferGeometry(), dn = 260, dp = new Float32Array(dn * 3); dg.setAttribute('position', new THREE.BufferAttribute(dp, 3)); const drops = new THREE.Points(dg, new THREE.PointsMaterial({ color: C('#e8fbff'), size: .09, transparent: true, opacity: .85 })); drops.frustumCulled = false; s.add(drops);
  s.userData.tick = t => { for (let i = 0; i < dn; i++) { const u = (t * .75 + i / dn * 7.3) % 1, a = i * 2.4, top = i % 3, v = top ? .95 : 2.1, y0 = top ? 3.4 : 2.3, r0 = top ? .1 : 1.2; dp[i * 3] = Math.cos(a) * (r0 + u * (top ? .95 : 1.1)); dp[i * 3 + 2] = Math.sin(a) * (r0 + u * (top ? .95 : 1.1)); dp[i * 3 + 1] = y0 + (top ? 1.6 : .6) * u - (top ? 2.75 : 2.2) * u * u; } dg.attributes.position.needsUpdate = true; mk.forEach((m, i) => m.scale.setScalar(1 + .07 * Math.sin(t * 3 + i))); };
  // trees, lamps, benches, planters
  const R = rnd(42), tree = (x, z, k, m) => { b.add(rod(.12 * k, .2 * k, 2.2 * k, x, 1.1 * k, z, 10), wood); for (const [u, v, w, q] of [[0, 3, 0, 1.15], [.75, 2.6, .2, .8], [-.7, 2.65, -.1, .85], [.1, 2.7, .75, .8], [0, 2.7, -.7, .8], [0, 3.7, 0, .75]]) b.add(ball(q * k, x + u * k, v * k, z + w * k, 1, .9, 1, 9), m); };
  for (const [x, z] of [[-11, -20], [11, -20], [-25.5, 11]]) { tree(x, z, 1.1, leaf[2]); b.add(rod(1.2, 1.1, .5, x, .25, z, 24), white); BLOCKS.push({ x, z, r: 1.5 }); }
  for (let i = 0; i < 46; i++) { const a = i / 46 * TAU + R() * .1, r = 38 + R() * 16; tree(Math.cos(a) * r, Math.sin(a) * r, 1.4 + R() * 1.1, leaf[i % 3 === 0 ? 2 : i % 2]); }
  for (let i = 0; i < 26; i++) { const a = i / 26 * TAU, r = 62 + R() * 14, h = 7 + R() * 12, c = ['#ffb9a4', '#ffd98f', '#ffc2d4', '#a8ddd6', '#fff1e6'][i % 5]; b.at(Math.cos(a) * r, Math.sin(a) * r, -a - PI / 2, () => { b.add(box(9, h, 8, 0, h / 2, 0), flat(c)); b.add(new THREE.ConeGeometry(6.8, 3.2, 4).rotateY(PI / 4).translate(0, h + 1.6, 0), flat('#d9624a')); for (let u = -1; u < 2; u++) for (let v = 1; v * 2.6 < h - 1; v++) b.add(box(1.1, 1.4, .1, u * 2.6, v * 2.6, 4), flat('#7a4a5e', .3)); }); }
  const lamps = []; for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + PI / 8, x = Math.cos(a) * 13, z = Math.sin(a) * 13; lamps.push([x, z]); b.add(rod(.06, .1, 5.4, x, 2.7, z, 10), flat('#4a0d2a', .4)); b.add(rod(.22, .28, .25, x, .12, z, 14), flat('#4a0d2a', .4)); b.add(ball(.28, x, 5.6, z), warm); BLOCKS.push({ x, z, r: .55 }); }
  // speakers on every other lamppost, facing the fountain; the music really comes from these spots
  const cab = flat('#2a1220', .45), cone = flat('#e9dfe2', .5), cones = []; SPEAKERS.length = 0;
  for (let i = 0; i < 8; i += 2) {
    const [x, z] = lamps[i], ry = Math.atan2(-x, -z), y = 3.55, f = (dx, dz) => [x + Math.sin(ry) * dz + Math.cos(ry) * dx, z + Math.cos(ry) * dz - Math.sin(ry) * dx];
    b.at(x, z, ry, () => { b.add(box(.92, 1.5, .62, 0, y, .42), cab); b.add(box(1, .08, .7, 0, y + .78, .42), gold); b.add(box(1, .08, .7, 0, y - .78, .42), gold); b.add(new THREE.TorusGeometry(.33, .035, 8, 32).translate(0, y - .27, .74), gold); b.add(new THREE.TorusGeometry(.17, .025, 8, 24).translate(0, y + .42, .74), gold); b.add(box(.2, .2, .5, 0, y, .1), cab); });
    for (const [r, h] of [[.31, -.27], [.155, .42]]) { const m = new THREE.Mesh(merge([surf(6, 28, (a, t) => [Math.sin(a) * r * (1 - t * .7), Math.cos(a) * r * (1 - t * .7), -t * r * .35]), ball(r * .34, 0, 0, -r * .2, 1, 1, .6, 10)]), cone), [px, pz] = f(0, .75); m.position.set(px, y + h, pz); m.rotation.y = ry; s.add(m); cones.push(m); }
    const [sx, sz] = f(0, .8); SPEAKERS.push([sx, y, sz]);
  }
  s.userData.cones = cones;
  const fl = ['#e3372e', '#ffc93d', '#ff5c9a', '#2fb7b0', '#ffffff'];
  lamps.forEach(([x, z], i) => { const [u, v] = lamps[(i + 1) % 8], P = t => [lerp(x, u, t), 5.3 - Math.sin(t * PI) * .7, lerp(z, v, t)]; b.add(lock([P(0), P(.25), P(.5), P(.75), P(1)], .012, 1, 5, 16), white); for (let k = 1; k < 12; k++) { const p = P(k / 12), a = Math.atan2(u - x, v - z), sh = new THREE.Shape(); sh.moveTo(-.2, 0); sh.lineTo(.2, 0); sh.lineTo(0, -.42); b.add(new THREE.ShapeGeometry(sh).rotateY(a + PI / 2), flat(fl[k % 5]), ...p); } });
  for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + PI / 4, x = Math.cos(a) * 10.4, z = Math.sin(a) * 10.4; b.at(x, z, Math.atan2(-x, -z), () => { for (let k = 0; k < 3; k++) b.add(box(2.2, .06, .15, 0, .5, -.18 + k * .18), wood); for (let k = 0; k < 2; k++) b.add(box(2.2, .15, .06, 0, .78 + k * .2, -.3), wood); for (const q of [-1, 1]) b.add(box(.08, .5, .5, q * .95, .25, 0), flat('#4a0d2a', .4)); }); BLOCKS.push({ x, z, r: 1.25 }); }
  for (let i = 0; i < 40; i++) { const a = i / 40 * TAU, x = Math.cos(a) * 32.3, z = Math.sin(a) * 32.3; b.add(ball(1.1, x, .7, z, 1.6, 1, 1.6, 8), leaf[i % 2]); for (let k = 0; k < 4; k++) b.add(ball(.13, x + (R() - .5) * 2, 1.3 + R() * .45, z + (R() - .5) * 2, 1, 1, 1, 6), flat(fl[(i + k) % 5])); }
  grassPatch(s, FX.touch ? 3500 : 12000, r => { const a = r() * TAU, q = 34.1 + r() * r() * 15; return [Math.cos(a) * q, Math.sin(a) * q]; }, .34);
  b.flush(s); return s;
}
// Little window displays
function display(b, p, cx, ww, z, q) {
  const pal = ['#e3372e', '#ffc93d', '#2fb7b0', '#ff5c9a', '#7a3fb0', '#2a5bd7'], wh = flat('#fff6ee', .5), g = flat('#e0b84f', .3, .8);
  const n = Math.max(1, Math.floor(ww / 1.2));
  for (let i = 0; i < n; i++) {
    const x = cx + (i - (n - 1) / 2) * 1.15, c = pal[(i + (q > 0 ? 3 : 0)) % 6], m = flat(c, .5);
    if (p.id === 'clothes' || p.id === 'hall' || p.id === 'copy') { const B = bodyShape(SHAPES.a), T = g => g.scale(1.15, 1.15, 1.15).translate(x, 1.55, z); b.add(T(shell(B, .1, .5, .012)), m); b.add(T(skirt(B, .19, i % 2 ? -.66 : -.34, { flare: i % 2 ? .26 : .16, pow: .8, amp: .05 })), m); b.add(T(rod(.015, .015, 1, 0, -.4, 0)), g); b.add(rod(.25, .28, .06, x, .63, z), g); }
    if (p.id === 'hair') { b.add(rod(.1, .16, .5, x, .85, z), wh); b.add(ball(.24, x, 1.35, z, .9, 1.12, .95), wh); b.add(ball(.29, x, 1.45, z - .06, 1, 1, 1), m); b.add(ball(.26, x, 1.15, z - .14, 1.1, 1.3, .7), m); }
    if (p.id === 'beauty') for (let k = 0; k < 3; k++) { const X = x - .3 + k * .3, h = .3 + k % 2 * .18; b.add(rod(.09, .09, h, X, .62 + h / 2, z), g); b.add(ball(.075, X, .68 + h, z, 1, 1.7, 1), flat(pal[(i + k) % 6], .3)); }
    if (p.id === 'shoes') for (let k = 0; k < 2; k++) { b.add(box(.95, .05, .5, x, 1 + k * .75, z), wh); for (const e of [-.18, .18]) { const s = merge([foot(.006, { top: .55, sole: .006, toe: .02 }), rod(.013, .006, .1, 0, -.115, -.045)]); s.rotateX(.6).scale(2.3, 2.3, 2.3).translate(x + e, 1.4 + k * .75, z); b.add(s, flat(pal[(i + k * 2) % 6], .3)); } }
    if (ROOFS[p.id]) { const l = MENUS[p.id], f = k => { const o = new Batch(); FOODS[l[(i * 3 + k + (q > 0 ? 2 : 0)) % l.length]].m(o); return o; }; for (let k = 0; k < 2; k++) { b.add(box(1, .05, .5, x, .95 + k * .7, z), wh); for (const [m, gs] of f(k).m) for (const g2 of gs) b.add(g2.scale(3, 3, 3).translate(x, .98 + k * .7, z), m); } }
    if (p.id === 'dash') for (let k = 0; k < 5; k++) b.add(rod(.26, .26, .08, x + (k % 2) * .05, .68 + k * .1, z), g);
    if (p.id === 'beat') { b.add(box(.75, 1.2, .5, x, 1.2, z), flat('#4a0d2a', .5)); b.add(rod(.24, .24, .06, 0, 0, 0, 24).rotateX(PI / 2).translate(x, .98, z + .26), m); b.add(rod(.14, .14, .06, 0, 0, 0, 24).rotateX(PI / 2).translate(x, 1.5, z + .26), m); }
  }
}
function lightsFor(s, key = .72, amb = .58, tint = '#ffd2c4') {
  s.add(new THREE.HemisphereLight(0xffffff, C(tint), amb)); const d = new THREE.DirectionalLight(C('#fff3e4'), key); d.position.set(2.2, 4.6, 4.5); d.castShadow = true; d.shadow.mapSize.set(1024, 1024); Object.assign(d.shadow.camera, { left: -3, right: 3, top: 3.5, bottom: -2, near: .5, far: 14 }); d.shadow.normalBias = .02; d.shadow.bias = -.0004; s.add(d, d.target); return d;
}
function buildStudio() {
  const s = new THREE.Scene(), b = new Batch(); s.background = C('#ff9db8'); lightsFor(s, .86, .44, '#ffb3ab'); { const rim = new THREE.DirectionalLight(C('#ff9ad0'), .5); rim.position.set(-3, 3, -4); s.add(rim); }
  const w = flat('#fff6ee', .6), r = flat('#e3372e', .5), g = flat('#e0b84f', .3, .8), bulb = shine('#ffe9b8', 2.4);
  b.add(new THREE.CylinderGeometry(9, 9, 12, 60, 1, true, PI * .5, PI).translate(0, 5, 2), flat('#ff9db8', .95)); b.add(new THREE.CircleGeometry(16, 60).rotateX(-PI / 2).translate(0, -.24, 0), flat('#ffb7ca', .7));
  b.add(rod(1.15, 1.25, .14, 0, -.07, 0, 60), w); b.add(rod(1.5, 1.6, .12, 0, -.18, 0, 60), r);
  const sh = new THREE.Shape(); sh.moveTo(-1.5, 0); sh.lineTo(-1.5, 2.1); sh.absarc(0, 2.1, 1.5, PI, 0, true); sh.lineTo(1.5, 0);
  b.add(new THREE.ExtrudeGeometry(sh, { depth: .12, bevelEnabled: false, curveSegments: 40 }), g, 0, -.2, -2.7); b.add(new THREE.ShapeGeometry(sh, 40).scale(.93, .95, 1), flat('#ffe3da', .15, .1), 0, -.18, -2.56);
  for (let i = 0; i <= 14; i++) { const a = i / 14 * PI; b.add(ball(.065, Math.cos(a) * 1.5, 1.9 + Math.sin(a) * 1.5, -2.54), bulb); } for (const q of [-1, 1]) for (let i = 0; i < 5; i++) b.add(ball(.065, q * 1.5, .1 + i * .38, -2.54), bulb);
  for (const q of [-1, 1]) { // clothes rails
    b.at(q * 3.3, -2, -q * .5, () => { b.add(rod(.03, .03, 2.2, 0, 1.75, 0).rotateZ(0), g, -1.05); b.add(rod(.03, .03, 2.2, 0, 1.75, 0), g, 1.05); b.add(new THREE.CylinderGeometry(.03, .03, 2.1, 10).rotateZ(PI / 2).translate(0, 1.7, 0), g); ['#e3372e', '#ffc93d', '#fff6ee', '#2fb7b0', '#8f1535', '#7fc8f2', '#ff5c9a', '#f7e3c8'].forEach((c, i) => b.add(box(.12, .95 + (i % 3) * .2, .5, -.85 + i * .24, 1.12 - (i % 3) * .1, 0), flat(c))); });
  }
  b.flush(s); return s;
}
function buildStage() {
  const s = new THREE.Scene(), b = new Batch(); s.background = C('#3a0a22'); s.fog = new THREE.Fog(C('#3a0a22'), 16, 40);
  s.userData.key = lightsFor(s, .92, .32, '#a02c66'); Object.assign(s.userData.key.shadow.camera, { left: -4, right: 4 });
  const w = flat('#ef8fb0', .16, .1), dk = flat('#5c1236', .8), g = flat('#e0b84f', .3, .8), glow = shine('#ff4f8d', 3.2);
  b.add(box(60, .2, 60, 0, -.9, 0), flat('#4a0d2a', .9)); b.add(box(3, .8, 20, 0, -.4, 0), w); b.add(box(11, .8, 5, 0, -.4, -11), w); for (const q of [-1, 1]) { b.add(box(.08, .1, 20, q * 1.5, -.04, 0), glow); b.add(box(3.9, .1, .08, q * 3.5, -.04, -8.5), glow); }
  b.add(box(.1, .1, .08, 0, -.04, 10), glow); b.add(box(3.05, .1, .08, 0, -.04, 10), glow);
  for (const q of [-1, 1]) for (let i = 0; i < 7; i++) b.add(new THREE.CylinderGeometry(.5, .5, 8, 12, 1, true).scale(.8, 1, .6).translate(q * (4.8 + i * .75), 3, -13), flat(i % 2 ? '#e3372e' : '#b8231c', .8));
  b.add(box(9.6, 5.6, .3, 0, 3.1, -13.4), g); 
  for (let i = 0; i < 4; i++) for (const q of [-1, 1]) { b.add(rod(.16, .24, .5, 0, 0, 0).rotateZ(q * .5).translate(q * 3.6, 6.4, 5 - i * 4.5), flat('#1d0713', .5)); }
  const sc = document.createElement('canvas'); sc.width = 1024; sc.height = 580; const st = new THREE.CanvasTexture(sc); st.encoding = THREE.sRGBEncoding; const scr = new THREE.Mesh(new THREE.PlaneGeometry(9.2, 5.2), shine('#ffffff', 1.12, { map: st, fog: false })); scr.position.set(0, 3.1, -13.2); s.add(scr);
  s.userData.screen = (big, small, cs = ['#e3372e', '#ffb3cf', '#ffc93d']) => { const x = sc.getContext('2d'); x.fillStyle = cs[0]; x.fillRect(0, 0, 1024, 580); for (let i = 0; i < 24; i++) { x.fillStyle = i % 2 ? cs[1] : cs[0]; x.globalAlpha = .4; x.beginPath(); x.moveTo(512, 330); x.arc(512, 330, 900, i / 24 * TAU, (i + 1) / 24 * TAU); x.fill(); } x.globalAlpha = 1; x.textAlign = 'center'; x.lineJoin = 'round'; let q = 150; x.font = q + 'px ' + FONT; while (x.measureText(big).width > 930) x.font = (q -= 5) + 'px ' + FONT; x.lineWidth = 22; x.strokeStyle = '#4a0d2a'; x.fillStyle = '#fff'; x.strokeText(big, 512, 310); x.fillText(big, 512, 310); x.font = '54px ' + FONT; x.lineWidth = 14; x.strokeText(small, 512, 420); x.fillText(small, 512, 420); st.needsUpdate = true; };
  // light beams
  const beam = new THREE.MeshBasicMaterial({ color: C('#ffd6e0'), transparent: true, opacity: .03, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }), beams = [];
  for (let i = 0; i < 4; i++) for (const q of [-1, 1]) { const m = new THREE.Mesh(new THREE.ConeGeometry(1.2, 7.4, 24, 1, true).translate(0, -3.7, 0), beam); m.position.set(q * 3.6, 6.3, 5 - i * 4.5); m.rotation.z = -q * .5; s.add(m); beams.push(m); }
  // audience
  const N = 120, bg = merge([surf(10, 14, (a, t) => { const r = [.2, .2, .2, .21, .225, .24, .245, .235, .19, .1, .05][Math.round(t * 10)]; return [Math.sin(a) * r, .05 + t * .72, Math.cos(a) * r * .68]; }), ball(.07, .24, .52, .05, 1, 2.4, 1, 6), ball(.07, -.24, .52, .05, 1, 2.4, 1, 6)]), am = new THREE.InstancedMesh(bg, new THREE.MeshStandardMaterial({ roughness: .9, envMapIntensity: .12, side: THREE.DoubleSide }), N), sm = new THREE.InstancedMesh(merge([ball(.16, 0, .95, .02, .95, 1.08, 1, 10), rod(.05, .05, .14, 0, .78, 0, 8)]), new THREE.MeshStandardMaterial({ roughness: .7, envMapIntensity: .12 }), N), hm = new THREE.InstancedMesh(ball(.178, 0, 1.0, -.035, 1, 1, 1, 10), new THREE.MeshStandardMaterial({ roughness: .7 }), N), M = new THREE.Matrix4(), r = rnd(8), ppl = [];
  for (let i = 0; i < N; i++) { const q = i % 2 ? 1 : -1, row = (i >> 1) % 4, k = i >> 3; ppl.push([q * (2.5 + row * .85 + r() * .15), -.8 + row * .28, -7.2 + k * 1.15 + r() * .2 + (row % 2) * .4, r() * 6, -q * PI / 2]); am.setColorAt(i, C(pick(['#b04a6c', '#c96a4a', '#8a4a80', '#d9a05a', '#5a6a9a', '#4f8f88']))); sm.setColorAt(i, C(pick(SKINS))); hm.setColorAt(i, C(HAIRC[Math.floor(r() * 8)])); } s.add(am, sm, hm);
  for (const q of [-1, 1]) for (let i = 0; i < 4; i++) b.add(box(.85, .28 * i + .1, 20, q * (2.5 + i * .85), -.85 + .14 * i, 0), dk);
  const fg = new THREE.BufferGeometry(), fn = 14, fp = new Float32Array(fn * 3), fl = new THREE.Points(fg, new THREE.PointsMaterial({ color: 0xffffff, size: .55, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, map: canvasTex(64, 64, x => { const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, '#fff'); g.addColorStop(.2, '#fffb'); g.addColorStop(1, '#fff0'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); }, false) })); fg.setAttribute('position', new THREE.BufferAttribute(fp, 3)); fl.frustumCulled = false; s.add(fl);
  s.userData.hype = .3;
  s.userData.tick = t => { const h = s.userData.hype; ppl.forEach((p, i) => { M.makeRotationY(p[4]); M.setPosition(p[0], p[1] + Math.abs(Math.sin(t * (3 + h * 4) + p[3])) * .09 * h * 2, p[2]); am.setMatrixAt(i, M); hm.setMatrixAt(i, M); sm.setMatrixAt(i, M); }); am.instanceMatrix.needsUpdate = sm.instanceMatrix.needsUpdate = hm.instanceMatrix.needsUpdate = true; for (let i = 0; i < fn; i++) { const on = Math.random() < h * .1, p = pick(ppl); fp[i * 3] = p[0]; fp[i * 3 + 1] = on ? p[1] + 1 : -50; fp[i * 3 + 2] = p[2]; } fg.attributes.position.needsUpdate = true; beams.forEach((m, i) => m.rotation.x = .18 * Math.sin(t * .8 + i)); };
  const pod = new THREE.Group(); [[0, .75, '#ffc93d'], [-1.5, .5, '#cfd5e0'], [1.5, .28, '#d8935a']].forEach(([x, h, c]) => { const m = new THREE.Mesh(box(1.4, h, 1.4, x, h / 2, 0), flat(c, .3, .4)); m.castShadow = m.receiveShadow = true; pod.add(m); }); pod.position.set(0, 0, -10.6); pod.visible = false; s.add(pod); s.userData.podium = pod;
  b.flush(s); return s;
}
function makeEnv(renderer) { // soft studio reflections for satin, leather and sequins
  const s = new THREE.Scene(); s.add(new THREE.Mesh(new THREE.BoxGeometry(20, 20, 20), new THREE.MeshBasicMaterial({ color: C('#d99aa8'), side: THREE.BackSide })));
  for (const [x, y, z, w, h, c] of [[0, 9, 0, 9, 9, 6], [-9, 2, 4, 3, 9, 4], [9, 2, 4, 3, 9, 4], [0, 3, 9, 8, 3, 2.5]]) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, y > 8 ? .1 : h, y > 8 ? h : .1 + Math.abs(x) * .5), new THREE.MeshBasicMaterial({ color: new THREE.Color(c, c, c) })); m.position.set(x, y, z); s.add(m); }
  const p = new THREE.PMREMGenerator(renderer), t = p.fromScene(s, .04).texture; p.dispose(); return t;
}
