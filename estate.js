// estate.js: the house you can buy, the cars for its garage and the pets for its yard. All modelled in code.
const HOUSE_PRICE = 20000, GARAGE = 3, PEN_MAX = 5;
// z: cowl, roof front, roof back, rear deck. h: nose, cowl, deck, roof
const CARS = {
  hatch: { n: 'Pip hatchback', price: 2500, c: '#ff5c9a', top: 17, pull: 6, L: 3.5, W: 1.66, gc: .24, wr: .32, z: [.9, .35, -1.25, -1.66], h: [.74, .92, .96, 1.52], d: 'Small, cheerful, easy to park.' },
  buggy: { n: 'Dune buggy', price: 4000, c: '#ffc93d', top: 19, pull: 8, L: 3.3, W: 1.75, gc: .42, wr: .44, z: [.75, 0, 0, -.95], h: [.82, .98, .92, 0], open: 1, roll: 1, d: 'No roof, no doors, no worries.' },
  cabrio: { n: 'Riviera convertible', price: 7500, c: '#e3372e', top: 24, pull: 8, L: 4.3, W: 1.78, gc: .22, wr: .34, z: [.72, 0, 0, -1.05], h: [.74, .9, .9, 0], open: 1, d: 'Top down, hair everywhere.' },
  truck: { n: 'Trailhead pickup', price: 9500, c: '#1f8a5b', top: 21, pull: 8, L: 4.7, W: 1.92, gc: .46, wr: .45, z: [1.05, .55, -.5, -.68], h: [1.06, 1.22, 1.2, 1.88], bed: 1, d: 'Room for every hat box you own.' },
  coupe: { n: 'Comet coupe', price: 15000, c: '#2a5bd7', top: 34, pull: 13, L: 4.4, W: 1.9, gc: .16, wr: .36, z: [.85, 0, -.7, -1.85], h: [.6, .84, .88, 1.2], wing: 1, d: 'Low, loud and very quick.' },
  limo: { n: 'Red carpet limousine', price: 25000, c: '#2a2230', top: 25, pull: 6, L: 6.1, W: 1.88, gc: .22, wr: .35, z: [1.6, 1.15, -2.15, -2.5], h: [.84, .98, 1.0, 1.52], gold: 1, d: 'Arrive like the show is about you.' }
};
const PETS = {
  duck: { n: 'Duckling', price: 300, c: '#ffd84f', c2: '#ff8a2a', say: 'Quack' },
  bunny: { n: 'Bunny', price: 400, c: '#f3e3d6', c2: '#ffb3c4', say: 'Sniff sniff' },
  cat: { n: 'Kitten', price: 600, c: '#f0a04b', c2: '#fff3e4', say: 'Purr' },
  pup: { n: 'Puppy', price: 800, c: '#c98a4b', c2: '#fff1df', say: 'Woof' },
  axolotl: { n: 'Axolotl', price: 1200, c: '#ffb3cf', c2: '#f0568c', say: 'Blub blub', swim: 1 },
  alpaca: { n: 'Alpaca', price: 2500, c: '#fbeee0', c2: '#d8a878', say: 'Hmmm' },
  pony: { n: 'Pony', price: 4000, c: '#e9d2b8', c2: '#ff7fb0', say: 'Neigh' }
};
const PETC = ['#fbeee0', '#ffd84f', '#f0a04b', '#c98a4b', '#7a4a2a', '#4a3a3a', '#a9a4ab', '#ffb3cf', '#b79be8', '#7fc8f2'];

/* ---------- cars: the nose points along +z ---------- */
const paint = c => { const k = 'paint' + c; return matCache[k] = matCache[k] || new THREE.MeshStandardMaterial({ color: C(c), roughness: .28, metalness: .2, envMapIntensity: lum(c) < .25 ? .22 : .6, side: THREE.DoubleSide }); };
function slab(shape, w, bev = .05, seg = 4) { const g = new THREE.ExtrudeGeometry(shape, { depth: w - bev * 2, bevelEnabled: bev > 0, bevelSize: bev, bevelThickness: bev, bevelSegments: seg, curveSegments: 14 }); g.translate(0, 0, -(w - bev * 2) / 2); g.rotateY(-PI / 2); return g; }
function makeCar(kind, colour) {
  const s = CARS[kind], b = new Batch(), root = new THREE.Group(), body = new THREE.Group(); root.add(body); const { L, W, gc, wr } = s, [zc, zf, zr, zt] = s.z, [hf, hc, ht, hr] = s.h, E = L / 2, col = paint(colour || s.c);
  const dark = flat('#1b1420', .55), black = flat('#2a2230', .8), chrome = s.gold ? flat('#e0b84f', .25, .85) : flat('#e6e8ee', .22, .85), glass = new THREE.MeshStandardMaterial({ color: C('#23303d'), roughness: .06, metalness: .4, envMapIntensity: 1, transparent: true, opacity: .86, side: THREE.DoubleSide }), seat = flat('#fff1e0', .6), lamp = new THREE.MeshBasicMaterial({ color: C('#fff6d8') }), tail = flat('#ff2d2d', .3, 0, '#a01010');
  const af = E - wr * 2.05, ar = -E + wr * 2.05, wa = wr + .07, k = Math.asin(clamp((wr - gc) / wa, -1, 1)), dx = wa * Math.cos(k), sh = new THREE.Shape();
  sh.moveTo(-E + .16, gc); sh.lineTo(ar - dx, gc); sh.absarc(ar, wr, wa, PI + k, -k, true); sh.lineTo(af - dx, gc); sh.absarc(af, wr, wa, PI + k, -k, true); sh.lineTo(E - .12, gc);
  sh.quadraticCurveTo(E, gc, E, gc + .16); sh.lineTo(E - .02, hf - .2); sh.quadraticCurveTo(E - .05, hf, E - .32, hf + .02); sh.quadraticCurveTo((E + zc) / 2, hc - .02, zc, hc); sh.lineTo(zt, ht); sh.lineTo(-E + .2, ht - .04); sh.quadraticCurveTo(-E, ht - .06, -E, ht - .26); sh.lineTo(-E, gc + .15); sh.quadraticCurveTo(-E, gc, -E + .16, gc);
  b.add(slab(sh, W, .07), col); b.add(box(W - .5, .16, L - .5, 0, gc + .02, 0), dark);
  for (const z of [af, ar]) b.add(box(W - .16, wr * 1.5, wa * 1.9, 0, wr + .1, z), dark); // dark inside the arches
  if (!s.open) {
    const cw = W * .86, tap = g => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) * (1 - .2 * clamp((p.getY(i) - hc) / (hr - hc)))); g.computeVertexNormals(); return g; };
    const cab = new THREE.Shape(); cab.moveTo(zc, hc - .06); cab.quadraticCurveTo((zc + zf) / 2 - .03, (hc + hr) / 2 + .05, zf, hr - .03); cab.lineTo(zr, hr - .03); cab.quadraticCurveTo((zr + zt) / 2 - .02, (ht + hr) / 2 + .06, zt, ht - .06); b.add(tap(slab(cab, cw, .03)), glass);
    const cap = new THREE.Shape(); cap.moveTo(zf + .1, hr - .07); cap.quadraticCurveTo(zf, hr + .015, zf - .16, hr + .02); cap.lineTo(zr + .1, hr + .02); cap.quadraticCurveTo(zr - .02, hr + .01, zr - .1, hr - .07); b.add(tap(slab(cap, cw + .05, .03)), col);
    const x0 = cw / 2 + .005, x1 = x0 * .81, B = L > 5 ? [.55, -.55] : [(zf + zr) / 2 - .08];
    for (const q of [-1, 1]) { b.add(lock([[q * x0, hc - .02, zc], [q * (x0 + x1) / 2, (hc + hr) / 2 + .03, (zc + zf) / 2 - .02], [q * x1, hr - .03, zf]], .035, 1, 6, 8), col); b.add(lock([[q * x0, ht - .02, zt], [q * (x0 + x1) / 2, (ht + hr) / 2 + .04, (zr + zt) / 2 - .01], [q * x1, hr - .03, zr]], .05, 1, 6, 8), col); for (const z of B) b.add(lock([[q * x0, hc - .02, z], [q * x1, hr - .03, z]], .035, 1, 6, 4), col); }
  } else { // seats, wheel and a windscreen
    b.add(box(W * .74, .05, zc - zt - .15, 0, hc + .015, (zc + zt) / 2), dark);
    for (const q of [-1, 1]) { b.add(ball(.24, q * .38, hc - .02, -.22, 1, .45, 1.05), seat); b.add(ball(.25, q * .38, hc + .26, -.5, .95, 1.25, .42), seat); }
    b.add(new THREE.TorusGeometry(.17, .022, 8, 24).rotateX(-.5).translate(.38, hc + .2, .36), dark);
    const ws = [[-W * .4, hc, zc - .02], [-W * .36, hc + .4, zc - .24], [W * .36, hc + .4, zc - .24], [W * .4, hc, zc - .02]]; b.add(lock(ws, .022, 1, 6, 30), chrome); const g = surf(4, 8, (a, t) => [a * W * lerp(.38, .34, t), hc + t * .38, zc - .02 - t * .22], { a0: -1, a1: 1 }); b.add(g, new THREE.MeshStandardMaterial({ color: C('#cfeaf5'), roughness: .05, transparent: true, opacity: .35, side: THREE.DoubleSide, depthWrite: false }));
    if (s.roll) for (const z of [-.72, -.98]) b.add(lock([[-W * .4, hc - .05, z], [-W * .38, hc + .85, z + .1], [W * .38, hc + .85, z + .1], [W * .4, hc - .05, z]], .04, 1, 8, 30), chrome);
  }
  if (s.bed) { b.add(box(W * .8, .04, E + zt - .28, 0, ht + .012, (zt - E) / 2 - .02), black); for (const q of [-1, 1]) b.add(box(.06, .12, E + zt - .2, q * (W / 2 - .1), ht + .05, (zt - E) / 2), col); b.add(box(W - .2, .12, .06, 0, ht + .05, -E + .16), col); }
  if (s.wing) { for (const q of [-1, 1]) b.add(box(.05, .2, .14, q * .55, ht + .06, -E + .35), dark); b.add(box(W * .94, .04, .34, 0, ht + .18, -E + .3), col); }
  for (const q of [-1, 1]) {
    b.add(ball(.13, q * W * .36, hf - .13, E + .02, 1.1, .8, .5, 10), lamp); b.add(new THREE.TorusGeometry(.13, .018, 6, 20).scale(1.12, .82, 1).translate(q * W * .36, hf - .13, E + .06), chrome); b.add(box(.3, .12, .05, q * W * .35, ht - .22, -E - .07), tail);
    b.add(ball(.09, q * (W / 2 + .1), hc + .06, zc - .12, .7, .8, 1, 8), col); const D = L > 5 ? [.55, -.55, -1.6] : s.open ? [] : [(zf + zr) / 2 - .08]; for (const z of D.concat(zc - .1)) b.add(box(.012, hc - gc - .22, .014, q * W / 2, (hc + gc) / 2 + .04, z), dark); for (const z of D.concat(s.open ? [-.45] : [])) b.add(box(.03, .03, .16, q * (W / 2 + .008), hc - .17, z + .22), chrome);
  }
  b.add(box(W * .5, .13, .04, 0, hf - .3, E + .065), dark); b.add(box(W * .54, .03, .05, 0, hf - .21, E + .07), chrome); b.add(box(W * .9, .1, .1, 0, gc + .1, E + .07), s.gold ? chrome : dark); b.add(box(W * .9, .1, .1, 0, gc + .1, -E - .07), s.gold ? chrome : dark);
  const plate = sign('STRUT', '#fff6ee', '#4a0d2a', 256, 96), pm = texMat(plate); b.add(new THREE.PlaneGeometry(.42, .15).rotateY(PI).translate(0, gc + .3, -E - .085), pm); b.flush(body);
  const wheels = [];
  for (const [x, z, f] of [[-1, af, 1], [1, af, 1], [-1, ar, 0], [1, ar, 0]]) {
    const st = new THREE.Group(), sp = new THREE.Group(), wb = new Batch(); st.position.set(x * (W / 2 - .1), wr, z); st.add(sp); root.add(st);
    wb.add(new THREE.CylinderGeometry(wr, wr, .24, 28).rotateZ(PI / 2), dark); wb.add(new THREE.CylinderGeometry(wr * .62, wr * .62, .26, 24).rotateZ(PI / 2), black); wb.add(new THREE.TorusGeometry(wr * .62, .02, 6, 24).rotateY(PI / 2).translate(x * .13, 0, 0), chrome); wb.add(ball(wr * .16, x * .13, 0, 0, .6, 1, 1, 8), chrome); for (let i = 0; i < 5; i++) wb.add(box(.03, wr * .56, wr * .16, 0, wr * .32, 0).rotateX(i * TAU / 5).translate(x * .13, 0, 0), chrome); wb.flush(sp); wheels.push({ st, sp, f });
  }
  return { root, body, wheels, s, kind, seatY: hc - .5 };
}

/* ---------- pets ---------- */
function makePet(kind, colour) {
  const s = PETS[kind], c = colour || s.c, M = cloth(c), M2 = cloth(s.c2), Dk = cloth('#2a1a1e', 'solid', null, 'satin'), W = cloth('#ffffff'), root = new THREE.Group(), body = new THREE.Group(), head = new THREE.Group(), tail = new THREE.Group(), legs = []; root.add(body); body.add(head, tail);
  const put = (g, mat, geo) => { const m = new THREE.Mesh(Array.isArray(geo) ? merge(geo) : geo, mat); m.castShadow = m.receiveShadow = true; g.add(m); };
  const eyes = (r, x, y, z) => { put(head, Dk, [-1, 1].map(q => ball(r, q * x, y, z, .8, 1.1, .7, 10))); put(head, W, [-1, 1].map(q => ball(r * .34, q * x + r * .2, y + r * .45, z + r * .52, 1, 1, 1, 6))); };
  const leg = (x, y, z, h, r, foot = M) => { const g = new THREE.Group(); g.position.set(x, y, z); body.add(g); put(g, M, [ball(r * 1.15), rod(r, r * .82, h, 0, -h / 2, 0, 12)]); put(g, foot, ball(r * 1.12, 0, -h, r * .25, 1, .7, 1.25, 8)); legs.push(g); };
  const quad = (y, x, zf, zb, h, r, f) => { leg(-x, y, zf, h, r, f); leg(x, y, zf, h, r, f); leg(-x, y, zb, h, r, f); leg(x, y, zb, h, r, f); };
  const P = { root, body, head, tail, legs, kind, hop: 0, t: Math.random() * 9, ph: 0, joy: 0, size: .5, tall: .6 };
  if (kind === 'duck') {
    put(body, M, [ball(.15, 0, .2, 0, .95, .85, 1.25, 14), ball(.07, 0, .25, -.18, 1, .9, 1.2, 10)]); put(body, M, [-1, 1].map(q => ball(.09, q * .13, .22, -.02, .4, .75, 1.25, 10))); head.position.set(0, .34, .12); put(head, M, [ball(.105, 0, .06, 0, 1, 1, 1, 14), ball(.02, 0, .17, -.01, .6, 1.4, 1, 6)]); put(head, M2, ball(.05, 0, .035, .11, 1.05, .42, 1.2, 10)); eyes(.021, .055, .085, .082);
    leg(-.06, .1, .01, .08, .014, M2); leg(.06, .1, .01, .08, .014, M2); P.size = .3; P.tall = .5;
  } else if (kind === 'bunny') {
    put(body, M, [ball(.15, 0, .2, -.05, 1, 1.02, 1.2, 14), ball(.11, 0, .2, .1, 1, 1, 1, 12), ball(.09, -.1, .13, -.1, .7, 1, 1.3, 10), ball(.09, .1, .13, -.1, .7, 1, 1.3, 10)]); put(body, M2, ball(.08, 0, .16, .15, 1, 1, .8, 10)); head.position.set(0, .34, .17); put(head, M, [ball(.12, 0, .03, 0, 1, .95, 1, 14), ...[-1, 1].map(q => ball(.036, q * .05, .2, -.03, .9, 3, .55, 10).rotateZ(-q * .08))]); put(head, M2, [-1, 1].map(q => ball(.02, q * .05, .2, -.013, .9, 4.2, .5, 8).rotateZ(-q * .08)).concat(ball(.014, 0, .02, .122, 1.3, .9, .7, 6))); eyes(.024, .068, .05, .088);
    tail.position.set(0, .2, -.23); put(tail, W, ball(.055)); quad(.09, .075, .12, -.12, .06, .032, M); P.hop = 1; P.size = .32; P.tall = .62;
  } else if (kind === 'axolotl') {
    put(body, M, [ball(.12, 0, .15, -.02, 1, .85, 1.75, 16), lock([[0, .15, -.15], [0, .15, -.3], [0, .17, -.44]], t => lerp(.085, .012, t), 1, 10, 10)]); put(body, M2, ball(.085, 0, .115, .02, .9, .7, 1.9, 12)); quad(.12, .11, .1, -.13, .07, .026, M);
    head.position.set(0, .2, .25); put(head, M, [ball(.165, 0, .02, 0, 1.12, .78, .92, 18), ball(.1, 0, -.02, .1, 1.35, .62, .8, 12)]);
    const g = [], fz = []; for (const q of [-1, 1]) for (let i = 0; i < 3; i++) { const a = .85 - i * .62, L = .2 - Math.abs(i - 1) * .02, x = q * .15, y = .06 - i * .035, pt = t => [x + q * Math.cos(a) * L * t, y + Math.sin(a) * L * t + .03 * Math.sin(t * PI), -.05 - .07 * t]; g.push(lock([pt(0), pt(.5), pt(1)], t => .017 * (1 - t * .5), 1, 6, 8)); for (let k = 1; k < 8; k++) { const p = pt(k / 7); for (const e of [-1, 1]) fz.push(ball(.017, p[0] - Math.sin(a) * e * .022 * q, p[1] + Math.cos(a) * e * .022, p[2] - .008, 1, 1, .7, 5)); } }
    put(head, M2, g.concat(fz)); eyes(.021, .125, .045, .098); put(head, cloth('#7a2347'), lock([[-.075, .005, .148], [-.04, -.018, .17], [0, -.024, .178], [.04, -.018, .17], [.075, .005, .148]], .0055, 1, 5, 12)); put(head, M2, [-1, 1].map(q => ball(.024, q * .1, -.005, .128, 1.1, .7, .5, 8)));
    tail.position.set(0, .16, -.2); const f = new THREE.Shape(); f.moveTo(0, .02); f.bezierCurveTo(-.1, .13, -.24, .13, -.33, .02); f.bezierCurveTo(-.24, -.1, -.1, -.09, 0, -.02); put(tail, cloth(mix(c, .25)), slab(f, .016, .003, 1));
    P.bubble = new THREE.Mesh(new THREE.SphereGeometry(.46, 28, 20), new THREE.MeshStandardMaterial({ color: C('#9fe4f7'), roughness: .04, metalness: .1, envMapIntensity: 1, transparent: true, opacity: .3, depthWrite: false })); P.bubble.position.y = .46; P.bubble.visible = false; root.add(P.bubble); P.size = .45; P.tall = .62;
  } else if (kind === 'cat' || kind === 'pup') {
    const cat = kind === 'cat', h = cat ? .2 : .23, y = h + .07, bz = cat ? 1.75 : 1.6, r = cat ? .115 : .14;
    put(body, M, [ball(r, 0, y + .06, -.02, 1, 1, bz, 14), ball(r * 1.02, 0, y + .08, .13, 1, 1.02, .9, 12)]); put(body, M2, ball(r * .8, 0, y + .03, .17, .9, 1.05, .8, 10)); quad(y, r * .62, .15, -.17, h, cat ? .032 : .042, M2);
    head.position.set(0, y + .22, .26); put(head, M, ball(cat ? .125 : .135, 0, .03, 0, 1, .93, .95, 14)); put(head, M2, cat ? [ball(.042, -.028, -.015, .105, 1, .8, .7, 8), ball(.042, .028, -.015, .105, 1, .8, .7, 8)] : [ball(.075, 0, -.012, .115, 1, .78, 1.05, 12)]); put(head, Dk, ball(cat ? .013 : .026, 0, cat ? .008 : .02, cat ? .135 : .185, 1.3, .9, .8, 8));
    if (cat) { put(head, M, [-1, 1].map(q => new THREE.ConeGeometry(.05, .1, 4).rotateY(PI / 4).scale(1, 1, .55).rotateZ(-q * .25).translate(q * .075, .145, -.005))); put(head, cloth('#ffb3c4'), [-1, 1].map(q => new THREE.ConeGeometry(.028, .06, 4).rotateY(PI / 4).scale(1, 1, .5).rotateZ(-q * .25).translate(q * .074, .138, .012))); put(head, W, [-1, 1].flatMap(q => [-.01, .012].map(v => lock([[q * .04, -.01 + v, .13], [q * .1, v, .13], [q * .16, v * 2.4, .11]], .0025, 1, 4, 5)))); }
    else { put(head, cloth(mix(c, -.35)), [-1, 1].map(q => ball(.05, q * .135, -.005, -.005, .5, 1.75, 1, 10).rotateZ(q * .06))); put(body, cloth('#e3372e'), new THREE.TorusGeometry(.085, .016, 8, 22).rotateX(1.15).translate(0, y + .16, .2)); put(body, cloth('#ffc93d', 'solid', null, 'metal'), ball(.022, 0, y + .085, .285, 1, 1, .5, 8)); }
    eyes(cat ? .028 : .025, .056, .05, cat ? .098 : .108); tail.position.set(0, y + .1, -.2); put(tail, M, lock(cat ? [[0, 0, 0], [0, .06, -.12], [0, .2, -.17], [0, .32, -.12]] : [[0, 0, 0], [0, .08, -.07], [0, .2, -.09]], t => (cat ? .024 : .032) * (1 - t * .45), 1, 8, 10)); if (!cat) put(tail, M2, ball(.024, 0, .2, -.09)); else put(tail, M2, ball(.017, 0, .32, -.12)); P.size = .42; P.tall = .75;
  } else {
    const al = kind === 'alpaca', h = al ? .5 : .52, y = h + .08, r = al ? .25 : .24; quad(y, r * .6, .3, -.3, h, al ? .055 : .06, al ? M2 : cloth('#5a3a30')); const rr = rnd(al ? 6 : 3);
    if (al) { put(body, M, [ball(r, 0, y + .14, 0, 1, .95, 1.55, 14)].concat(Array.from({ length: 60 }, (_, i) => { const d = fib(i, 60); return ball(.075 + rr() * .03, d[0] * r, y + .15 + d[1] * r * .95, d[2] * r * 1.5, 1, 1, 1, 6); }), Array.from({ length: 22 }, (_, i) => ball(.075, (rr() - .5) * .16, y + .3 + i * .026, .36 + i * .004 + (rr() - .5) * .1, 1, 1, 1, 6)))); head.position.set(0, y + .95, .44); put(head, M, [ball(.12, 0, .06, -.02), ...Array.from({ length: 14 }, (_, i) => { const d = fib(i, 26); return ball(.055, d[0] * .11, .1 + d[1] * .1, -.03 + d[2] * .1, 1, 1, 1, 6); }), ...[-1, 1].map(q => ball(.035, q * .1, .22, -.03, .7, 2.3, .6, 8).rotateZ(-q * .22))]); put(head, M2, ball(.075, 0, .01, .1, .95, .85, 1.15, 12)); put(head, Dk, ball(.018, 0, .035, .182, 1.6, .7, .6, 6)); eyes(.026, .072, .075, .078); tail.position.set(0, y + .22, -.4); put(tail, M, ball(.075)); P.size = .75; P.tall = 1.6; }
    else { put(body, M, [ball(r, 0, y + .12, 0, .95, .95, 1.6, 16), lock([[0, y + .16, .28], [0, y + .4, .42], [0, y + .62, .5]], t => lerp(.15, .095, t), 1.15, 12, 8)]); head.position.set(0, y + .68, .54); put(head, M, [ball(.115, 0, .02, 0, .9, 1, 1.1, 12), ball(.08, 0, -.05, .15, .92, .85, 1.35, 12), ...[-1, 1].map(q => new THREE.ConeGeometry(.034, .11, 8).rotateZ(-q * .2).translate(q * .06, .15, -.03))]); put(head, cloth('#7a5648'), ball(.066, 0, -.065, .22, .95, .8, .7, 10)); eyes(.028, .084, .035, .07);
      put(body, M2, Array.from({ length: 9 }, (_, i) => { const t = i / 8; return ball(.06, (i % 2 - .5) * .05, y + .28 + t * .46, .2 + t * .24, .75, 1.35, 1, 7); })); put(head, M2, [ball(.055, .02, .13, .05, 1, 1.1, 1, 8), ball(.05, -.01, .08, .1, .8, 1.4, .6, 8)]); tail.position.set(0, y + .2, -.36); put(tail, M2, lock([[0, 0, 0], [0, .03, -.12], [0, -.16, -.18], [0, -.4, -.15]], t => .065 * Math.sin(lerp(.5, 2.8, t)), 1, 10, 12)); P.size = .75; P.tall = 1.45; }
  }
  P.update = (dt, v) => {
    P.t += dt; const w = clamp(v / .8), big = P.size > .6; P.ph += dt * (v < .05 ? 0 : (big ? 4 : 7) + v * (big ? 2.4 : 4)); const a = .6 * w, s1 = Math.sin(P.ph);
    legs.forEach((l, i) => l.rotation.x = legs.length < 3 ? (i ? 1 : -1) * a * 1.3 * s1 : (i === 0 || i === 3 ? 1 : -1) * a * s1);
    let y = P.hop ? Math.abs(Math.sin(P.ph * .6)) * .16 * w : Math.abs(s1) * .015 * w; if (P.joy > 0) { P.joy -= dt; y += Math.abs(Math.sin(P.t * 9)) * .2; } body.position.y = y; body.rotation.z = legs.length < 3 ? .12 * s1 * w : 0; body.rotation.x = P.hop ? -.18 * w * Math.cos(P.ph * 1.2) : 0;
    if (P.bubble && P.bubble.visible) { body.position.y = y * .4 + .24 + .035 * Math.sin(P.t * 2.2); body.rotation.x = .08 * Math.sin(P.t * 1.4); }
    tail.rotation.y = Math.sin(P.t * (P.joy > 0 || w > .3 ? 17 : kind === 'cat' ? 1.6 : 6)) * (kind === 'cat' ? .35 : .5); head.rotation.y = (1 - w) * .4 * Math.sin(P.t * .7); head.rotation.x = .05 * Math.sin(P.t * 1.6) + (big ? .06 * s1 * w : 0);
  };
  P.dispose = () => { root.traverse(m => m.geometry && m.geometry.dispose()); if (root.parent) root.parent.remove(root); };
  P.root.scale.setScalar(kind === 'pony' || kind === 'alpaca' ? 1.05 : 1.35); return P;
}

/* ---------- the property ---------- */
const HBLOCKS = [], HB = (x0, x1, z0, z1, low) => HBLOCKS.push({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, c: 1, s: 0, hw: Math.abs(x1 - x0) / 2, hd: Math.abs(z1 - z0) / 2, low });
const BAYS = [5.2, 9.5, 13.8], PEN = { x0: 4, x1: 20, z0: -25, z1: -8 }, POND = { x: 15.5, z: -13, r: 2.3 };
function buildHome() {
  const s = new THREE.Scene(), b = new Batch(); s.fog = new THREE.Fog(C('#ffd9c9'), 60, 150);
  s.add(makeSky(180));
  s.add(new THREE.HemisphereLight(C('#cfe4ff'), C('#c9b27a'), .42)); const sun = new THREE.DirectionalLight(C('#ffe3b4'), 1.02); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -20, right: 20, top: 20, bottom: -20, near: 1, far: 80 }); sun.shadow.normalBias = .03; sun.shadow.bias = -.0004; s.add(sun, sun.target); s.userData.sun = sun;
  const white = flat('#fffaf4'), wall = kind('#ffd98f', 'SIDING', .75), red = flat('#d9483c'), roofM = kind('#b8433a', 'SIDING', .85), wood = kind('#a8643c', 'PLANK'), gold = flat('#e0b84f', .3, .8), leaf = [kind('#4fa64c', 'LEAF', .9), kind('#79c353', 'LEAF', .9), kind('#ff86ad', 'LEAF', .9)], stone = kind('#f3e2d5', 'STONE', .7), warm = shine('#ffe2a0', 2.4), glass = flat('#9fd4e6', .1, .3), road = flat('#6a6472', .95), kerb = flat('#f3e6df', .9), deck = flat('#d9a06a', .8), water = flat('#3fc0e4', .06, .1);
  const ground = canvasTex(512, 512, (x, w) => { x.fillStyle = '#9fd06f'; x.fillRect(0, 0, w, w); for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? '#a9d97a' : '#98c967'; x.fillRect(0, i * w / 8, w, w / 8); } const r = rnd(3); for (let i = 0; i < 900; i++) { x.fillStyle = r() > .5 ? '#8dbf5d' : '#b6e388'; x.fillRect(r() * w, r() * w, 2, 5); } }); ground.repeat.set(18, 18);
  const gm = new THREE.Mesh(new THREE.PlaneGeometry(300, 300).rotateX(-PI / 2), FX.as(texMat(ground, { roughness: 1 }), 'LAWN')); gm.receiveShadow = true; s.add(gm);
  const rr = (w, h, r) => { const p = new THREE.Shape(); p.moveTo(-w + r, -h); p.lineTo(w - r, -h); p.absarc(w - r, -h + r, r, -PI / 2, 0); p.lineTo(w, h - r); p.absarc(w - r, h - r, r, 0, PI / 2); p.lineTo(-w + r, h); p.absarc(-w + r, h - r, r, PI / 2, PI); p.lineTo(-w, -h + r); p.absarc(-w + r, -h + r, r, PI, PI * 1.5); return p; };
  const ringRoad = (w, h, t, m, y) => { const o = rr(w + t, h + t, 14 + t); o.holes.push(rr(w - t, h - t, 14 - t)); b.add(new THREE.ShapeGeometry(o, 16).rotateX(-PI / 2), m, 0, y, 0); }; ringRoad(41, 35, 4.3, kerb, .012); ringRoad(41, 35, 3.8, road, .024);
  const loop = u => { const q = rr(41, 35, 14).getPointAt(u); return [q.x, q.y]; }; for (let i = 0; i < 70; i++) { const [x, z] = loop(i / 70), [x2, z2] = loop((i + .1) / 70); b.add(new THREE.PlaneGeometry(.16, 1.5).rotateX(-PI / 2).rotateY(Math.atan2(x2 - x, -(z2 - z))), white, x, .035, -z); }
  const flatBox = (x0, x1, z0, z1, m, y = .03) => b.add(new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-PI / 2), m, (x0 + x1) / 2, y, (z0 + z1) / 2);
  flatBox(2.8, 16.2, 6, 31.5, flat('#ead9d2', .95), .04); for (const x of [7.35, 11.65]) flatBox(x - .04, x + .04, 6, 31, kerb, .05); flatBox(-7.1, -4.9, 6.5, 27.5, stone, .04); flatBox(-5, 3, 18, 19.6, stone, .045);
  // the house
  const win = (x, y, z, w = 1.5, h = 1.7, ry = 0) => { const g = [[box(w + .24, h + .24, .1), white], [box(w, h, .14), glass], [box(.07, h, .18), white], [box(w, .07, .18), white], [box(w + .5, .12, .3, 0, -h / 2 - .14, .06), white]]; for (const q of [-1, 1]) g.push([box(.36, h + .1, .1, q * (w / 2 + .34), 0, .02), red]); for (const [e, m] of g) { e.rotateY(ry); b.add(e, m, x, y, z); } };
  const gable = (w, d, h, x, y, z, m) => { const p = new THREE.Shape(); p.moveTo(-d / 2, 0); p.lineTo(d / 2, 0); p.lineTo(0, h); p.lineTo(-d / 2, 0); b.add(slab(p, w, 0), m, x, y, z); };
  b.add(box(16, 6.4, 10, -6, 3.2, 1), wall); b.add(box(16.2, .5, 10.2, -6, .25, 1), stone); b.add(box(16.3, .16, 10.3, -6, 3.35, 1), white); gable(15.9, 9.9, 3.1, -6, 6.4, 1, wall); for (const q of [-1, 1]) { const sl = Math.hypot(5.7, 3.45); b.add(new THREE.BoxGeometry(17.2, .22, sl).rotateX(q * Math.atan2(3.45, 5.7)).translate(-6, 6.4 + 3.45 / 2 - .06, 1 + q * 5.7 / 2), roofM); } b.add(box(17.3, .2, .4, -6, 9.8, 1), white); b.add(box(1.1, 3, 1.1, -11, 9, -.6), flat('#b8604c')); b.add(box(1.3, .2, 1.3, -11, 10.5, -.6), white);
  for (const x of [-11.8, -9, -3, -.2]) { win(x, 4.85, 6.03); win(x, 1.9, 6.03); } win(-6, 4.95, 6.03, 1.9, 1.7); for (const x of [-11.5, -8.5, -5.5]) win(x, 4.85, -4.03, 1.5, 1.7, PI); win(-1.5, 4.85, -4.03, 1.5, 1.7, PI); for (const z of [-1.5, 3]) win(-14.03, 4.85, z, 1.4, 1.6, -PI / 2), win(-14.03, 1.9, z, 1.4, 1.6, -PI / 2);
  b.add(box(1.7, 2.7, .12, -6, 1.6, 6.02), white); b.add(box(1.3, 2.4, .16, -6, 1.45, 6.05), red); b.add(ball(.07, -5.55, 1.4, 6.17), gold); b.add(new THREE.CylinderGeometry(.65, .65, .14, 24, 1, false, 0, PI).rotateX(PI / 2).rotateZ(PI / 2).translate(-6, 2.85, 6.06), glass); b.add(new THREE.TorusGeometry(.28, .07, 8, 20).translate(-6, 1.95, 6.17), leaf[0]);
  b.add(box(6, .3, 2.2, -6, .15, 7.1), stone); b.add(box(2.4, .15, .6, -6, .08, 8.45), stone); b.add(box(6.4, .22, 2.6, -6, 3.2, 7.2), white); for (const x of [-8.7, -7.1, -4.9, -3.3]) b.add(rod(.13, .16, 2.9, x, 1.7, 8.05), white); for (const x of [-8.2, -3.8]) { b.add(rod(.28, .22, .5, x, .5, 6.8), red); b.add(ball(.42, x, 1, 6.8, 1, 1.1, 1, 9), leaf[2]); }
  for (const [x0, x1] of [[-13.6, -9.4], [-2.6, 1.8]]) { for (let x = x0; x < x1; x += .75) b.add(ball(.48, x, .4, 6.9, 1, .9, .9, 8), leaf[1]); for (let x = x0; x < x1; x += .4) b.add(ball(.1, x, .75, 7.2, 1, 1, 1, 6), flat(['#e3372e', '#ffc93d', '#ff5c9a'][Math.round(x * 2.5 + 40) % 3])); } // flower beds
  for (const x of [-8.6, -3.4]) { b.add(rod(.05, .05, .3, x, 2.85, 8.05), gold); }
  // back door, patio, pool
  b.add(box(4, 2.5, .1, -6, 1.5, -4.03), white); b.add(box(1.8, 2.3, .14, -6.95, 1.45, -4.05), glass); b.add(box(1.8, 2.3, .14, -5.05, 1.45, -4.05), glass);
  b.add(box(15, .16, 5.6, -6.4, .08, -6.8), deck); for (let i = 0; i < 12; i++) flatBox(-13.9, 1.1, -4.2 - i * .46 - .02, -4.2 - i * .46, wood, .166);
  b.add(box(10.6, .2, 7.6, -12, .1, -16), stone); flatBox(-16.7, -7.3, -19.2, -12.8, water, .22); for (const x of [-10, -8.6]) { b.add(lock([[x, .1, -12.6], [x, .9, -12.6], [x, .9, -13.2], [x, .1, -13.3]], .04, 1, 6, 16), flat('#e6e8ee', .2, .85)); } HB(-17.3, -6.7, -19.8, -12.2, 1);
  for (const [x, c] of [[-15, '#ff5c9a'], [-12.4, '#ffc93d'], [-9.8, '#2fb7b0']]) { b.add(box(.8, .1, 2, x, .4, -10.6), white); b.add(new THREE.BoxGeometry(.76, .12, 1.3).translate(x, .5, -10.3), flat(c)); b.add(new THREE.BoxGeometry(.76, .12, .8).rotateX(.7).translate(x, .7, -11.3), flat(c)); for (const q of [-.3, .3]) b.add(box(.06, .4, 1.8, x + q, .2, -10.6), white); } HB(-15.6, -9.2, -11.8, -9.6, 1);
  b.add(rod(.05, .05, 2.8, -2.4, 1.5, -6.8), wood); b.add(new THREE.ConeGeometry(1.7, .7, 8).translate(-2.4, 2.9, -6.8), red); b.add(rod(.8, .8, .07, -2.4, .95, -6.8, 24), white); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + .7; b.add(rod(.28, .28, .06, -2.4 + Math.cos(a) * 1.35, .6, -6.8 + Math.sin(a) * 1.35, 16), red); b.add(rod(.04, .04, .5, -2.4 + Math.cos(a) * 1.35, .35, -6.8 + Math.sin(a) * 1.35, 8), white); } HBLOCKS.push({ x: -2.4, z: -6.8, r: 1.6 });
  HB(-14, 2, -4, 6); for (const x of [-8.7, -7.1, -4.9, -3.3]) HBLOCKS.push({ x, z: 8.05, r: .18 });
  // three-car garage, open at the front
  const tile = canvasTex(256, 256, (x, w) => { for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { x.fillStyle = (i + j) % 2 ? '#fff6ee' : '#f4c3cd'; x.fillRect(i * w / 8, j * w / 8, w / 8, w / 8); } }); tile.repeat.set(2, 1.2);
  b.add(new THREE.PlaneGeometry(13.6, 8).rotateX(-PI / 2), texMat(tile, { roughness: .35 }), 9.5, .045, 2); b.add(box(14.4, 3.7, .3, 9.5, 1.85, -2), wall); b.add(box(.3, 3.7, 8, 16.5, 1.85, 2), wall); b.add(box(.3, 3.7, 8, 2.35, 1.85, 2), wall); b.add(box(14.9, .3, 8.9, 9.5, 3.85, 2.1), white); b.add(box(14.3, .75, .3, 9.5, 3.35, 5.9), wall); for (const x of [2.65, 7.35, 11.65, 16.35]) b.add(box(.5, 3.1, .5, x, 1.55, 5.85), white);
  BAYS.forEach((x, i) => { b.add(rod(.2, .2, 3.8, 0, 0, 0, 16).rotateZ(PI / 2).translate(x, 2.85, 5.5), white); b.add(box(3.2, .06, .3, x, 3.6, 2), warm); const t = sign(String(i + 1), '#e3372e', '#ffffff', 128, 128); b.add(new THREE.PlaneGeometry(.55, .55), texMat(t), x, 3.37, 6.07); b.add(box(1.6, .9, .4, x, .5, -1.6), red); b.add(box(1.7, .07, .5, x, .98, -1.6), white); for (let k = 0; k < 3; k++) b.add(box(1.2, .03, .05, x, .3 + k * .25, -1.38), gold); });
  for (let x = 2.6; x <= 16.6; x += 1) b.add(rod(.035, .035, .8, x, 4.4, 6.3, 6), white); b.add(box(14.6, .07, .07, 9.5, 4.8, 6.3), white); for (const z of [-2.2, 6.3]) b.add(box(14.6, .07, .07, 9.5, 4.8, z), white); b.add(box(.07, .07, 8.6, 16.8, 4.8, 2.05), white);
  for (const x of [4, 6.6, 12.5, 15.2]) { b.add(box(1.6, .5, .6, x, 4.25, 5.4), wood); for (let k = 0; k < 4; k++) b.add(ball(.26, x - .6 + k * .4, 4.65, 5.4, 1, 1, 1, 7), leaf[k % 3 ? 1 : 2]); }
  HB(2.2, 16.8, -2.2, -1.2); HB(2.1, 2.7, -2, 6.1); HB(16.3, 16.9, -2, 6.1); HB(7.2, 7.5, 5.6, 6.1); HB(11.5, 11.8, 5.6, 6.1);
  // fences
  const picket = (x0, z0, x1, z1, h = 1) => { const L = Math.hypot(x1 - x0, z1 - z0), n = Math.round(L / .42), a = Math.atan2(x1 - x0, z1 - z0); for (let i = 0; i <= n; i++) { const t = i / n; b.add(box(.05, h, .17, 0, h / 2, 0), white, lerp(x0, x1, t), 0, lerp(z0, z1, t), a); } for (const y of [h * .32, h * .72]) b.add(box(.05, .09, L, 0, y, 0), white, (x0 + x1) / 2, 0, (z0 + z1) / 2, a); HB(Math.min(x0, x1) - .08, Math.max(x0, x1) + .08, Math.min(z0, z1) - .08, Math.max(z0, z1) + .08, 1); };
  picket(-23, 5, -23, -28, 1.5); picket(23, 5, 23, -28, 1.5); picket(-23, -28, 23, -28, 1.5);
  picket(PEN.x0, PEN.z1, PEN.x1, PEN.z1); picket(PEN.x1, PEN.z1, PEN.x1, PEN.z0); picket(PEN.x0, PEN.z0, PEN.x1, PEN.z0); picket(PEN.x0, PEN.z1, PEN.x0, -13.6); picket(PEN.x0, -17.4, PEN.x0, PEN.z0);
  for (const z of [-13.6, -17.4]) { b.add(box(.22, 2.6, .22, PEN.x0, 1.3, z), white); b.add(ball(.17, PEN.x0, 2.7, z), gold); } b.add(box(.14, .7, 4, PEN.x0, 2.35, -15.5), red); const ps = texMat(sign('Pet yard', '#e3372e', '#ffffff', 512, 110)); for (const q of [-1, 1]) b.add(new THREE.PlaneGeometry(3.1, .66).rotateY(q * PI / 2), ps, PEN.x0 + q * .09, 2.35, -15.5);
  // in the pet yard: a little house, a pond, bowls, a jump and a ball
  b.add(box(2.4, 1.5, 2, 17.8, .75, -22.8), wall); gable(2.7, 2.7, 1.1, 17.8, 1.5, -22.8, roofM); b.add(new THREE.CylinderGeometry(.5, .5, .08, 24).rotateX(PI / 2).translate(17.8, .75, -21.79), flat('#4a0d2a')); b.add(box(1, .75, .08, 17.8, .37, -21.79), flat('#4a0d2a')); HB(16.6, 19, -23.8, -21.8);
  b.add(rod(POND.r, POND.r + .2, .16, POND.x, .06, POND.z, 36), stone); b.add(rod(POND.r - .3, POND.r - .3, .04, POND.x, .14, POND.z, 36), water); for (const [u, v] of [[.7, .5], [-.8, -.4], [.1, -1]]) b.add(rod(.26, .26, .02, POND.x + u, .17, POND.z + v, 14), leaf[0]); b.add(ball(.1, POND.x + .7, .22, POND.z + .5, 1, .7, 1, 8), leaf[2]);
  for (const [x, c] of [[8, '#e3372e'], [8.8, '#2fb7b0'], [9.6, '#ffc93d']]) { b.add(new THREE.CylinderGeometry(.2, .28, .16, 20).translate(x, .08, -23.8), flat(c)); b.add(rod(.17, .17, .03, x, .16, -23.8, 16), flat('#8a5230')); } for (const x of [9.2, 11]) b.add(rod(.05, .05, 1, x, .5, -12), white); b.add(new THREE.CylinderGeometry(.05, .05, 1.8, 10).rotateZ(PI / 2).translate(10.1, .55, -12), red); b.add(new THREE.TorusGeometry(.55, .06, 8, 28).translate(12.6, .85, -18.5), flat('#ffc93d')); b.add(rod(.05, .05, .35, 12.6, .17, -18.5), white); b.add(ball(.2, 7.4, .2, -19), flat('#ff5c9a', .5));
  // front gate, letterbox, greenery and neighbours
  for (const q of [-1, 1]) { b.add(box(.5, 2.7, .5, -6 + q * 1.7, 1.35, 27.4), white); b.add(ball(.3, -6 + q * 1.7, 2.95, 27.4), gold); HBLOCKS.push({ x: -6 + q * 1.7, z: 27.4, r: .4 }); } b.add(new THREE.TorusGeometry(1.7, .12, 8, 30, PI).translate(-6, 2.7, 27.4), white); for (let i = 0; i <= 14; i++) { const a = i / 14 * PI; b.add(ball(.2, -6 + Math.cos(a) * 1.7, 2.75 + Math.sin(a) * 1.7, 27.4, 1, 1, 1, 7), leaf[i % 3]); }
  const hedge = (x0, x1, z) => { for (let x = x0; x <= x1; x += 1.05) b.add(ball(.78, x, .55, z, 1, 1, .9, 8), leaf[Math.round(x) % 2 ? 1 : 0]); HB(x0 - .6, x1 + .6, z - .6, z + .6, 1); }; hedge(-26, -8.8, 27.4); hedge(-3.2, 1.4, 27.4); hedge(17.6, 26, 27.4);
  b.add(rod(.06, .06, 1.1, 1.9, .55, 25.4), wood); b.add(box(.36, .36, .6, 1.9, 1.25, 25.4), red); b.add(box(.04, .22, .1, 2.1, 1.45, 25.3), gold);
  const R = rnd(12), tree = (x, z, k, m, solid) => { b.add(rod(.12 * k, .2 * k, 2.2 * k, x, 1.1 * k, z, 10), wood); for (const [u, v, w, q] of [[0, 3, 0, 1.15], [.75, 2.6, .2, .8], [-.7, 2.65, -.1, .85], [.1, 2.7, .75, .8], [0, 2.7, -.7, .8], [0, 3.7, 0, .75]]) b.add(ball(q * k, x + u * k, v * k, z + w * k, 1, .9, 1, 9), m); if (solid) HBLOCKS.push({ x, z, r: .45 * k }); };
  for (const [x, z, m] of [[-18, 15, 2], [-13, 21, 0], [21, 16, 2], [-20, -23, 1], [-3, -23, 2], [20.5, 23, 1], [-19.5, 1, 0], [6.4, -22.5, 0]]) tree(x, z, 1.15, leaf[m], 1);
  for (let i = 0; i < 40; i++) { const a = i / 40 * TAU + R() * .1, r = 58 + R() * 7; tree(Math.cos(a) * r * 1.08, Math.sin(a) * r, 1.3 + R(), leaf[i % 3 ? i % 2 : 2]); }
  for (let i = 0; i < 18; i++) { const a = i / 18 * TAU + .1, r = 74, c = ['#ffb9a4', '#ffd98f', '#ffc2d4', '#a8ddd6', '#fff1e6'][i % 5]; b.at(Math.cos(a) * r * 1.05, Math.sin(a) * r, -a - PI / 2, () => { b.add(box(11, 6, 9, 0, 3, 0), flat(c)); b.add(new THREE.ConeGeometry(8.4, 3.6, 4).rotateY(PI / 4).translate(0, 7.8, 0), flat('#d9624a')); for (const u of [-3.4, 0, 3.4]) for (const v of [1.8, 4.4]) b.add(box(1.4, 1.5, .1, u, v, 4.52), flat('#7a4a5e', .3)); }); }
  b.flush(s);
  // the sale board on the front lawn
  const sale = new THREE.Group(), sb = new Batch(); for (const q of [-1, 1]) sb.add(rod(.07, .07, 2.7, q * 1.5, 1.35, 0), white); sb.add(box(3.2, 1.7, .1, 0, 1.9, 0), white); const st = canvasTex(768, 400, (x, w, h) => { x.fillStyle = '#e3372e'; x.fillRect(0, 0, w, h); x.fillStyle = '#fff'; x.textAlign = 'center'; x.font = '110px ' + FONT; x.fillText('For sale', w / 2, 150); x.font = '130px ' + FONT; x.fillStyle = '#ffd166'; x.fillText('$20,000', w / 2, 310); }, false); sb.add(new THREE.PlaneGeometry(3, 1.56), texMat(st), 0, 1.9, .06); sb.add(new THREE.PlaneGeometry(3, 1.56).rotateY(PI), texMat(st), 0, 1.9, -.06); sb.flush(sale); sale.position.set(-11.5, 0, 17.5); sale.rotation.y = .35; s.add(sale); s.userData.sale = sale;
  return s;
}
