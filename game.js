// game.js: the player, the studio, the runway shows, the mini-games and saving.
(() => {
const $ = id => document.getElementById(id), esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const copy = o => JSON.parse(JSON.stringify(o)), touch = matchMedia('(pointer:coarse)').matches;
const cash = n => '$' + Math.round(n).toLocaleString('en-US');

/* ---------- save game: this browser first, then the player's private cloud save ---------- */
const KEY = 'strut-street-v1';
const fresh = () => ({ at: 0, name: 'You', money: 400, fame: 0, owned: [], look: freshLook(), saves: [null, null, null], shows: 0, wins: 0, best: {}, sound: true, relaxed: false, song: -1, place: 'speakers', met: false, rooms: 0, cooked: 0, well: { food: 85, energy: 85, fun: 85 }, food: { ing: {}, meals: [] }, gfx: 'auto', snaps: [], home: { own: false, cars: [null, null, null], pets: [], pal: -1, items: [], fin: {}, fown: [], pacc: [], rec: -1, gift: false } });
let S = fresh(), cloud = null, cloudReady = false, saveT = 0, writing = false, dirty = false;
const cleanPA = a => { if (!a || typeof a !== 'object') return null; const o = {}; for (const s in PASLOT) { const q = a[s]; if (q && typeof q.k === 'string' && Object.prototype.hasOwnProperty.call(PETACC, q.k) && PETACC[q.k].s === s) o[s] = { k: q.k, c: /^#[0-9a-f]{6}$/i.test(q.c) ? q.c : PETACC[q.k].c }; } return Object.keys(o).length ? o : null; };
const cleanHome = h => { // only cars and pets that exist
  const has = (a, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(a, k), hex = (v, d) => /^#[0-9a-f]{6}$/i.test(v) ? v : d, o = { own: false, cars: [null, null, null], pets: [], pal: -1, items: [], fin: {}, fown: [], pacc: [], rec: -1, gift: false }; if (!h || typeof h !== 'object') return o;
  o.own = !!h.own; if (Array.isArray(h.cars)) o.cars = o.cars.map((_, i) => h.cars[i] && has(CARS, h.cars[i].k) ? { k: h.cars[i].k, c: hex(h.cars[i].c, CARS[h.cars[i].k].c) } : null);
  if (Array.isArray(h.pets)) o.pets = h.pets.filter(p => p && has(PETS, p.k)).slice(0, PEN_MAX).map(p => ({ k: p.k, c: hex(p.c, PETS[p.k].c), n: String(p.n || PETS[p.k].n).slice(0, 14), ...(cleanPA(p.a) ? { a: cleanPA(p.a) } : {}) })); o.pacc = (Array.isArray(h.pacc) ? h.pacc : []).filter(k => has(PETACC, k)); o.pal = o.pets[h.pal] ? h.pal | 0 : -1;
  const num = (v, a, b) => Number.isFinite(+v) ? clamp(+v, a, b) : 0;
  if (Array.isArray(h.items)) o.items = h.items.filter(q => q && has(DECOR, q.k)).slice(0, DECOR_MAX).map((q, i) => { const t = { i, k: q.k, p: q.p ? 1 : 0, x: num(q.x, -9, 9), z: num(q.z, -6.5, 6.5), y: num(q.y, 0, 3.2), r: num(q.r, -50, 50), s: num(q.s, 0, 3) | 0, f: q.f ? 1 : 0, c: hex(q.c, DECOR[q.k].c) }; if (q.l) t.l = cleanLook(q.l); return t; });
  if (h.fin && typeof h.fin === 'object') for (const k in ALLROOMS) { const f = h.fin[k]; if (f) o.fin[k] = { w: has(WALLS, f.w) ? f.w : 'cream', f: has(FLOORS, f.f) ? f.f : 'oak' }; }
  if (Array.isArray(h.fown)) o.fown = h.fown.filter(f => typeof f === 'string' && (has(WALLS, f.slice(2)) || has(FLOORS, f.slice(2)))); o.rec = TRACKS[h.rec] ? h.rec | 0 : -1; o.gift = !!h.gift; return o;
};
const valid = o => { if (!o || typeof o !== 'object' || !o.look) return null; const n = Object.assign(fresh(), o), fix = L => { const f = freshLook(), q = Object.assign(f, L, { mk: Object.assign(f.mk, L.mk) }); for (const s of CLOTHES.concat(ACCS)) if (q[s] && !ITEM[q[s].id]) q[s] = null; if (!HAIR[q.hair]) q.hair = 'straight'; if (!q.dress && !q.top) q.top = wear('tee'); if (!q.dress && !q.bottom) q.bottom = wear('jeans'); return q; }; n.look = fix(n.look); n.saves = [0, 1, 2].map(i => n.saves && n.saves[i] ? fix(n.saves[i]) : null); n.money = Math.max(0, +n.money || 0); n.fame = Math.max(0, +n.fame || 0); n.song = TRACKS[n.song] && !TRACKS[n.song][2] ? n.song : -1; if (!['speakers', 'all', 'off'].includes(n.place)) n.place = 'speakers'; n.name = String(n.name).slice(0, 16); n.home = cleanHome(n.home); n.rooms = Math.max(0, n.rooms | 0); { const w = n.well || {}, f = n.food || {}, g = {}; n.well = {}; for (const k of ['food', 'energy', 'fun']) n.well[k] = clamp(Number.isFinite(+w[k]) && w[k] !== undefined ? +w[k] : 85, 5, 100); for (const k in FOODS) if (FOODS[k].ing && f.ing && +f.ing[k] > 0) g[k] = Math.min(99, f.ing[k] | 0); n.food = { ing: g, meals: (Array.isArray(f.meals) ? f.meals : []).filter(q => q && typeof q.k === 'string' && Object.prototype.hasOwnProperty.call(FOODS, q.k) && !FOODS[q.k].ing).slice(0, 12).map(q => ({ k: q.k, q: clamp(q.q | 0, 1, 3) })) }; n.cooked = Math.max(0, n.cooked | 0); } n.swam = n.swam ? 1 : 0; if (!['auto', 'high', 'fast'].includes(n.gfx)) n.gfx = 'auto'; n.snaps = (Array.isArray(n.snaps) ? n.snaps : []).slice(0, 6).filter(q => q && q.l).map(q => ({ l: cleanLook(q.l), th: String(q.th).slice(0, 24) })); return n; };
try { S = valid(JSON.parse(localStorage.getItem(KEY))) || S; } catch (e) { }
{ const m = /[#&]save=([^&]+)/.exec(location.hash); if (m) { if (!S.at) try { const o = valid(JSON.parse(decodeURIComponent(escape(atob(m[1]))))); if (o) S = o; } catch (e) { } try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { } } }
function save() { S.at = Date.now(); try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { } dirty = true; clearTimeout(saveT); saveT = setTimeout(push, 1500); }
async function push() { if (!cloudReady || writing || !dirty) return; writing = true; dirty = false; try { await cloud.set(copy(S)); } catch (e) { dirty = true; } writing = false; if (dirty) saveT = setTimeout(push, 8000); }
(async () => {
  try {
    if (!window.claude || !claude.use) return; const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]); if (!db || !user) return;
    const id = await user.id(); if (!id) return; cloud = db.doc('data/users/' + id + '/save'); let snap = await cloud.get();
    if (snap.metadata && snap.metadata.fromCache) return;
    if (snap.exists) { const o = valid(copy(snap.data())); if (o && o.at > S.at && mode === 'title') { S = o; me.apply(S.look); hud(); } }
    cloudReady = true; if (S.at) { dirty = true; push(); }
  } catch (e) { }
})();

/* ---------- renderer and sets ---------- */
const R = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true, powerPreference: 'high-performance' });
R.outputEncoding = THREE.sRGBEncoding; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap; R.setPixelRatio(Math.min(devicePixelRatio || 1, touch ? 1.5 : 1.75));
const cam = new THREE.PerspectiveCamera(42, 1, .25, 380); let W = 1, H = 1, town, studio, stage, thumbs, scene, mode = 'title', time = 0;
const me = new Doll(S.look, { hi: true }); let npcs = [], extras = [];
const go = s => { scene = s; s.add(me.root); };
function hud() { $('money').textContent = Math.round(S.money).toLocaleString('en-US'); $('fame').textContent = S.fame; $('bSnd').textContent = W < 480 ? (S.sound ? 'Mute' : 'Unmute') : S.sound ? 'Sound on' : 'Sound off'; }
function pay(n, quiet) { if (!S.home.own && S.money < HOUSE_PRICE && S.money + n >= HOUSE_PRICE) setTimeout(() => toast('You can buy the house!'), 1600); S.money += n; hud(); if (!quiet) Snd.fx('buy'); save(); }
let toastT; function toast(t) { const e = $('toast'); e.classList.remove('on'); void e.offsetWidth; e.textContent = t; e.classList.add('on'); }
function show(...ids) { for (const i of ['near', 'emotes', 'studio', 'dbar', 'bDec', 'poses', 'ring', 'rate', 'lanes', 'bar', 'bub', 'modal']) $(i).hidden = !ids.includes(i); }
function bar(big, small) { $('bar').hidden = false; $('bar').innerHTML = `<b>${esc(big)}</b>${esc(small || '')}`; }
const fade = f => new Promise(r => { $('fade').classList.add('on'); setTimeout(() => { f(); r(); setTimeout(() => $('fade').classList.remove('on'), 90); }, 340); });
function modal(html, wide) { $('modal').hidden = false; $('card').className = wide ? 'wide' : ''; $('card').innerHTML = html; $('card').scrollTop = 0; const b = $('card').querySelector('button.go') || $('card').querySelector('button'); if (b && !touch) b.focus({ preventScroll: true }); }
const on = (id, f) => $(id).addEventListener('click', () => { Snd.fx('tap'); f(); });

/* ---------- full screen (iPhone browsers may not offer it, so the button hides itself) ---------- */
const root = document.documentElement, fsOK = !!((document.fullscreenEnabled && root.requestFullscreen) || (document.webkitFullscreenEnabled && root.webkitRequestFullscreen)), fsOn = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
const fsHelp = () => modal(`<h2>Full screen is blocked here</h2><p>This browser won’t let the game take over the screen. iPhones only allow that for video. Android phones and iPads usually can.</p><p>For the biggest view, open the game on its own page, not beside a chat, and turn your phone sideways.</p><div class="row"><button class="go" data-x>Got it</button></div>`);
function full(v, tell) { const no = () => { if (tell) fsHelp(); }; if (!fsOK) return no(); try { const p = v ? (root.requestFullscreen ? root.requestFullscreen({ navigationUI: 'hide' }) : root.webkitRequestFullscreen()) : (document.exitFullscreen ? document.exitFullscreen() : document.webkitExitFullscreen()); if (p && p.catch) p.catch(no); } catch (e) { no(); } }
const fsDraw = () => { $('bFs').setAttribute('aria-label', fsOn() ? 'Leave full screen' : 'Full screen'); $('bFs').classList.toggle('in', fsOn()); size(); }; for (const e of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(e, fsDraw);

/* ---------- waiting on the game clock ---------- */
let jobs = [], run = 0;
const until = f => { const r = run; return new Promise((ok, no) => jobs.push({ f, ok, no, r })); };
const wait = s => { const e = time + s; return until(() => time >= e); };
const cancel = () => { run++; for (const j of jobs) j.no('stop'); jobs = []; };
const play = p => p.catch(e => { if (e !== 'stop') { console.error(e); toTown(); } });

/* ---------- walking around town ---------- */
const keys = {}, P = { x: 0, z: 9, a: PI, vy: 0, y: 0 }, orbit = { a: 0, p: .24, d: 5.4 }; const pad = { on: false, x: 0, y: 0, run: false, look: 0 };
let solid = BLOCKS, yard = null; // what is solid here, and the edges of a square world
const roam = () => mode === 'town' || mode === 'dash' || mode === 'home' || mode === 'inside' || mode === 'shop';
function collide(o, r = .3) {
  if (o === P && P.climb) return;
  for (const b of solid) {
    const dx = o.x - b.x, dz = o.z - b.z;
    if (b.r) { const d = Math.hypot(dx, dz), m = b.r + r; if (d < m && d > 0) { o.x = b.x + dx / d * m; o.z = b.z + dz / d * m; } continue; }
    let lx = dx * b.c - dz * b.s, lz = dx * b.s + dz * b.c; const hx = b.hw + r, hz = b.hd + r; if (Math.abs(lx) > hx || Math.abs(lz) > hz) continue;
    if (hx - Math.abs(lx) < hz - Math.abs(lz)) lx = Math.sign(lx) * hx; else lz = Math.sign(lz) * hz;
    o.x = b.x + lx * b.c + lz * b.s; o.z = b.z - lx * b.s + lz * b.c;
  }
  if (yard) { o.x = clamp(o.x, -yard[0], yard[0]); o.z = clamp(o.z, -yard[1], yard[1]); return; }
  const d = Math.hypot(o.x, o.z); if (d > 30.6) { o.x *= 30.6 / d; o.z *= 30.6 / d; }
}
const inBlock = (x, z) => solid.some(b => { if (b.low) return false; const dx = x - b.x, dz = z - b.z; return b.r ? b.r > 3 && Math.hypot(dx, dz) < b.r : Math.abs(dx * b.c - dz * b.s) < b.hw + .2 && Math.abs(dx * b.s + dz * b.c) < b.hd + .2; });
const turn = (a, b, k) => { let d = (b - a) % TAU; if (d > PI) d -= TAU; if (d < -PI) d += TAU; return a + d * k; };
const inPool = (x, z, m = 0) => mode === 'home' && x > POOL.x0 + m && x < POOL.x1 - m && z > POOL.z0 + m && z < POOL.z1 - m;
// the stone edge, the patio and the porch are a little higher than the lawn
const groundAt = (x, z) => mode !== 'home' ? 0 : x > POOL.x0 - .7 && x < POOL.x1 + .7 && z > POOL.z0 - .7 && z < POOL.z1 + .7 ? .2 : x > -13.9 && x < 1.1 && z > -9.6 && z < -4 || Math.abs(x + 6) < 3 && z > 6 && z < 8.2 ? .16 : 0;
function splash(x, z, k = 1) { const u = home && home.userData.pool; if (u) u.splash(x, z, k); Snd.splash(); if (!splash.m) splash.m = new THREE.SpriteMaterial({ transparent: true, depthWrite: false, opacity: .85, map: canvasTex(32, 32, q => { const g = q.createRadialGradient(16, 16, 0, 16, 16, 15); g.addColorStop(0, '#fff'); g.addColorStop(.6, '#dff6ff'); g.addColorStop(1, '#dff6ff00'); q.fillStyle = g; q.fillRect(0, 0, 32, 32); }, false) }); for (let i = 0; i < 16 * k; i++) { const s = new THREE.Sprite(splash.m), a = Math.random() * TAU, v = (.6 + Math.random() * 1.6) * k; s.position.set(x + Math.cos(a) * .2, .1, z + Math.sin(a) * .2); s.scale.setScalar(.05 + Math.random() * .09); scene.add(s); drops.push({ s, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: 1.8 + Math.random() * 2.6 * k }); } }
const drops = [];
function poolRide(dt, move) { // off the diving board, or drifting on the float
  const d = P.dive; if (d) { d.t += dt; const t = d.t; me.root.rotation.order = 'YXZ'; if (t < .7) { P.x = lerp(-18.2, -15.7, t / .7); P.z = -16; P.a = PI / 2; me.root.position.set(P.x, .87 + Math.abs(Math.sin(t * 9)) * .05, P.z); me.root.rotation.set(0, P.a, 0); me.update(dt, 2.4, true); } else { const k = (t - .7) / .95, y = 1.75 + 2.4 * k - 4.35 * k * k, f = lerp(.25, 2.55, smooth(0, 1, k)); if (me.pose !== 'leap') me.play('leap', 1e9); P.x = -15.7 + k * 2.5; me.root.rotation.set(f, P.a, 0); me.root.position.set(P.x - Math.sin(f), y - Math.cos(f), P.z); me.update(dt, 0); if (k >= 1) { P.dive = null; splash(P.x, P.z, 1.6); P.swim = { k: 1, t: 0, dive: 1.5 }; toast(pick(['Perfect ten!', 'Smooth!', 'What a splash!'])); } } return; }
  const r = P.ride, f = home.userData.float; r.t += dt; if (r.t > .6 && move) { P.ride = null; me.pose = null; me.root.rotation.set(0, P.a, 0); P.x = clamp(f.position.x + Math.sin(P.a) * 1.1, POOL.x0 + .4, POOL.x1 - .4); P.z = clamp(f.position.z + Math.cos(P.a) * 1.1, POOL.z0 + .4, POOL.z1 - .4); return; }
  P.x = f.position.x; P.z = f.position.z; me.root.rotation.order = 'YXZ'; me.root.rotation.set(-1.12, f.rotation.y, 0); me.root.position.set(P.x + Math.sin(f.rotation.y) * 1.12, f.position.y - .16, P.z + Math.cos(f.rotation.y) * 1.12); if (me.pose !== 'soak') me.play('soak', 1e9); me.update(dt, 0);
}
function swim(dt, v) { // in the water: tread when still, front crawl when moving, and duck under on a jump
  const w = P.swim, go = v > .3; w.k = lerp(w.k, go ? 1 : 0, 1 - Math.exp(-dt * 5)); if (w.dive > 0) w.dive -= dt; const dive = w.dive > 0 ? Math.sin(clamp(w.dive / 1.7) * PI) : 0, a = P.a, f = lerp(0, 1.42, w.k), yc = lerp(-.3, -.02, w.k) - dive * 1.05 + .02 * Math.sin(time * 2.1);
  const want = go ? 'crawl' : 'tread'; if (me.pose !== want) me.play(want, 1e9); me.root.rotation.order = 'YXZ'; me.root.rotation.set(f, a, 0); me.root.position.set(P.x - Math.sin(a) * Math.sin(f), yc - Math.cos(f), P.z - Math.cos(a) * Math.sin(f)); me.update(dt, 0);
  if ((w.t += dt) > (go ? .42 : 1.6)) { w.t = 0; const u = home.userData.pool; if (u) u.splash(P.x + Math.sin(a) * .5, P.z + Math.cos(a) * .5, go ? .45 : .22); }
}
function getOut2() { P.swim = null; me.pose = null; for (const n of ['armL', 'armR']) me.cur[n][0] = Math.atan2(Math.sin(me.cur[n][0]), Math.cos(me.cur[n][0])); me.root.rotation.set(0, P.a, 0); splash(P.x, P.z, .6); }
const jump = () => { if (DN) return; if (P.swim) { if (!(P.swim.dive > 0)) { P.swim.dive = 1.7; splash(P.x, P.z, .7); } return; } if (!me.air) { P.vy = 5; me.air = true; } };
let stepT = 0, nearP = null, nearN = null;
function walk(dt) {
  let ix = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0) + pad.x, iz = (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.ArrowUp ? 1 : 0) + pad.y;
  const m = Math.min(1, Math.hypot(ix, iz)); let v = 0;
  if (!$('modal').hidden || DN) ix = iz = 0;
  if (m > .12 && (ix || iz)) {
    const a = Math.atan2(ix, iz) + orbit.a; v = (P.swim ? (keys.ShiftLeft || keys.ShiftRight || pad.run ? 3.4 : 2.2) : keys.ShiftLeft || keys.ShiftRight || pad.run ? 6.4 : 3.5) * m; P.a = turn(P.a, a, 1 - Math.exp(-dt * 11));
    P.x += Math.sin(a) * v * dt; P.z += Math.cos(a) * v * dt; collide(P); if (!drag && pad.look <= 0) orbit.a = turn(orbit.a, P.a + PI, dt * .55 * Math.abs(Math.sin(P.a - orbit.a)));
    if ((stepT -= dt * v) < 0 && !me.air && !P.swim) { stepT = 1.5; Snd.fx('step'); }
  }
  if (keys.Space && $('modal').hidden && !DN) jump();
  if (me.air) { P.y += P.vy * dt; P.vy -= 14 * dt; if (P.y <= 0) { P.y = 0; me.air = false; } }
  const wet = inPool(P.x, P.z, .12); P.g = lerp(P.g || 0, groundAt(P.x, P.z), 1 - Math.exp(-dt * 16)); if (P.dive || P.ride) poolRide(dt, m > .3); else if (wet && !P.swim && P.y < .15 && !P.sit) { P.swim = { k: 0, t: 0, dive: 0 }; P.y = P.vy = 0; me.air = false; splash(P.x, P.z); if (!S.swam) { S.swam = 1; save(); toast('Splash! Jump to dive under'); } } else if (!wet && P.swim) getOut2();
  if (P.swim) swim(dt, v); else if (!P.dive && !P.ride) { me.root.position.set(P.x, P.y + P.g, P.z); me.root.rotation.y = P.a + (me.pose === 'twirl' ? me.poseT * 7 : 0); me.update(dt, v, !!BITE); }
  if (scene === town) crowd(dt); followCam(dt);
  const u = scene.userData.sun; if (!u) return; u.target.position.set(P.x, 0, P.z); u.position.set(P.x + 13, 24, P.z + 15);
}
function followCam(dt) {
  const hy = 1.45 + P.y * (P.climb ? .95 : .5), cx = Math.sin(orbit.a) * Math.cos(orbit.p), cz = Math.cos(orbit.a) * Math.cos(orbit.p); let d = orbit.d;
  for (let q = .8; q < orbit.d; q += .3) if (inBlock(P.x + cx * q, P.z + cz * q)) { d = Math.max(1.4, q - .3); break; }
  followCam.d = d < followCam.d ? d : lerp(followCam.d, d, 1 - Math.exp(-dt * 4));
  cam.position.set(P.x + cx * followCam.d, Math.min(mode === 'inside' || mode === 'shop' ? 2.95 + (P.climb ? Math.max(0, P.y) + .6 : 0) : 99, hy + Math.sin(orbit.p) * followCam.d), P.z + cz * followCam.d); cam.lookAt(P.x, hy, P.z);
}
followCam.d = 5.4;
const LINES = ['Love your shoes. Truly.', 'The Runway Hall is up the red carpet.', 'Sequins count double in my heart.', 'Judges adore it when colours match the theme.', 'I spent it all on hats. No regrets.', 'Coin Dash is great for quick cash.', 'Finish your makeup before a show. Trust me.', 'Mix up your poses on the runway!', 'That hair? Iconic.', 'Two or three colours. That is the secret.', 'Extras push your score up. Try earrings.', 'I practise my strut at the Beat Booth.'];
function crowd(dt) {
  nearN = null; let best = 2.6;
  for (const n of npcs) {
    const d = Math.hypot(P.x - n.x, P.z - n.z);
    if (d < 2.2 && mode === 'town') { n.a = turn(n.a, Math.atan2(P.x - n.x, P.z - n.z), dt * 5); if (!n.greet) { n.greet = 1; n.line = pick(LINES); n.doll.play(pick(['wave', 'peace', 'hip']), 2); } n.v = 0; }
    else {
      if (d > 5) n.greet = 0; const dx = n.tx - n.x, dz = n.tz - n.z, D = Math.hypot(dx, dz);
      if (n.rest > 0) { n.rest -= dt; n.v = 0; } else if (D < .6 || (n.left -= dt) < 0) { const a = Math.random() * TAU, r = 5 + Math.random() * 16; n.tx = Math.cos(a) * r; n.tz = Math.sin(a) * r; n.left = 14; n.rest = Math.random() < .5 ? 2 + Math.random() * 5 : 0; if (n.rest && Math.random() < .6) n.doll.play(pick(['hip', 'peace', 'dance', 'wave', 'vogue']), n.rest); }
      else { n.a = turn(n.a, Math.atan2(dx, dz), dt * 3); n.v = 1.35; const ox = n.x, oz = n.z; n.x += Math.sin(n.a) * n.v * dt; n.z += Math.cos(n.a) * n.v * dt; collide(n, .35); if (Math.hypot(n.x - ox, n.z - oz) < n.v * dt * .5) n.left -= dt * 8; }
    }
    n.doll.root.position.set(n.x, 0, n.z); n.doll.root.rotation.y = n.a; n.doll.update(dt, n.v || 0); if (n.greet && d < best) { best = d; nearN = n; }
  }
  if (nearN && mode === 'town' && $('modal').hidden) { const v = V(nearN.x, 2.15, nearN.z).project(cam); $('bub').hidden = v.z > 1; $('bub').textContent = nearN.line; $('bub').style.left = clamp((v.x + 1) / 2 * W, 8, W - 240) + 'px'; $('bub').style.top = clamp((1 - v.y) / 2 * H - 40, 70, H - 160) + 'px'; } else $('bub').hidden = true;
}
function nearby() {
  nearP = null; if (mode === 'home') nearP = homeSpot(); else if (mode === 'inside') nearP = insideSpot(); else if (mode === 'shop') nearP = shopSpot(); else for (const p of PLACES) if (Math.hypot(P.x - p.dx, P.z - p.dz) < (p.gate ? 1.9 : 2.3)) nearP = p;
  $('near').hidden = !nearP || !$('modal').hidden; if (nearP && $('near').dataset.p !== nearP.id + nearP.act) { $('near').dataset.p = nearP.id + nearP.act; $('near').innerHTML = (pad.on || touch ? '<kbd>✕</kbd>' : '<kbd>E</kbd>') + nearP.act; }
}
function enter(p) {
  if (!p) return; Snd.fx('tap'); $('modal').hidden = true; if (p.go) return p.go(); if (p.gate) return fade(goHome);
  if (p.shop) fade(() => goShop(p.id)); else if (p.id === 'hall') hallMenu(); else if (p.id === 'design') contestMenu(); else gameMenu(p.id);
}
function toTown() {
  if (FS) { Net.send({ k: 'out' }); if (Net.host) Net.send({ k: 'stop', r: FS.room ? 1 : 0 }); FS = null; } decOff(); endParty(); const ct = HM && HM.kind !== 'visit'; HM = null; cam.near = .25; if (Snd.pin && Snd.cur !== S.song) Snd.song(S.song);
  cancel(); for (const d of extras) d.dispose(); extras = []; clearCoins(); act = null; walkCam = null; press = () => { }; me.root.visible = true; $('poses').style.gridTemplateColumns = ''; mode = 'town'; leaveTable(true); BITE && endBite(); if (P.shop) { const q = P.shop; P.shop = null; P.x = q.dx; P.z = q.dz; P.a = Math.atan2(-q.x, -q.z); orbit.a = P.a + PI; orbit.d = Math.max(orbit.d, 5); } solid = BLOCKS; yard = null; car = null; Snd.engine(false); ownSync(); if (P.home) { P.home = false; const q = PLACES[PLACES.length - (ct ? 2 : 1)]; P.x = q.dx; P.z = q.dz; P.a = Math.atan2(-q.x, -q.z); orbit.a = P.a + PI; } grab(); go(town); buddySync(); me.pose = null; me.apply(S.look); $('bar').style.left = ''; shift(0, 0); cam.fov = 42; cam.updateProjectionMatrix();
  show('emotes'); Snd.music('town'); hud(); setHud(true);
}
const setHud = v => { for (const i of ['bMap', 'bMenu', 'bFriends']) $(i).hidden = !v; };
const PADE = [[12, 'wave', '↑'], [15, 'dance', '→'], [1, 'twirl', '○'], [13, 'vogue', '↓'], [14, 'kiss', '←'], [2, 'cheer', '□']], drawEmotes = () => { $('emotes').innerHTML = [['wave', 'Wave'], ['dance', 'Dance'], ['twirl', 'Twirl'], ['vogue', 'Vogue'], ['kiss', 'Blow kiss'], ['cheer', 'Cheer']].map(([k, n]) => `<button data-e="${k}">${pad.on ? `<kbd>${PADE.find(q => q[1] === k)[2]}</kbd>` : ''}${n}</button>`).join(''); }; drawEmotes();
const emote = k => { Net.send({ k: 'e', e: k }); me.play(k, k === 'dance' ? 7 : 2.6); Snd.fx('wear'); };
$('emotes').onclick = e => { const b = e.target.closest('button'); if (b) { emote(b.dataset.e); grab(); } };
on('bMap', () => { modal(`<h2>Places</h2><p>Walk there, or hop straight to the door.</p><div class="list">${PLACES.map((p, i) => `<button data-i="${i}"><b>${p.n}</b><em>Go</em><span>${p.act}</span></button>`).join('')}</div>${S.home.own ? '' : fund()}<div class="row"><button data-x>Close</button></div>`); });
on('bQuit', () => fade(toTown));
const gfx = () => `<div id="gfx"><p style="margin:16px 0 8px"><b>Graphics</b> ${{ auto: 'Full detail, stepping down if this device slows.', high: 'Everything on: glow, soft shadows and extra detail.', fast: 'Simpler, for a smoother game.' }[S.gfx]}</p><div class="ch">${[['auto', 'Auto'], ['high', 'High'], ['fast', 'Fast']].map(([k, n]) => `<button data-gfx="${k}" aria-pressed="${S.gfx === k}">${n}</button>`).join('')}</div></div>`;
const songs = () => `<div id="songs"><p style="margin:16px 0 8px"><b>Music</b> ${S.song < 0 ? 'A new track for every show.' : 'This track for every show.'}</p><div class="ch"><button data-song="-1" aria-pressed="${S.song < 0}">Mix</button>${TRACKS.map(([n, , own], i) => own ? '' : `<button data-song="${i}" aria-pressed="${S.song === i}">${n}</button>`).join('')}</div><p style="margin:14px 0 8px"><b>Music in town</b> ${{ speakers: 'Comes from the lamppost speakers. Walk up to one to hear it louder.', all: 'The same volume everywhere.', off: 'No music while you walk around.' }[S.place]}</p><div class="ch">${[['speakers', 'Town speakers'], ['all', 'Everywhere'], ['off', 'Off']].map(([v, n]) => `<button data-place="${v}" aria-pressed="${S.place === v}">${n}</button>`).join('')}</div></div>`;
on('bFs', () => full(!fsOn(), true));
on('bSnd', () => { S.sound = !S.sound; Snd.start(); Snd.toggle(S.sound); hud(); save(); });
on('bMenu', () => modal(`<h2>${esc(S.name)}</h2><p>${S.shows} shows walked, ${S.wins} won. ${S.rooms ? S.rooms + (S.rooms === 1 ? ' decorating contest' : ' decorating contests') + ' won. ' : ''}${S.owned.length} pieces bought.${S.cooked ? ` ${S.cooked} ${S.cooked === 1 ? 'dish' : 'dishes'} cooked.` : ''}</p><div class="row" style="margin-bottom:14px"><button data-well="1">How you feel and your bag</button></div>${mode === 'inside' && !HM ? `<div class="row" style="margin-bottom:14px"><button class="yel" data-party="menu">${PT ? 'End the party' : 'Throw a party'}</button></div>` : ''}${S.home.own ? '' : fund() + '<div style="height:14px"></div>'}<label class="f">Your runway name<input type="text" id="nm" maxlength="16" value="${esc(S.name)}"></label><p>${touch ? '<b>Walk</b> with the left stick and push it all the way to run. Turn the camera with the right stick or by dragging the screen.</p><p hidden>' : ''}<b>Walk</b> with the arrow keys or W A S D. Hold <b>Shift</b> to run, <b>Space</b> to jump, <b>E</b> to go in. Drag to look around, scroll to zoom.</p>${songs()}${gfx()}<div style="height:14px"></div>${touch && !padState.seen ? '' : padInfo()}<p id="save">${cloudReady ? 'Your game is saved to your account and in this browser.' : 'Your game is saved in this browser.'}</p>${fsOK || touch ? `<div class="row"><button class="yel" id="bFull" style="flex:1">${fsOn() ? 'Leave full screen' : 'Full screen'}</button></div>` : ''}<div class="row"><claude-share></claude-share><claude-comment></claude-comment></div><div class="row"><button class="go" data-x>Back to the street</button><button id="wipe">Start over</button></div>`));
$('card').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; Snd.fx('tap');
  if ($('nm')) { S.name = $('nm').value.trim().slice(0, 16) || 'You'; save(); }
  if (b.dataset.food) return foodClick(b.dataset.food, b.dataset.v); if (b.dataset.well) return wellMenu();
  if (b.dataset.home) homeClick(b.dataset.home, b.dataset.v, b);
  if (b.dataset.net) netClick(b.dataset.net, b.dataset.v);
  if (b.id === 'bFull') { $('modal').hidden = true; full(!fsOn(), true); }
  if (b.dataset.x !== undefined) $('modal').hidden = true;
  if (b.dataset.pend !== undefined) goRoom();
  if (b.dataset.i !== undefined) { const p = PLACES[b.dataset.i]; $('modal').hidden = true; fade(() => { if (mode !== 'town') toTown(); P.x = p.dx; P.z = p.dz; P.a = Math.atan2(p.x - p.dx, p.z - p.dz); orbit.a = P.a + PI; collide(P); }); }
  if (b.id === 'wipe') { if (b.dataset.sure) { const n = S.name, m = S.sound; S = fresh(); S.name = n; S.sound = m; S.met = true; save(); toTown(); } else { b.dataset.sure = 1; b.textContent = 'Erase everything?'; } }
  if (b.dataset.gfx) { S.gfx = b.dataset.gfx; FX.set(S.gfx); save(); $('gfx').outerHTML = gfx(); }
  if (b.dataset.place) { S.place = Snd.place = b.dataset.place; Snd.route(); save(); $('songs').outerHTML = songs(); }
  if (b.dataset.song !== undefined) { S.song = +b.dataset.song; Snd.place = S.place; Snd.pin = S.song >= 0; if (Snd.pin && Snd.el) Snd.song(S.song); save(); $('songs').outerHTML = songs(); }
  if (b.dataset.contest !== undefined) startContest(+b.dataset.contest); if (b.dataset.party) partyClick(b.dataset.party, b.dataset.v);
  if (b.dataset.show !== undefined) startShow(+b.dataset.show);
  if (b.dataset.game) { $('modal').hidden = true; ({ dash, copy: copycat, beat })[b.dataset.game](); }
  if (b.dataset.do === 'town') { $('modal').hidden = true; fade(toTown); }
  if (b.dataset.do === 'next' && modal.next) { $('modal').hidden = true; modal.next(); }
});
$('modal').addEventListener('change', e => { if (e.target.id === 'relax') { S.relaxed = e.target.checked; save(); } });

/* ---------- walk-in shops, restaurants, food and feeling good ---------- */
let shopS = null, SH = null, DN = null, BITE = null; const SHOPS = {}, EATS = ['diner', 'pizza', 'bakery', 'market'];
// How you feel: food, energy and fun, 0 to 100. They drift down slowly and nothing bad ever happens at the bottom.
const WELL = { food: ['Food', '#ff8a2a'], energy: ['Energy', '#2fb7b0'], fun: ['Fun', '#ff5c9a'] }, feel = () => (S.well.food + S.well.energy + S.well.fun) / 3, glow = () => feel() >= 75, perk = n => glow() ? Math.round(n * 1.1) : n;
let wellT = 0, wellSaid = {};
function wellUp(o, quiet) { for (const k in WELL) if (o[k]) S.well[k] = clamp(S.well[k] + o[k], 5, 100); wellHud(); if (!quiet) save(); }
function wellHud() { const v = feel(), b = $('bWell'); b.querySelector('i').style.width = v + '%'; b.classList.toggle('lo', v < 35); b.classList.toggle('hi', v >= 75); b.setAttribute('aria-label', 'How you feel: ' + Math.round(v) + ' out of 100'); }
function wellFrame(dt) {
  b0: { $('bWell').hidden = !(roam() && mode !== 'dash'); if (!roam()) break b0; const run = me.speed > 4.6, w = S.well, sit = P.sit || DN && DN.ph !== 'eat'; w.food -= dt / 14; w.energy -= dt / (run ? 5 : 20); w.fun -= dt / 20;
    if (P.sit) w.energy += dt * (P.sit.lie ? 4 : P.sit.soak ? 3 : 1.1); else if (sit) w.energy += dt * .5; if (P.sit && (P.sit.soak || P.sit.keys)) w.fun += dt * 1.2; if (P.swim || P.ride) w.fun += dt * 1.1; if (me.pose === 'dance') w.fun += dt * 1.4; for (const k in w) w[k] = clamp(w[k], 5, 100); }
  if ((wellT += dt) < 1) return; wellT = 0; wellHud(); if (!roam() || !$('modal').hidden) return;
  for (const [k, t] of [['food', 'Feeling hungry. Time for a bite?'], ['energy', 'Feeling sleepy. Sit down or have a nap'], ['fun', 'Feeling bored. Dance, swim or play a game']]) { if (S.well[k] < 25 && !wellSaid[k]) { wellSaid[k] = 1; toast(t); save(); break; } if (S.well[k] > 45) wellSaid[k] = 0; }
}
const wellBars = () => Object.entries(WELL).map(([k, [n, c]]) => `<div class="wb"><b>${n}</b><div class="fund"><i style="width:${S.well[k]}%;background:${c}"></i></div></div>`).join('');
function wellMenu() { const l = foodList(); modal(`<h2>How you feel</h2><p>${glow() ? 'You feel great! Shows and games pay 10% extra.' : feel() < 35 ? 'You could use a treat, a rest or some fun.' : 'Doing fine. Fill the bars up and shows and games pay 10% extra.'}</p>${wellBars()}<p style="margin-top:14px"><b>Food</b> comes from cafés, restaurants and your own kitchen. <b>Energy</b> comes from sitting, sleeping and bubble baths. <b>Fun</b> comes from dancing, swimming, pets, shows and games.</p>${l ? '<h3>In your bag</h3>' + l : ''}<div class="row"><button class="go" data-x>Close</button></div>`); foodPics(); }
on('bWell', () => { Snd.fx('tap'); wellMenu(); });

/* food you carry: ready meals and ingredients */
const foodPic = k => snap('food' + k, () => { const g = new THREE.Group(), f = makeFood(k); f.scale.setScalar(8); f.position.y = .1; f.rotation.x = .32; g.add(f); return { root: g }; }, .6, 3.1, .5);
const foodPics = () => $('card').querySelectorAll('[data-fd]').forEach(c => c.getContext('2d').drawImage(foodPic(c.dataset.fd), 0, 0));
const fcard = (k, act, v, small, o = '') => `<button class="it car" data-food="${act}" data-v="${v}" ${o}><canvas width="220" height="150" data-fd="${k}"></canvas>${FOODS[k].n}<small class="${/^\$/.test(small) ? '' : 'own'}">${small}</small></button>`;
const foodList = () => { const m = S.food.meals.map((q, i) => fcard(q.k, 'eat', i, q.q > 2 ? 'Perfect. Eat' : 'Eat')).join('') + ['banana'].filter(k => S.food.ing[k]).map(k => fcard(k, 'eating', k, 'Eat')).join(''); return m ? `<div class="grid">${m}</div>` : ''; };
const canEat = () => (roam() && mode !== 'dash') && !P.swim && !P.ride && !P.dive && !P.climb;
function eat(k, q = 1) { // hold it up, take a few bites, feel better
  if (!canEat()) { toast('Find a dry spot first'); return false; } if (BITE) endBite(); const f = FOODS[k], g = makeFood(k); g.scale.setScalar(f.drink ? 1.15 : .8); me.j.foreR.add(g); g.position.set(0, -.31, .06); g.rotation.x = 1.5; BITE = { g, t: 0, k, q, n: 0 }; me.play('eat', 3.4); return true;
}
function endBite() { const b = BITE; BITE = null; b.g.parent && b.g.parent.remove(b.g); b.g.traverse(m => m.geometry && m.geometry.dispose()); if (b.done) return; const f = FOODS[b.k], k = 1 + (b.q - 1) * .25; wellUp({ food: f.f * k, energy: f.e * k, fun: f.u * k }); burst(P.x, 1.75, P.z, 5); Snd.fx('good'); toast(pick(f.drink ? ['Refreshing!', 'Ahh!', 'So good!'] : ['Yum!', 'Delicious!', 'So tasty!'])); }
function biteFrame(dt) { const b = BITE; if (!b) return; b.t += dt; if (b.t > .8 + b.n * .8) { b.n++; Snd.fx('wear'); b.g.scale.multiplyScalar(.82); } if (b.t > 3.3 || !roam()) endBite(); }
function giveFood(k) { if (FOODS[k].ing) { S.food.ing[k] = Math.min(99, (S.food.ing[k] || 0) + 1); return true; } if (S.food.meals.length >= 12) { toast('Your bag is full. Eat something first!'); return false; } S.food.meals.push({ k, q: 1 }); return true; }
function foodMenu(id, note = '') {
  const p = PLACES.find(q => q.id === id), take = id !== 'market', top = $('card').scrollTop, was = !$('modal').hidden && $('card').querySelector('[data-food]');
  modal(`<h2>${take ? p.n : 'Groceries'}</h2><p>${note || (take ? 'Pick a treat. It goes in your bag, or eat it right here.' : 'Ingredients go home with you, ready to cook in your kitchen.')} You have <b>${cash(S.money)}</b>.</p><div class="grid">${MENUS[id].map(k => fcard(k, 'buy', id + ':' + k, `$${FOODS[k].p}${FOODS[k].ing && S.food.ing[k] ? `, have ${S.food.ing[k]}` : ''}`, S.money < FOODS[k].p ? 'disabled' : '')).join('')}</div>${take && S.food.meals.length ? '<h3>In your bag</h3>' + foodList() : ''}${take ? '' : `<h3>Recipe kits</h3><div class="list">${Object.entries(RECIPES).map(([k, r]) => { const need = r[0].split(' '), c = need.reduce((a, i) => a + FOODS[i].p, 0); return `<button data-food="kit" data-v="${k}" ${S.money < c ? 'disabled' : ''}><b>${FOODS[k].n}</b><em>${cash(c)}</em><span>${need.map(i => FOODS[i].n).join(', ')}</span></button>`; }).join('')}</div>`}<div class="row"><button class="go" data-x>Done</button></div>`, true); if (was) $('card').scrollTop = top; foodPics();
}
function foodClick(a, v) {
  if (a === 'buy') { const [id, k] = v.split(':'); if (S.money < FOODS[k].p || !giveFood(k)) return; pay(-FOODS[k].p); foodMenu(id, FOODS[k].ing ? FOODS[k].n + ' in the basket.' : FOODS[k].n + ' in your bag.'); }
  if (a === 'kit') { const l = RECIPES[v][0].split(' '), c = l.reduce((x, i) => x + FOODS[i].p, 0); if (S.money < c) return; l.forEach(giveFood); pay(-c); foodMenu('market', 'Everything for ' + FOODS[v].n.toLowerCase() + ' is in the basket.'); }
  if (a === 'eat') { const m = S.food.meals[+v]; if (m) { $('modal').hidden = true; if (eat(m.k, m.q)) { S.food.meals.splice(+v, 1); save(); } } }
  if (a === 'eating' && S.food.ing[v]) { $('modal').hidden = true; if (eat(v)) { S.food.ing[v]--; save(); } }
  if (a === 'cook') cook(v); if (a === 'recipes') recipeMenu(); if (a === 'keep') { $('modal').hidden = true; toast('In your bag for later'); }
  if (a === 'pick') { DN.pick.has(v) ? DN.pick.delete(v) : DN.pick.size < 4 && DN.pick.add(v); orderMenu(); } if (a === 'order') placeOrder(); if (a === 'leave') { $('modal').hidden = true; leaveTable(); }
}

/* cooking at home */
function recipeMenu() {
  modal(`<h2>Your kitchen</h2><p>Pick something to make. ${S.food.meals.length ? '' : 'Dishes you make go in your bag.'}</p><div class="grid">${Object.entries(RECIPES).map(([k, r]) => { const miss = r[0].split(' ').filter(i => !S.food.ing[i]); return fcard(k, 'cook', k, miss.length ? 'Needs ' + miss.map(i => FOODS[i].n.toLowerCase()).join(', ') : 'Cook', miss.length ? 'disabled' : ''); }).join('')}</div>${foodList() ? '<h3>Ready to eat</h3>' + foodList() : ''}<h3>In the cupboard</h3><p>${Object.entries(S.food.ing).filter(q => q[1] > 0).map(([k, n]) => FOODS[k].n + ' ×' + n).join(', ') || 'Nothing yet. Fresh Pick Market in town sells ingredients and recipe kits.'}</p><div class="row"><button class="go" data-x>Close</button></div>`, true); foodPics();
}
function cook(k) { // three quick steps: stop the marker in the green
  const r = RECIPES[k], need = r[0].split(' '); if (need.some(i => !S.food.ing[i])) return; if (S.food.meals.length >= 12) return toast('Your bag is full. Eat something first!'); need.forEach(i => S.food.ing[i]--); save(); let step = 0, hits = 0, raf = 0; const id = cook.id = (cook.id || 0) + 1;
  P.a = PI; me.root.rotation.y = PI; const round = () => {
    const w = 24 - step * 3, x0 = 22 + Math.random() * (62 - w), sp = (S.relaxed ? .55 : .85) + step * .16; let t = Math.random(), pos = 0, prev = performance.now(), done = false; Snd.fx('tap'); me.play('work', 1e9);
    modal(`<h2>${FOODS[k].n}</h2><p>Step ${step + 1} of 3. Press the button when the marker is in the green.</p><canvas class="dish" width="220" height="150" data-fd="${k}"></canvas><div class="cookbar"><i style="left:${x0}%;width:${w}%"></i><b></b></div><div class="row"><button class="go" id="cookb">${r[step + 1]}!</button></div>`); foodPics(); const m = $('card').querySelector('.cookbar b');
    const run = now => { if (done || cook.id !== id || $('modal').hidden || !$('cookb')) { if (!done && cook.id === id) { me.pose = null; } return; } t += Math.min(.05, (now - prev) / 1000) * sp; prev = now; const u = t % 2; pos = (u < 1 ? u : 2 - u) * 100; m.style.left = pos + '%'; raf = requestAnimationFrame(run); }; raf = requestAnimationFrame(run);
    $('cookb').onclick = e => { e.stopPropagation(); if (done) return; done = true; const ok = pos >= x0 - 1 && pos <= x0 + w + 1; if (ok) hits++; Snd.fx(ok ? 'perfect' : 'no'); $('cookb').textContent = ok ? 'Perfect!' : 'Close!'; $('cookb').disabled = true; setTimeout(() => { if (cook.id !== id || $('modal').hidden) { me.pose = null; return; } if (++step < 3) round(); else { me.pose = null; const q = Math.max(1, hits); S.food.meals.push({ k, q }); S.cooked = (S.cooked | 0) + 1; wellUp({ fun: 6 + hits * 2 }); me.play('cheer', 1.4); Snd.fx(hits > 1 ? 'win' : 'good'); modal(`<h2>${['It’s a little wonky, but it’s yours', 'Nice cooking!', 'Really good!', 'Chef’s kiss!'][hits]}</h2><p>${FOODS[k].n}, ${hits} of 3 steps perfect. ${hits === 3 ? 'Perfect dishes fill you up the most.' : 'The better you cook, the more it fills you up.'}</p><canvas class="dish" width="220" height="150" data-fd="${k}"></canvas><div class="row"><button class="go" data-food="eat" data-v="${S.food.meals.length - 1}">Eat it now</button><button data-food="keep">Save it for later</button><button data-food="recipes">Cook more</button></div>`); foodPics(); } }, 620); };
  }; round();
}

/* inside a shop */
function goShop(id, x = 0, z = 2.6, a = PI) {
  const p = PLACES.find(q => q.id === id); decOff(); leaveTable(true); for (const d of extras) d.dispose(); extras = []; if (SH) for (const m of SH.loose) m.parent && m.parent.remove(m); if (!SHOPS[id]) { SHOPS[id] = buildShop(p); SHOPS[id].environment = boot.env; } shopS = SHOPS[id]; const u = shopS.userData.shop; SH = { id, p, u, staff: [], folk: [], loose: [], food: [] };
  mode = 'shop'; solid = u.blocks; yard = [5.68, 4.18]; Object.assign(P, { x, z, a, y: 0, vy: 0, g: 0, home: false, sit: null, shop: p }); me.air = false; me.root.visible = true; me.root.rotation.set(0, a, 0); orbit.a = a + PI; orbit.p = .22; orbit.d = 3.7;
  grab(); go(shopS); me.pose = null; me.apply(S.look); shift(0, 0); cam.fov = 54; cam.near = .25; cam.updateProjectionMatrix(); $('bar').style.left = ''; show('emotes'); hud(); setHud(true); buddySync(); if (Snd.kind !== 'studio') Snd.music('studio');
  const body = (look, q) => { const d = new Doll(look); extras.push(d); shopS.add(d.root); d.root.position.set(q.x, q.y || 0, q.z); d.root.rotation.y = q.a || 0; return d; };
  for (const q of u.staff) { const d = body(q.c.look(), q); uniform(d, q.c); SH.staff.push(Object.assign({}, q, { d, i: 0, rest: 2, line: q.c.lines[0] })); }
  for (const q of u.seats) { const d = body(randomLook(), q); d.play('sit', 1e9); SH.folk.push({ d, x: q.x, z: q.z, a: q.a, sit: q, line: pick(EATS.includes(id) ? ['So good. Try it!', 'I come here every day.', 'Mmm!', 'Save room for dessert.'] : ['I can’t wait to see it!', 'Treating myself today.', 'Do you like it?', 'This place is the best.']) }); if (q.eat) { const g = makeFood(q.eat), t = u.tables.find(t => t.seats.some(o => Math.hypot(o.x - q.x, o.z - q.z) < .1)); if (t) { g.position.set(lerp(q.x, t.x, .62), .77, q.z); shopS.add(g); SH.loose.push(g); } } }
  for (let i = 0; i < (touch ? 1 : 2) && u.wander.length; i++) { const [wx, wz] = u.wander[i * 2 % u.wander.length]; const d = body(randomLook(), { x: wx, z: wz }); SH.folk.push({ d, x: wx, z: wz, a: 0, tx: wx, tz: wz, rest: 2 + i * 2, line: pick(['Just looking!', 'Ooh, I love that one.', 'What are you getting?', 'I always find something here.']) }); }
  for (const q of u.models) { const l = shopLook(id, q.i); const d = body(Object.assign(l, { skin: '#efe2d8' }), { x: q.x, y: .16, z: q.z, a: q.a }); d.blank(); d.play(q.i ? 'power' : 'hip', 1e9); d.update(3, 0); d.update(3, 0); d.still = true; }
}
const shopLook = (id, i) => { const w = new Date().getDate(), L = freshLook(); L.hair = ['bob', 'pony'][i]; const sets = [{ top: wear('bomber', '#7a3fb0'), bottom: wear('pleat', '#ffc93d'), shoes: wear('boot'), neck: null }, { dress: wear('shift', '#2fb7b0'), shoes: wear('block') }, { top: wear('shirt', '#ffffff'), bottom: wear('chinos', '#1f8a5b'), shoes: wear('hightop') }, { dress: wear('sundress', '#ff5c9a'), shoes: wear('flat') }, { top: wear('jersey'), bottom: wear('cargo', '#2a2230'), shoes: wear('hightop') }, { dress: wear('slip', '#7a3fb0'), shoes: wear('stiletto') }], s = sets[(w + i * 3) % sets.length]; for (const k in s) if (s[k] === undefined || s[k] && !ITEM[s[k].id]) delete s[k]; Object.assign(L, s); if (!L.dress && !L.top) L.top = wear('tee'); return L; };
const backTo = () => { const id = SH.id, { x, z, a } = P; return { done: () => fade(() => goShop(id, x, z, a)) }; };
function shopSpot() {
  if (DN) return DN.ph === 'menu' || DN.ph === 'done' ? { id: 'dn' + DN.ph, act: DN.ph === 'menu' ? 'See the menu' : 'Order something else', vb: 'Menu', go: orderMenu } : DN.ph === 'eat' ? null : { id: 'dnw', act: 'Get up', vb: 'Get up', go: () => leaveTable() };
  let b = null, s = 9; for (const q of SH.u.spots) { const d = Math.hypot(P.x - q.x, P.z - q.z); if (d < q.r && d - q.r * .3 < s) { s = d - q.r * .3; b = q; } } if (!b) return null; return { id: SH.id + b.id, act: b.act, vb: b.vb, go: () => useSpot(b.go) };
}
function useSpot(o) {
  if (o.exit) return fade(toTown); if (o.menu) return foodMenu(o.menu); if (o.table !== undefined) return sitTable(o.table); const b = backTo();
  if (o.tab) return fade(() => openStudio(o.tab, b));
  if (o.model !== undefined) return fade(() => { openStudio('dress', b); const l = shopLook(SH.id, o.model); change(L => { for (const s of CLOTHES) L[s] = l[s] || null; if (!L.dress && !L.bottom) L.bottom = wear('jeans'); if (!L.dress && !L.top) L.top = wear('tee'); }); });
  fade(() => { const n = randomLook(null, .8); if (o.style) { openStudio('top', b); $('foot').querySelector('[data-f=rand]').click(); } if (o.hairdo) { openStudio('hair', b); change(L => { const c = bySlot.hair.filter(i => (!isBoy(L) || BOYHAIR.includes(i.id)) && i.id !== L.hair && (has(i.id) || i.price <= S.money)); if (c.length) L.hair = pick(c).id; L.hairColor = pick(HAIRC); }); } if (o.glam) { openStudio('makeup', b); let t = n; for (let i = 0; i < 12 && isBoy(t); i++) t = randomLook(null, .8); change(L => { const e = L.mk.extra; L.mk = copy(t.mk); L.mk.extra = e; }); } });
}
/* a meal at a table */
function sitTable(i) { const t = SH.u.tables[i], s = t.seats[Math.hypot(P.x - t.seats[0].x, P.z - t.seats[0].z) < Math.hypot(P.x - t.seats[1].x, P.z - t.seats[1].z) ? 0 : 1], w = SH.staff.find(q => q.c.waiter); DN = { t, s, ph: 'menu', at: 0, pick: new Set(), w, side: t.x < 0 ? 1 : -1, food: [] }; me.play('sit', 1e9); Snd.fx('wear'); orbit.a = s.a + .95 * Math.sign(s.a) * -1; orbit.p = .3; orbit.d = 3.1; send(w, [t.x + DN.side * .15, t.z + (t.z > 2 ? -.86 : .86)], () => { if (DN && DN.ph === 'menu' && $('modal').hidden) orderMenu(); }); w.line = pick(['Hi there! What can I get you?', 'Welcome! Are you ready to order?']); }
function send(w, [x, z], f) { w.path = [[1.1, w.z], [1.1, z], [x, z]]; w.then = f; }
function orderMenu() {
  if (!DN) return; const l = [...DN.pick], c = l.reduce((a, k) => a + FOODS[k].p, 0), y = $('card').scrollTop, was = !$('modal').hidden; modal(`<h2>${SH.p.n}</h2><p>“${DN.w.line}” Choose up to four things.</p><div class="grid">${MENUS[SH.id].map(k => fcard(k, 'pick', k, '$' + FOODS[k].p, `aria-pressed="${DN.pick.has(k)}"`)).join('')}</div><div class="row"><button class="go" data-food="order" ${!l.length || c > S.money ? 'disabled' : ''}>${!l.length ? 'Pick something' : c > S.money ? `Need ${cash(c - S.money)} more` : `Order, ${cash(c)}`}</button><button data-food="leave">Get up</button></div>`, true); if (was) $('card').scrollTop = y; foodPics();
}
function placeOrder() { const l = [...DN.pick], c = l.reduce((a, k) => a + FOODS[k].p, 0); if (!l.length || c > S.money) return; $('modal').hidden = true; pay(-c); DN.pick.clear(); DN.order = l; DN.ph = 'wait'; DN.w.line = pick(['Coming right up!', 'Great choice!', 'One minute!']); clearTable(); DN.w.path = null; const d = DN; d.w.hold = 1.1; send(d.w, [1.1, -1.7], () => { if (DN !== d) return; d.ph = 'cook'; d.at = 0; }); }
function clearTable() { for (const g of DN.food) g.parent && g.parent.remove(g); DN.food = []; }
function leaveTable(hard) { if (!DN) return; const d = DN; clearTable(); if (d.tray) d.tray.parent && d.tray.parent.remove(d.tray); DN = null; me.pose = null; me.root.rotation.set(0, P.a, 0); if (hard) return; P.x = d.t.x + d.side * .95; P.z = d.t.z + (d.t.z > 2 ? -.95 : .95); P.a = d.side > 0 ? PI / 2 : -PI / 2; send(d.w, [d.w.hx, d.w.hz], null); d.w.home = 1; d.w.line = 'Come back soon!'; orbit.d = 3.7; }
function dineFrame(dt) {
  const d = DN; if (!d) return; d.at += dt; const s = d.s; P.x = s.x; P.z = s.z; P.a = s.a; me.root.position.set(s.x, -.1, s.z); me.root.rotation.set(0, s.a, 0); if (!me.pose) me.play('sit', 1e9);
  const chef = SH.staff.find(q => q.c.chef);
  if (d.ph === 'cook') { chef.busy = 1; if (chef.d.pose !== 'work') chef.d.play('work', 1e9); if (d.at > 4.5) { d.ph = 'bring'; chef.busy = 0; chef.d.pose = null; chef.line = 'Order up!'; Snd.fx('good'); d.tray = new THREE.Group(); d.tray.add(new THREE.Mesh(rod(.24, .24, .012, 0, 0, 0, 32), flat('#dfe2ea', .22, .8))); d.order.forEach((k, i) => { const g = makeFood(k), n = d.order.length; g.position.set(n > 1 ? Math.cos(i / n * TAU) * .11 : 0, .01, n > 1 ? Math.sin(i / n * TAU) * .11 : 0); g.scale.setScalar(n > 1 ? .75 : 1); d.tray.add(g); }); d.w.d.j.body.add(d.tray); d.tray.position.set(0, .2, .34); d.w.carry = 1; send(d.w, [d.t.x + d.side * .15, d.t.z + (d.t.z > 2 ? -.86 : .86)], () => { if (DN !== d) return; d.w.carry = 0; d.tray.parent.remove(d.tray); d.tray = null; d.ph = 'eat'; d.at = 0; d.n = 0; d.w.line = 'Enjoy!'; d.order.forEach((k, i) => { const g = makeFood(k), n = d.order.length, u = Math.sin(s.a), f = i - (n - 1) / 2; g.position.set(d.t.x - u * (n > 2 && i % 2 ? .06 : .2), .77, d.t.z + f * (n > 2 ? .17 : .24)); shopS.add(g); d.food.push(g); }); setTimeout(() => { if (DN === d) { send(d.w, [d.w.hx, d.w.hz], null); d.w.home = 1; } }, 1400); }); } }
  if (d.ph === 'eat') { if (me.pose !== 'dine') me.play('dine', 1e9); const each = 2.6, i = Math.floor(d.at / each); if (i < d.food.length) d.food[i].scale.setScalar(Math.max(.05, 1 - ((d.at % each) / each) * .9)); if (i > d.n || i >= d.food.length) { const k = d.order[d.n]; if (k) { const f = FOODS[k]; d.food[d.n].visible = false; wellUp({ food: f.f * 1.15, energy: f.e * 1.15, fun: f.u + 5 }); Snd.fx('good'); burst(s.x, 1.5, s.z, 4); } d.n++; if (d.n >= d.food.length) { d.ph = 'done'; me.play('sit', 1e9); toast(pick(['Yum!', 'Delicious!', 'That hit the spot!'])); } } }
}
function shopFrame(dt) {
  if (!SH || scene !== shopS) return; dineFrame(dt); let near = null, best = 2.1;
  const step = (n, tx, tz, v) => { const dx = tx - n.x, dz = tz - n.z, D = Math.hypot(dx, dz); if (D < .08) return true; n.a = turn(n.a, Math.atan2(dx, dz), 1 - Math.exp(-dt * 9)); const g = Math.min(D, v * dt); n.x += dx / D * g; n.z += dz / D * g; return false; };
  for (const n of SH.staff) {
    const d = Math.hypot(P.x - n.x, P.z - n.z); let v = 0;
    if (n.hold > 0) n.hold -= dt; else if (n.path) { v = 1.7; if (step(n, n.path[0][0], n.path[0][1], v)) { n.path.shift(); if (!n.path.length) { n.path = null; const f = n.then; n.then = null; if (f) f(); if (n.home) { n.home = 0; n.a = n.ha; } } } }
    else if (n.roam && d > 2.3) { if (n.rest > 0) n.rest -= dt; else { const t = n.to || (n.to = pick(SH.u.wander)); v = 1.1; const ox = n.x, oz = n.z; if (step(n, t[0], t[1], v)) { n.to = null; n.rest = 2 + Math.random() * 5; if (Math.random() < .5) n.d.play(pick(['hip', 'work', 'work']), 2.4); } collide(n, .28); if (Math.hypot(n.x - ox, n.z - oz) < v * dt * .4) { n.to = null; n.rest = 1; } } }
    else if (n.work) { if (d < 1.9 && !DN) { if (n.d.pose === 'work') n.d.pose = null; n.a = turn(n.a, Math.atan2(P.x - n.x, P.z - n.z), dt * 5); } else { n.a = turn(n.a, n.ha, dt * 5); if (!n.d.pose) n.d.play('work', 1e9); } }
    else if (!n.busy) n.a = turn(n.a, d < 3.4 || DN && n === DN.w && Math.hypot(n.x - DN.t.x, n.z - DN.t.z) < 1.6 ? Math.atan2(P.x - n.x, P.z - n.z) : n.ha, dt * 5);
    if (d < 2.6 && !DN) { if (!n.greet) { n.greet = 1; n.i = (n.i + 1) % n.c.lines.length; n.line = n.c.lines[n.greeted ? n.i : 0]; n.greeted = 1; if (!n.path && !n.busy && !n.work) n.d.play('wave', 1.8); } } else if (d > 4) n.greet = 0;
    n.d.root.position.set(n.x, 0, n.z); n.d.root.rotation.y = n.a; if (n.carry && n.d.pose !== 'carry') n.d.play('carry', 1e9); else if (!n.carry && n.d.pose === 'carry') n.d.pose = null; n.d.update(dt, v, !!n.carry); const w = DN ? n === DN.w && ['menu', 'wait', 'eat'].includes(DN.ph) && d < 2.4 : d < best + .9; if (w && d < best + .9) { best = d - .9; near = n; }
  }
  for (const n of SH.folk) {
    const d = Math.hypot(P.x - n.x, P.z - n.z); let v = 0; if (n.sit) { if (n.sit.eat && !n.d.pose || n.d.pose === 'sit' && n.sit.eat && Math.random() < dt * .25) n.d.play('dine', 3); else if (!n.d.pose) n.d.play('sit', 1e9); n.d.root.position.y = n.sit.y || 0; n.d.update(dt, 0); if (n.sit.hush) continue; }
    else { if (d < 1.5) n.a = turn(n.a, Math.atan2(P.x - n.x, P.z - n.z), dt * 4); else if (n.rest > 0) n.rest -= dt; else { v = 1.05; const ox = n.x, oz = n.z; if (step(n, n.tx, n.tz, v)) { [n.tx, n.tz] = pick(SH.u.wander); n.rest = 2.5 + Math.random() * 5; if (Math.random() < .6) n.d.play(pick(['hip', 'peace', 'vogue']), 2.2); } collide(n, .28); if (Math.hypot(n.x - ox, n.z - oz) < v * dt * .4) { [n.tx, n.tz] = pick(SH.u.wander); n.rest = .6; } } n.d.root.position.set(n.x, 0, n.z); n.d.root.rotation.y = n.a; n.d.update(dt, v); }
    if (!DN && d < 1.7 && d < best) { best = d; near = n; }
  }
  if (near && mode === 'shop' && $('modal').hidden) { const v = V(near.x, near.sit ? 1.55 : 1.98, near.z).project(cam); $('bub').hidden = v.z > 1; $('bub').textContent = near.line; $('bub').style.left = clamp((v.x + 1) / 2 * W, 8, W - 240) + 'px'; $('bub').style.top = clamp((1 - v.y) / 2 * H - 40, 70, H - 160) + 'px'; } else if (mode === 'shop') $('bub').hidden = true;
}

/* ---------- styling studio ---------- */
const TABS = [['body', 'You'], ['hair', 'Hair'], ['makeup', 'Makeup'], ['top', 'Tops'], ['bottom', 'Bottoms'], ['dress', 'Dresses and suits'], ['shoes', 'Shoes'], ['extra', 'Extras']];
const FOCUS = { body: [1.02, 4.7], hair: [1.62, 1.9], makeup: [1.67, 1.08], top: [1.34, 2.5], bottom: [.8, 3], dress: [1.0, 4.4], shoes: [.24, 1.7], extra: [1.35, 3.1] };
const EXN = { headwear: 'Hats and crowns', eyewear: 'Eyewear', neck: 'Neck', ears: 'Earrings', wrist: 'Wrists', bag: 'Bags', back: 'Backpacks, capes and wings' };
let tab = 'top', draft = null, undo = [], spin = 0, onDone = null, brief = null, clockEnd = 0, view = [1, 4.7], queue = [], cache = {};
const has = id => !ITEM[id].price || S.owned.includes(id);
const unowned = L => [L.hair].concat(CLOTHES.concat(ACCS).filter(s => L[s] && !((s === 'top' || s === 'bottom') && L.dress)).map(s => L[s].id)).filter(id => !has(id));
function openStudio(t, o = {}) {
  decOff();
  mode = 'studio'; go(studio); draft = copy(S.look); undo = []; tab = t; spin = o.spin || .25; onDone = o.done || (() => fade(toTown)); brief = o.theme || null; clockEnd = o.secs ? time + o.secs : 0;
  me.root.position.set(0, 0, 0); me.apply(draft); me.pose = null; me.air = false; P.y = 0; show('studio'); setHud(false); cam.fov = 34; view = FOCUS[t].slice(); if (Snd.kind !== 'studio') Snd.music('studio'); panel(true);
}
function change(f, sound = 'wear') { undo.push(copy(draft)); if (undo.length > 40) undo.shift(); f(draft); me.apply(draft); Snd.fx(sound); const y = $('opts').scrollTop; panel(); $('opts').scrollTop = y; if (Math.random() < .3 && tab !== 'makeup' && tab !== 'hair') me.play(pick(['hip', 'power', 'peace']), 1.6); }
const sw = (cs, cur, act) => `<div class="sw">${cs.map(c => `<button style="background:${c}" aria-label="Colour ${c}" aria-pressed="${c === cur}" data-a="${act}" data-v="${c}"></button>`).join('')}</div>`;
const chips = (o, cur, act) => `<div class="ch">${Object.entries(o).map(([k, n]) => `<button aria-pressed="${k === cur}" data-a="${act}" data-v="${k}">${n}</button>`).join('')}</div>`;
const card = (i, cur) => `<button class="it" data-a="wear" data-v="${i.id}" aria-pressed="${cur === i.id}"><canvas width="150" height="158" data-t="${i.id}"></canvas>${i.name}<small class="${has(i.id) ? 'own' : ''}">${has(i.id) ? 'Yours' : cash(i.price)}</small></button>`;
const tweak = s => { const p = draft[s]; return p ? `<h3>${ITEM[p.id].name} colour</h3>${sw(COLORS, p.c, 'c:' + s)}<h3>Second colour</h3>${sw(COLORS, p.c2, 'c2:' + s)}<h3>Pattern</h3>${chips(PATN, p.p, 'p:' + s)}` : ''; };
function panel(top) {
  $('tabs').innerHTML = TABS.map(([k, n]) => `<button data-tab="${k}" aria-pressed="${k === tab}">${n}</button>`).join('');
  let h = ''; const none = (s, n = 'None') => `<button class="it" data-a="off" data-v="${s}" aria-pressed="${!draft[s]}"><span class="no">None</span>${n}</button>`;
  if (tab === 'body') h = `<h3>Body</h3>${chips(SHAPEN, draft.shape, 'shape')}<h3>Skin</h3>${sw(SKINS, draft.skin, 'skin')}<h3>Eyes</h3>${sw(EYEC, draft.eye, 'eye')}<h3>Saved looks</h3><div class="ch">${S.saves.map((x, i) => `<button data-a="${x ? 'load' : 'store'}" data-v="${i}">${x ? 'Wear look ' + (i + 1) : 'Save to slot ' + (i + 1)}</button>`).join('')}${S.saves.some(Boolean) ? '<button data-a="clear" data-v="0">Clear slots</button>' : ''}</div>`;
  if (tab === 'hair') h = `<h3>Colour</h3>${sw(HAIRC, draft.hairColor, 'hairColor')}<h3>Style</h3><div class="grid">${bySlot.hair.map(i => card(i, draft.hair)).join('')}</div>`;
  if (tab === 'makeup') h = MAKEUP.map(m => `<h3>${m.n}</h3>${chips(m.o, draft.mk[m.k], 'mk:' + m.k)}${m.c && draft.mk[m.k] !== 'none' && draft.mk[m.k] !== 'bare' ? '<div style="height:8px"></div>' + sw(m.cs, draft.mk[m.c], 'mk:' + m.c) : ''}`).join('');
  if (['top', 'bottom', 'shoes', 'dress'].includes(tab)) h = `<div class="grid">${tab === 'dress' ? none('dress', 'Wear separates') : ''}${bySlot[tab].map(i => card(i, draft[tab] && !(draft.dress && (tab === 'top' || tab === 'bottom')) ? draft[tab].id : '')).join('')}</div>${draft.dress && (tab === 'top' || tab === 'bottom') ? '<p style="margin-top:12px">Picking one takes the dress off.</p>' : tweak(tab)}`;
  if (tab === 'extra') h = ACCS.map(s => `<h3>${EXN[s]}</h3><div class="grid">${none(s)}${bySlot[s].map(i => card(i, draft[s] && draft[s].id)).join('')}</div>${draft[s] ? `<h3>${ITEM[draft[s].id].name} colour</h3>${sw(COLORS, draft[s].c, 'c:' + s)}` : ''}`).join('');
  $('opts').innerHTML = h; if (top) $('opts').scrollTop = 0;
  const cost = unowned(draft).reduce((a, i) => a + ITEM[i].price, 0);
  $('foot').innerHTML = `<button data-f="undo" ${undo.length ? '' : 'disabled'}>Undo</button><button data-f="rand">Surprise me</button><button data-f="reset">Reset</button>${cost ? `<button class="yel" data-f="buy" ${cost > S.money ? 'disabled' : ''}>${cost > S.money ? `Need ${cash(cost - S.money)} more` : `Buy this look, ${cash(cost)}`}</button>` : ''}<button class="go ${cost ? 'two' : ''}" data-f="done">${brief ? 'Walk the runway' : 'Wear it'}${cost ? ' without unbought pieces' : ''}</button>`;
  queue = []; document.querySelectorAll('#opts canvas').forEach(c => { const t = c.dataset.t; if (cache[t]) c.getContext('2d').drawImage(cache[t], 0, 0); else queue.push(c); });
  const a = $('tabs').querySelector('[aria-pressed=true]'); if (a && top) a.scrollIntoView({ block: 'nearest', inline: 'center' });
}
$('tabs').onclick = e => { const b = e.target.closest('button'); if (b && mode === 'decor') { dec.tab = b.dataset.tab; Snd.fx('tap'); return dpanel(true); } if (b) { tab = b.dataset.tab; Snd.fx('tap'); panel(true); } };
$('opts').onclick = e => {
  if (mode === 'decor') return dclick(e);
  const b = e.target.closest('button'); if (!b) return; const { a, v } = b.dataset, [k, s] = a.split(':');
  if (a === 'wear') { const i = ITEM[v]; change(L => { if (i.slot === 'hair') L.hair = v; else { L[i.slot] = L[i.slot] && L[i.slot].id === v && ACCS.includes(i.slot) ? null : wear(v); if (i.slot === 'top' || i.slot === 'bottom') L.dress = null; } }); }
  else if (a === 'off') change(L => { L[v] = null; });
  else if (k === 'mk') change(L => { L.mk[s] = v; }); else if (k === 'c' || k === 'c2' || k === 'p') change(L => { L[s][k] = v; if (k === 'p' && v !== 'solid' && !L[s].c2) L[s].c2 = auto2(L[s].c); });
  else if (a === 'store') { S.saves[v] = copy(draft); save(); Snd.fx('shutter'); panel(); } else if (a === 'load') change(L => Object.assign(L, copy(S.saves[v]))); else if (a === 'clear') { S.saves = [null, null, null]; save(); panel(); }
  else change(L => { const was = isBoy(L); L[a] = v; if (a === 'shape' && isBoy(L) !== was) { if (isBoy(L)) { Object.assign(L.mk, { lip: 'bare', shadow: 'none', liner: 'none', lash: 'none', blush: 'none', brow: 'bold' }); if (!BOYHAIR.includes(L.hair)) L.hair = 'quiff'; } else { Object.assign(L.mk, freshLook().mk); if (['quiff', 'crew', 'sidepart', 'buzz'].includes(L.hair)) L.hair = 'straight'; } } });
};
const strip = L => { for (const id of unowned(L)) { const s = ITEM[id].slot; if (s === 'hair') L.hair = has(S.look.hair) ? S.look.hair : 'straight'; else if (s === 'dress') { L.dress = null; } else if (ACCS.includes(s)) L[s] = null; else L[s] = copy(S.look[s] && has(S.look[s].id) ? S.look[s] : wear({ top: 'tee', bottom: 'jeans', shoes: 'sneaker' }[s])); } for (const [s, d] of [['top', 'tee'], ['bottom', 'jeans']]) if (!L.dress && (!L[s] || !has(L[s].id))) L[s] = wear(d); return L; };
function finish() { strip(draft); S.look = copy(draft); save(); clockEnd = 0; onDone(); }
$('foot').onclick = e => {
  if (mode === 'decor') return dclick(e);
  const b = e.target.closest('button'); if (!b) return; const f = b.dataset.f;
  if (f === 'undo' && undo.length) { draft = undo.pop(); me.apply(draft); Snd.fx('tap'); panel(); }
  if (f === 'reset') change(L => { for (const k in L) delete L[k]; Object.assign(L, copy(S.look)); });
  if (f === 'rand') change(L => { const n = randomLook(brief, .8); for (const k of ['shape', 'skin', 'eye']) n[k] = L[k]; for (const s of CLOTHES.concat(ACCS)) if (n[s] && !has(n[s].id) && ITEM[n[s].id].price > S.money * .5) n[s] = null; if (!has(n.hair) && ITEM[n.hair].price > S.money * .3) n.hair = L.hair; if (!n.dress) { n.top = n.top || wear('tank', pick(COLORS)); n.bottom = n.bottom || wear('shorts', pick(COLORS)); } n.shoes = n.shoes || wear('flat'); Object.assign(L, n); });
  if (f === 'buy') { const ids = unowned(draft), c = ids.reduce((a, i) => a + ITEM[i].price, 0); if (c <= S.money) { S.owned.push(...ids); pay(-c); me.play('cheer', 1.4); panel(); } }
  if (f === 'done') { Snd.fx('good'); finish(); }
};
// Thumbnails are photographed on a mannequin, one per frame
let dummy = null; const TF = { hair: [1.63, .62], headwear: [1.7, .6], eyewear: [1.66, .46], neck: [1.42, .55], ears: [1.62, .46], wrist: [.95, .42], top: [1.24, .78], bottom: [.62, 1.3], dress: [.8, 1.7], shoes: [.12, .42], bag: [.74, .6], back: [.98, 1.7] };
function photo(id) {
  if (cache[id]) return cache[id]; const i = ITEM[id], L = freshLook(); L.skin = '#e8c3ae'; L.hair = i.slot === 'hair' ? id : 'none'; L.hairColor = '#8a4a26'; L.top = wear('tank', '#fff6ee'); L.bottom = wear('shorts', '#fff6ee'); L.mk.blush = 'none'; L.shoes = null;
  if (i.slot !== 'hair') L[i.slot] = wear(id); if (!dummy) { dummy = new Doll(L); thumbs.add(dummy.root); } else dummy.apply(L);
  dummy.pose = null; dummy.t = 0; dummy.update(.0001, 0); dummy.update(3, 0); dummy.root.rotation.y = i.slot === 'back' ? PI + .3 : i.slot === 'wrist' ? -.9 : i.slot === 'bag' ? .9 : i.slot === 'shoes' ? .8 : i.slot === 'ears' ? .5 : .28;
  const [y, h] = TF[i.slot], c = photo.c = photo.c || new THREE.PerspectiveCamera(20, 150 / 158, .1, 30); c.position.set(0, y + .1, h / 2 / Math.tan(PI / 18) + .1); c.lookAt(0, y, 0);
  const pr = R.getPixelRatio(), hw = R.domElement; R.setScissorTest(true); R.setViewport(0, 0, 150, 158); R.setScissor(0, 0, 150, 158); R.render(thumbs, c); const o = document.createElement('canvas'); o.width = 150; o.height = 158; o.getContext('2d').drawImage(hw, 0, hw.height - 158 * pr, 150 * pr, 158 * pr, 0, 0, 150, 158); R.setScissorTest(false); R.setViewport(0, 0, W, H); return cache[id] = o;
}
function shift(x, y) { if (x || y) cam.setViewOffset(W, H, x, y, W, H); else cam.clearViewOffset(); }
function studioFrame(dt) {
  if (mode === 'studio' && !$('studio').contains(document.activeElement)) { spin += dt * 2.6 * ((keys.ArrowRight ? 1 : 0) - (keys.ArrowLeft ? 1 : 0)); zoom = clamp(zoom * (1 + dt * ((keys.ArrowDown ? 1 : 0) - (keys.ArrowUp ? 1 : 0))), .55, 1.6); }
  const box = $('studio').getBoundingClientRect(), side = box.height > H * .9, f = FOCUS[tab], free = side ? (W - box.width) / H : W / (H - box.height), k = side ? Math.max(1, .62 / free) : H / (H - box.height) * Math.max(1, .62 / free) * .95;
  const e = 1 - Math.exp(-dt * 5), low = side && H < 520 && brief, kk = low ? 1.3 : side ? 1 : brief ? 1.22 : 1.08; view[0] = lerp(view[0], f[0] + (f[0] > 1.2 ? me.lift : me.lift * .5), e); view[1] = lerp(view[1], f[1] * k * kk * zoom, e); if (mode === 'studio') shift(side && !$('studio').hidden ? box.width / 2 : 0, side || $('studio').hidden ? 0 : box.height / 2);
  if (mode === 'studio' && low) cam.setViewOffset(W, H, box.width / 2, -42, W, H); if (mode === 'studio' && !side) cam.setViewOffset(W, H * 1.0, 0, box.height / 2 - (brief ? 48 : 22), W, H); $('bar').style.left = mode === 'studio' && side ? (W - box.width) / 2 + 'px' : ''; cam.position.set(0, view[0] + view[1] * .05, view[1]); cam.lookAt(0, view[0], 0); me.root.rotation.y = spin; me.update(dt, 0);
  if (queue.length) { const c = queue.shift(); if (c.isConnected) c.getContext('2d').drawImage(photo(c.dataset.t), 0, 0); }
  if (brief) { const l = clockEnd ? Math.max(0, clockEnd - time) : 0; bar(brief.n, brief.hint + (clockEnd ? `. ${Math.floor(l / 60)}:${String(Math.floor(l % 60)).padStart(2, '0')} left` : '')); if (clockEnd && !l) { toast('Time!'); finish(); } }
}

/* ---------- runway shows ---------- */
function hallMenu() { modal(`<h2>Pick a show</h2><p>You get a theme. The outfit that fits it best wins, so dress for it, then walk against three rivals.</p>${Net.on ? '<div class="row" style="margin:0 0 12px"><button class="go" data-net="room">Walk a show with your friends</button></div>' : ''}<div class="list">${SHOWS.map((s, i) => { const lock = S.fame < s.fame, poor = S.money < s.fee; return `<button data-show="${i}" ${lock || poor ? 'disabled' : ''}><b>${s.n}</b><em>${cash(s.prize[0])}</em><span>${s.d}</span><i>${lock ? `Needs ${s.fame} fame` : s.fee ? cash(s.fee) + ' entry' : 'Free'}</i></button>`; }).join('')}</div><label class="c"><input type="checkbox" id="relax" ${S.relaxed ? 'checked' : ''}>No timer while I style</label>${songs()}<div class="row"><button data-x>Not now</button></div>`); }
let lastTheme = null;
function startShow(i) {
  const s = SHOWS[i]; if (S.money < s.fee || S.fame < s.fame) return; if (s.fee) pay(-s.fee); $('modal').hidden = true;
  let th; do th = pick(THEMES); while (th === lastTheme); lastTheme = th;
  fade(() => { openStudio('dress', { theme: th, secs: S.relaxed ? 0 : 240, done: () => fade(() => play(runway(s, i, th))) }); toast(th.n); });
}
const POSEB = [['hip', 'Hand on hip'], ['power', 'Power stance'], ['vogue', 'Vogue'], ['peace', 'Peace'], ['kiss', 'Blow a kiss'], ['star', 'Big star']], MARKS = [-2.5, 2.5, 7.8];
const heart = f => `<svg viewBox="0 0 40 40"><path d="M20 35C4 24 2 16 5 10c4-7 12-5 15 1 3-6 11-8 15-1 3 6 1 14-15 25z" fill="${f ? '#e3372e' : '#f6d0da'}"/></svg>`;
let walkCam = null, act = null;
async function strut(d, name, player, friend) { // one trip down the runway
  d.pose = null; const o = act = { d, z: -10.5, v: 0, name, player, hits: [], fixed: !!FS }; d.root.position.set(0, 0, -10.5); d.root.rotation.y = 0;
  const stop = player || friend ? MARKS : [2.5, 7.8];
  for (let i = 0; i < stop.length; i++) {
    o.v = 1.9; o.mark = stop[i]; o.tried = null; await until(() => o.z >= stop[i] || o.skip); if (o.skip) return; o.v = 0;
    if (player) {
      await wait(.38); $('ring').hidden = true; const h = o.tried; let g = 0, word = 'Missed the mark';
      if (h) { const e = Math.abs(h.e); g = e < .16 ? 1 : e < .38 ? .75 : .4; word = g === 1 ? 'Perfect!' : g > .7 ? 'Great!' : 'Off beat'; if (o.hits.some(q => q.k === h.k)) { g *= .7; word += ' Same pose'; } } else d.play('hip', 1.3);
      o.hits.push({ k: h && h.k, g }); toast(word); Snd.fx(g === 1 ? 'perfect' : g ? 'good' : 'no'); stage.userData.hype = .3 + g * .7; await wait(1.1);
    } else if (friend) await wait(1.48); // their poses arrive over the network
    else { d.play(pick(Object.keys(POSES).slice(0, 6)), 1.5); Snd.fx('shutter'); await wait(1.45); }
    if (o.skip) return;
  }
  Snd.fx('cheer'); stage.userData.hype = 1; if (player) { d.play('wave', 1.6); await wait(1.7); }
}
function tryPose(i) { const o = act; if (!o || !o.player || o.tried || !o.mark) return; const e = (o.mark - o.z) / 1.9; if (e > 1.1) return; o.tried = { k: POSEB[i][0], e: o.v ? e : -(time - o.at) }; o.d.play(POSEB[i][0], 1.5 + Math.max(0, e)); Snd.fx('shutter'); if (FS) Net.send({ k: 'ps', p: i }); }
async function runway(s, tier, th) {
  mode = 'show'; go(stage); show(); setHud(false); shift(0, 0); $('bar').style.left = ''; cam.fov = 36; stage.userData.podium.visible = false; stage.userData.screen(th.n, s.n, th.cs[0] === '#ffffff' ? [th.cs[1], th.cs[2], '#fff'] : th.cs); Snd.music('show'); me.apply(S.look); me.root.visible = false;
  const names = NAMES.slice().sort(() => Math.random() - .5), field = [0, 1, 2].map(i => ({ n: names[i], look: randomLook(th, s.q + (Math.random() - .5) * .2), rate: 3 }));
  for (const r of field) { r.d = new Doll(r.look, { hi: true }); r.d.root.visible = false; stage.add(r.d.root); extras.push(r.d); }
  toast(s.n); await wait(1);
  for (const r of field) {
    r.d.root.visible = true; bar(r.n, 'Tap the runway to skip ahead'); stage.userData.hype = .35; await strut(r.d, r.n);
    let done = false; $('rate').hidden = false; const draw = n => $('rate').innerHTML = `<b>Does ${esc(r.n)} fit ${th.n}?</b><div>${[1, 2, 3, 4, 5].map(i => `<button aria-label="${i} hearts" data-r="${i}">${heart(i <= n)}</button>`).join('')}</div>`; draw(0);
    $('rate').onclick = e => { const b = e.target.closest('button'); if (!b || done) return; done = true; r.rate = +b.dataset.r; draw(r.rate); Snd.fx('good'); }; r.d.play('peace', 9); await until(() => done); await wait(.45); $('rate').hidden = true; r.d.root.visible = false;
  }
  $('bar').hidden = true; toast('Your turn!'); await wait(1.1); me.root.visible = true; bar(S.name, 'Hit a pose when the rings meet. Mix them up.');
  $('poses').innerHTML = POSEB.map(([k, n], i) => `<button data-p="${i}">${touch ? '' : `<kbd>${i + 1}</kbd>`}${n}</button>`).join(''); drawPoseKeys(); $('poses').hidden = false; await strut(me, S.name, true); $('poses').hidden = true; const hits = act.hits; act = null;
  // scoring
  const mq = scoreLook(S.look, th), mr = hits.reduce((a, h) => a + h.g, 0) / 3, table = field.map(f => { const q = scoreLook(f.look, th); return { n: f.n, d: f.d, m: q.theme, v: clamp(showScore(q, .5 + Math.random() * .4) + (f.rate - 3), 5, 99) }; }); table.push({ n: S.name, d: me, me: true, m: mq.theme, v: clamp(showScore(mq, mr), 5, 100) }); table.sort((a, b) => b.v - a.v);
  await finale(table, s.prize, 1 + tier * .6, th, mq, mr, hallMenu);
}
// The podium, the prizes and what the judges thought. table is sorted, best first
async function finale(table, prizes, mult, th, mq, mr, again) {
  const pos = table.findIndex(t => t.me), prize = perk(prizes[pos]), fame = Math.round([6, 4, 2, 1][pos] * mult); S.shows++; wellUp({ fun: 16, energy: -5 }, true); if (!pos) { S.wins++; S.snaps = [{ l: copy(S.look), th: th.n }, ...S.snaps].slice(0, 6); } S.fame += fame; pay(prize, true);
  walkCam = 'podium'; stage.userData.podium.visible = true; $('bar').hidden = true; stage.userData.hype = 1; [[0, .75], [-1.5, .5], [1.5, .28]].forEach(([x, y], i) => { const t = table[i]; t.d.root.visible = true; t.d.root.position.set(x, y, -10.6); t.d.root.rotation.y = -x * .12; t.d.pose = null; t.d.play(i ? 'clap' : 'cheer', 60); }); const l = table[3]; l.d.root.visible = true; l.d.root.position.set(3, 0, -10.2); l.d.root.rotation.y = -.4; l.d.pose = null; l.d.play('clap', 60);
  stage.userData.screen(table[0].n + ' wins!', th.n, ['#e3372e', '#ffc93d', '#fff']); confetti(); Snd.fx('cheer'); Snd.fx(pos ? 'good' : 'win'); await wait(3.4);
  const say = (v, a) => a[v > .75 ? 0 : v > .42 ? 1 : 2], J = [['Style', mq.style, ['You read the brief perfectly.', 'I see the idea. Push it further.', `Look for ${th.hint.toLowerCase()}.`]], ['Theme colours', mq.colour, ['The palette is spot on.', 'Close. Bring in more of the theme colours.', 'These colours belong to another show.']], ['Makeup', mq.beauty, ['That face tells the same story.', 'Pretty! Tie it closer to the theme.', 'Pick makeup that suits the theme.']], ['Extras', mq.detail, ['Every detail belongs.', 'One more piece on theme would help.', 'Add a hat, bag or jewellery that fits the theme.']], ['Runway', mr, ['Pure star power.', 'Good walk. Sharpen the timing.', 'Pose right as the rings meet.']]];
  modal(`<h2>${['You won!', 'Second place', 'Third place', 'Fourth this time'][pos]}</h2><p>Your outfit was a <b>${Math.round(mq.theme * 100)}% match</b> for ${th.n}. You earned ${cash(prize)} and ${fame} fame.</p><div class="rank">${table.map((t, i) => `<div class="${t.me ? 'me' : ''}"><b>${i + 1}</b><span>${esc(t.n)}<small>${Math.round(t.m * 100)}% on theme</small></span><b>${t.v.toFixed(1)}</b><span>${cash(prizes[i])}</span></div>`).join('')}</div><p class="fit">${mq.on.length ? `<b>On theme:</b> ${mq.on.join(', ')}. ` : ''}${mq.off.length ? `<b>Off theme:</b> ${mq.off.join(', ')}. ` : ''}<b>Theme colours:</b> ${th.cs.map(c => `<i style="background:${c}"></i>`).join('')}</p><div class="jud">${J.map(([n, v, a]) => `<div><b><span>${n}</span><span>${(v * 10).toFixed(1)}</span></b><u><i style="width:${v * 100}%"></i></u>${say(v, a)}</div>`).join('')}</div><div class="row"><button class="go" data-do="town">Back to town</button><button data-do="next">Another show</button></div>`, true);
  modal.next = () => fade(() => { toTown(); again(); });
}
$('poses').onclick = e => { const b = e.target.closest('button'); if (b) tryPose(+b.dataset.p); };
function showFrame(dt) {
  stage.userData.tick(time); const o = act;
  if (o) { if (o.v) { o.z += o.v * dt; o.at = time; } o.d.root.position.z = o.z; o.d.update(dt, o.v ? 1.5 : 0, true); }
  for (const d of extras.concat(me)) if (d.root.visible && (!o || o.d !== d)) d.update(dt, 0);
  const key = stage.userData.key, z = o ? o.z : -10.6; key.target.position.set(0, .8, z); key.position.set(2.4, 5.4, z + 5.5); const wide = Math.max(1, .8 / (W / H) * 1.1);
  let p, l; if (o) { const c = clamp((o.z + 10) / 17); p = V(lerp(1.7, .5, c), lerp(1.9, 1.35, c), o.z + lerp(5.6, 4.1, c) * wide); l = V(0, 1.02, o.z); } else if (stage.userData.podium.visible) { p = V(0, 2, -10.6 + 7.6 * wide); l = V(0, 1.35, -10.6); } else { p = V(3 * Math.sin(time * .3), 2.4, 8); l = V(0, 1.4, -8); }
  const e = 1 - Math.exp(-dt * 4); if (!showFrame.l || showFrame.new !== scene) { showFrame.l = l; cam.position.copy(p); showFrame.new = scene; } cam.position.lerp(p, e); showFrame.l.lerp(l, e); cam.lookAt(showFrame.l);
  if (o && o.player && o.v && o.mark) { const t = (o.mark - o.z) / 1.9; $('ring').hidden = t > 1.1 || !!o.tried; $('ring').lastChild.style.transform = `scale(${1 + Math.max(0, t) * 1.7})`; } 
}
let bits = null; function confetti() { if (!bits) { bits = new THREE.InstancedMesh(new THREE.PlaneGeometry(.07, .11), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), 220); bits.p = []; for (let i = 0; i < 220; i++) { bits.setColorAt(i, C(pick(['#e3372e', '#ffc93d', '#ff5c9a', '#ffffff', '#2fb7b0']))); } bits.frustumCulled = false; stage.add(bits); } bits.p = Array.from({ length: 220 }, () => [(Math.random() - .5) * 8, 4 + Math.random() * 6, -10.5 + Math.random() * 3, Math.random() * 6, 1 + Math.random()]); }
const M4 = new THREE.Matrix4(), EU = new THREE.Euler(); function confettiTick(dt) { if (!bits || !bits.p) return; bits.p.forEach((p, i) => { p[1] -= dt * p[4]; if (p[1] < -.8) p[1] = walkCam ? 8 : -9; M4.makeRotationFromEuler(EU.set(time * p[4] * 2 + p[3], time * 2 + p[3], 0)); M4.setPosition(p[0] + Math.sin(time + p[3]) * .3, p[1], p[2]); bits.setMatrixAt(i, M4); }); bits.instanceMatrix.needsUpdate = true; }

/* ---------- mini-games ---------- */
const GAMES = { dash: ['Coin Dash', 'Run around the square and grab every coin you can in 45 seconds. Keep a streak going for bigger coins, and look for the pink gems.'], copy: ['Copycat', 'A model shows you a look for a few seconds. Remember it, then rebuild it piece by piece. Four rounds, each a little harder.'], beat: ['Beat Strut', 'Dance on stage. Press ← ↓ ↑ → (or D F J K, or tap the lanes) as each bar lands on its outline.'] };
function gameMenu(k) { modal(`<h2>${GAMES[k][0]}</h2><p>${GAMES[k][1]}</p><p>${S.best[k] ? `Your best so far is ${cash(S.best[k])}.` : 'You keep whatever you earn.'}</p><div class="row"><button class="go" data-game="${k}">Play</button><button data-x>Not now</button></div>`); }
function gameOver(k, n, line) { n = perk(n); wellUp({ fun: 14, energy: -4 }, true); const best = n > (S.best[k] || 0); if (best) S.best[k] = n; pay(n, true); Snd.fx('win'); modal(`<h2>You earned ${cash(n)}</h2><p>${line}${best ? ' That is a new best.' : S.best[k] ? ` Your best is ${cash(S.best[k])}.` : " Have another go!"}</p><div class="row"><button class="go" data-do="next">Play again</button><button data-do="town">Back to town</button></div>`); modal.next = () => { ({ dash, copy: copycat, beat })[k](); }; }
let coins = [], coinG, gemG; const clearCoins = () => { for (const c of coins) town.remove(c.m); coins = []; };
function addCoin() { let x, z, n = 0; do { const a = Math.random() * TAU, r = 4.5 + Math.random() * 17; x = Math.cos(a) * r; z = Math.sin(a) * r; } while (n++ < 30 && (BLOCKS.some(b => b.r && Math.hypot(x - b.x, z - b.z) < b.r + .6) || inBlock(x, z) || Math.hypot(x - P.x, z - P.z) < 3)); const gem = Math.random() < .12; coinG = coinG || rod(.34, .34, .09, 0, 0, 0, 28).rotateX(PI / 2); gemG = gemG || new THREE.OctahedronGeometry(.38); const m = new THREE.Mesh(gem ? gemG : coinG, gem ? flat('#ff5c9a', .1, .3, '#a02050') : flat('#ffc93d', .25, .6, '#7a4a00')); m.castShadow = true; m.position.set(x, .9, z); town.add(m); coins.push({ m, gem }); }
function dash() { play((async () => {
  if (mode !== 'town' || scene !== town) toTown(); clearCoins(); mode = 'dash'; setHud(false); show('bar'); Snd.music('dash'); for (let i = 0; i < 16; i++) addCoin(); for (const t of ['3', '2', '1', 'Go!']) { toast(t); Snd.fx(t === 'Go!' ? 'perfect' : 'tap'); await wait(.7); }
  const end = time + 45; let got = 0, streak = 0, last = 0, n = 0; bar('$0', '45 seconds');
  await until(() => { for (const c of coins.slice()) { if (Math.hypot(c.m.position.x - P.x, c.m.position.z - P.z) < .95 && P.y < 1.4) { town.remove(c.m); coins.splice(coins.indexOf(c), 1); streak = time - last < 2.2 ? streak + 1 : 1; last = time; n++; const v = (c.gem ? 12 : 3) + Math.min(5, Math.floor(streak / 3)); got += v; Snd.fx(c.gem ? 'gem' : 'coin'); if (streak % 5 === 0) toast(streak + ' in a row!'); addCoin(); } } bar(cash(got), `${Math.max(0, Math.ceil(end - time))} seconds${streak > 2 && time - last < 2.2 ? `, streak ${streak}` : ''}`); return time >= end; });
  mode = 'town'; clearCoins(); $('bar').hidden = true; me.play('cheer', 3); setHud(true); show('emotes'); Snd.music('town'); gameOver('dash', got, `${n} coins and gems collected.`);
})()); }
function copycat() { play((async () => {
  await fade(() => { toTown(); mode = 'copy'; go(studio); show('bar'); setHud(false); shift(0, 0); cam.fov = 34; spin = 0; zoom = 1; tab = 'body'; view = [1, 5.4]; brief = null; me.root.position.set(0, 0, 0); Snd.music('studio'); });
  let got = 0, right = 0, asked = 0; const base = () => { const L = freshLook(); L.skin = S.look.skin; L.shape = S.look.shape; L.hair = 'fade'; L.hairColor = '#8d93a3'; L.dress = wear('shift', '#ffffff', 'solid'); L.shoes = null; return L; }, HC = ['#1b1418', '#ecc879', '#b5381f', '#ff7fb0', '#4f8df0', '#3fc1b0'], DC = ['#e3372e', '#ffc93d', '#1f8a5b', '#2a5bd7', '#7a3fb0', '#ff5c9a', '#2a2230'];
  const some = (a, n, must) => { const o = a.filter(x => x !== must).sort(() => Math.random() - .5).slice(0, n - 1); o.push(must); return o.sort(() => Math.random() - .5); };
  for (let r = 0; r < 4; r++) {
    const T = { hair: pick(bySlot.hair).id, hairColor: pick(HC), dress: pick(bySlot.dress).id, dressColor: pick(DC), shoes: pick(bySlot.shoes).id, headwear: pick(bySlot.headwear).id }, ask = ['hair', 'hairColor', 'dress', 'dressColor', 'shoes', 'headwear'].slice(0, 3 + r), set = (L, k, v) => { if (k === 'hair' || k === 'hairColor') L[k] = v; else if (k === 'dress') L.dress = wear(v, L.dress.c, 'solid'); else if (k === 'dressColor') L.dress = wear(L.dress.id, v, 'solid'); else L[k] = wear(v); };
    const goal = base(); for (const k of ask) set(goal, k, T[k]); me.apply(goal); me.play('hip', 9); const secs = 4.5 + r * .8, e = time + secs; await until(() => { bar(`Round ${r + 1} of 4`, `Memorise this look: ${Math.max(0, Math.ceil(e - time))}`); return time > e; });
    Snd.fx('shutter'); const L = base(); me.pose = null; me.apply(L); let ok = 0;
    for (const k of ask) {
      const Q = { hair: 'Which hairstyle?', hairColor: 'Which hair colour?', dress: 'Which outfit?', dressColor: 'What colour outfit?', shoes: 'Which shoes?', headwear: 'What was on their head?' }[k], col = k.endsWith('Color'), opts = some(col ? (k === 'hairColor' ? HC : DC) : bySlot[k].map(i => i.id), 4, T[k]); let ans = null;
      bar(Q, `Round ${r + 1} of 4`); $('poses').innerHTML = opts.map((o, i) => `<button data-c="${i}" aria-label="${col ? 'Option ' + (i + 1) : ITEM[o].name}" style="padding:4px;overflow:hidden;${col ? `background:${o};min-height:90px` : ''}">${col ? '' : `<canvas width="150" height="158" style="width:100%;max-height:130px;object-fit:contain;display:block"></canvas>${ITEM[o].name}`}</button>`).join(''); $('poses').style.gridTemplateColumns = 'repeat(4,1fr)'; $('poses').hidden = false; if (!col) opts.forEach((o, i) => $('poses').querySelectorAll('canvas')[i].getContext('2d').drawImage(photo(o), 0, 0));
      const f = e => { const b = e.target.closest('button'); if (b && ans === null) ans = +b.dataset.c; }; $('poses').addEventListener('click', f); await until(() => ans !== null).finally(() => $('poses').removeEventListener('click', f));
      const good = opts[ans] === T[k]; asked++; if (good) { ok++; right++; got += 10; } set(L, k, opts[ans]); me.apply(L); Snd.fx(good ? 'perfect' : 'no'); toast(good ? '+$10' : 'Not quite'); $('poses').hidden = true; await wait(.65);
    }
    if (ok === ask.length) { got += 15; toast('Perfect copy! +$15'); Snd.fx('win'); me.play('cheer', 1.5); await wait(1.4); }
  }
  $('poses').style.gridTemplateColumns = ''; $('bar').hidden = true; gameOver('copy', got, `${right} of ${asked} details right.`);
})()); }
const LANE = [['←', '#ff5c9a'], ['↓', '#ffc93d'], ['↑', '#7fd1c7'], ['→', '#ff7a3c']]; let notes = [], press = () => { };
function beat() { play((async () => {
  await fade(() => { toTown(); mode = 'beat'; go(stage); show('bar', 'lanes'); setHud(false); shift(0, 0); cam.fov = 36; stage.userData.podium.visible = false; walkCam = null; stage.userData.screen('Beat Strut', 'Feel it', ['#ff5c9a', '#ffc93d', '#fff']); me.root.position.set(0, 0, 4); me.root.rotation.y = 0; me.root.visible = true; });
  $('lanes').innerHTML = LANE.map(([a], i) => `<button class="lane" data-l="${i}" aria-label="Lane ${a}"><u>${a}</u></button>`).join(''); drawLaneKeys(); const L = [...$('lanes').children]; await wait(.5); Snd.music('beat', 118);
  const b = 60 / 118, live = Snd.ctx && Snd.ctx.state === 'running', now = () => live ? Snd.ctx.currentTime : time, t0 = (live ? Snd.t0 : time + .1) + b * 4; notes = []; let prev = 0;
  for (let i = 0; i < 72; i++) { const bar4 = Math.floor(i / 16), add = o => { let l; do l = Math.floor(Math.random() * 4); while (l === prev); prev = l; notes.push({ t: t0 + (i + o) * b, l }); }; if (i % 16 === 15) continue; add(0); if (bar4 > 0 && i % 4 === 2) add(.5); if (bar4 > 2 && i % 4 === 0) add(.5); }
  let score = 0, combo = 0, best = 0, hit = 0; const fall = 1.55, say = t => bar(cash(score), t);
  press = l => { L[l].classList.add('hit'); setTimeout(() => L[l].classList.remove('hit'), 90); const t = now(), n = notes.filter(n => n.l === l && !n.done && Math.abs(n.t - t) < .2).sort((a, c) => Math.abs(a.t - t) - Math.abs(c.t - t))[0]; if (!n) return; n.done = true; if (n.el) n.el.remove(); const e = Math.abs(n.t - t); combo++; hit++; best = Math.max(best, combo); score += (e < .075 ? 2 : 1) + (combo > 15 ? .5 : 0); say(`${e < .075 ? 'Perfect' : 'Good'}, combo ${combo}`); Snd.fx(e < .075 ? 'coin' : 'tap'); me.play(['hip', 'power', 'star', 'vogue'][l], .5); };
  say('Get ready'); const end = notes[notes.length - 1].t + .8;
  await until(() => { const t = now(), h = L[0].clientHeight - 73; for (const n of notes) { if (n.done) continue; const u = 1 - (n.t - t) / fall; if (u < 0) continue; if (!n.el) { n.el = document.createElement('i'); n.el.style.background = LANE[n.l][1]; L[n.l].append(n.el); } n.el.style.transform = `translateY(${u * h - 0}px)`; if (t - n.t > .2) { n.done = true; n.el.remove(); combo = 0; say('Missed one'); } } if (!me.pose) me.play('dance', 1.2); stage.userData.hype = clamp(.2 + combo / 25); return t > end; });
  press = () => { }; $('lanes').hidden = true; $('bar').hidden = true; me.play('cheer', 5); confetti(); Snd.fx('cheer'); await wait(1.2); const n = Math.round(score); gameOver('beat', n, `${hit} of ${notes.length} steps landed, best combo ${best}.`);
})()); }
$('lanes').addEventListener('pointerdown', e => { const b = e.target.closest('.lane'); if (b) press(+b.dataset.l); });
function beatFrame(dt) { stage.userData.tick(time); me.update(dt, 0); const k = stage.userData.key; k.target.position.set(0, .8, 4); k.position.set(2.4, 5.4, 9.5); const w = Math.max(1, .75 / (W / H)); shift(W > 720 || W > H ? W * .17 : 0, 0); cam.position.set(Math.sin(time * .4) * .8, 1.6, 4 + 5.6 * w); cam.lookAt(0, 1.05, 4); }

/* ---------- input ---------- */
let drag = null, zoom = 1, pinch = 0; const ptr = new Map();
const keyOf = e => e.code || (e.key === ' ' ? 'Space' : /^[a-z]$/i.test(e.key) ? 'Key' + e.key.toUpperCase() : e.key);
let wasOpen = false; const grab = () => { try { window.focus(); $('view').focus({ preventScroll: true }); } catch (e) { } }; // the game must hold the keyboard for the arrows to work
addEventListener('keydown', e => {
  if (e.target.id === 'jc') { if (e.key === 'Enter') { e.preventDefault(); netClick('join'); } return; }
  if (e.target.id === 'nm' && (e.key === 'Enter' || e.key === 'Escape')) { const x = $('card').querySelector('[data-x]'); if (x) { e.preventDefault(); x.click(); } return; }
  if (!$('modal').hidden && e.target.matches && e.target.matches('input')) return; const code = keyOf(e); if (/^(Arrow|Space)/.test(code) && mode !== 'title' && $('modal').hidden && !e.target.closest('#studio')) e.preventDefault(); if (e.repeat && keys[code]) return; keys[code] = true;
  if (e.code === 'Escape' && !$('modal').hidden && $('card').querySelector('[data-x]')) $('modal').hidden = true;
  if (!$('modal').hidden) return; if (mode === 'drive') { if (e.code === 'KeyE') getOut(); if (e.code === 'Space') Snd.fx('horn'); } if (mode === 'decor') return dkey(e, code); if (mode === 'inside' && e.code === 'KeyB') return decorate(); if (mode === 'town' || mode === 'home' || mode === 'inside' || mode === 'shop') { if (e.code === 'KeyE') enter(nearP); const n = +e.key; if (n >= 1 && n <= 6) emote($('emotes').children[n - 1].dataset.e); }
  if (mode === 'show' && +e.key >= 1 && +e.key <= 6) tryPose(e.key - 1); if (mode === 'beat') { const l = { ArrowLeft: 0, ArrowDown: 1, ArrowUp: 2, ArrowRight: 3, KeyD: 0, KeyF: 1, KeyJ: 2, KeyK: 3 }[code]; if (l !== undefined) press(l); }
});
addEventListener('keyup', e => { keys[keyOf(e)] = false; }); addEventListener('blur', () => { for (const k in keys) keys[k] = false; vpClear(); });
const cv = $('view');
cv.addEventListener('pointerdown', e => { Snd.start(); grab(); ptr.set(e.pointerId, [e.clientX, e.clientY]); drag = e.pointerId; try { cv.setPointerCapture(e.pointerId); } catch (x) { } if (mode === 'show' && act && !act.player && !act.fixed) act.skip = true; });
cv.addEventListener('pointermove', e => { const p = ptr.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; p[0] = e.clientX; p[1] = e.clientY; if (ptr.size === 2) { const [a, b] = [...ptr.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) wheel(pinch / d); pinch = d; return; } if (roam()) { orbit.a -= dx * .006; orbit.p = clamp(orbit.p + dy * .004, .02, 1.1); } else spin += dx * .01; });
addEventListener('pointerdown', () => { usePad(false); if (mode !== 'title' && !paused()) Snd.start(); }, true); addEventListener('keydown', () => { usePad(false); if (mode !== 'title' && !paused()) Snd.start(); }, true);
const lift = e => { ptr.delete(e.pointerId); pinch = 0; if (!ptr.size) drag = null; }; cv.addEventListener('pointerup', lift); cv.addEventListener('pointercancel', lift);
const wheel = k => { if (mode === 'decor') dec.d = clamp(dec.d * k, .35, 1.25); else if (roam() || mode === 'drive') orbit.d = clamp(orbit.d * k, 2.2, 10); else zoom = clamp(zoom * k, .55, 1.6); }; cv.addEventListener('wheel', e => { e.preventDefault(); wheel(1 + e.deltaY * .001); }, { passive: false });
$('near').onclick = () => enter(nearP);

/* ---------- friends: a shared town, and shows you walk together ---------- */
// Everyone styles the same theme, then all screens play the same show. The host keeps it in step: it hands out the line-up, says who walks next and adds up the scores
const FPRIZE = [300, 200, 120, 80], pals = new Map(), sent = { t: 0, s: '' }; let FS = null, pickTheme = -1, roomNote = '';
Net.hello = () => ({ n: S.name === 'You' ? 'Player' : S.name, look: S.look });
const palName = id => { const p = Net.players.get(id); return p ? p.n : 'Your friend'; }, isPose = k => Object.prototype.hasOwnProperty.call(POSES, k), nums = (v, a, b) => Number.isFinite(+v) ? clamp(+v, a, b) : 0;
const ready = v => { if (Net.ready === v) return; Net.ready = v; Net.send({ k: 'rd', v }); roomDraw(); };
function dropPal(id) { const p = pals.get(id); if (!p) return; p.doll.dispose(); if (p.pet) p.pet.dispose(); p.tag.remove(); pals.delete(id); }
function addPal(q) { dropPal(q.id); const a = q.id * 1.6, tag = document.createElement('div'); tag.className = 'tag'; tag.textContent = q.n; tag.hidden = true; document.body.append(tag); const d = new Doll(q.look, { hi: !touch }); d.root.visible = false; town.add(d.root); pals.set(q.id, { doll: d, tag, x: a, z: 11, y: 0, a: PI, v: 0, tx: a, tz: 11, ty: 0, ta: PI, in: false }); }
function syncPals() { for (const id of [...pals.keys()]) if (!Net.players.has(id)) dropPal(id); for (const p of Net.players.values()) if (!pals.has(p.id)) addPal(p); }
Net.onChange = () => { if (!town) return; syncPals(); $('bFriends').querySelector('b').textContent = Net.on ? Net.players.size + 1 : ''; $('bFriends').classList.toggle('on', Net.on); roomDraw(); };
Net.onJoin = p => { if (PT) PT.sent = ''; toast(p.n + ' joined'); Snd.fx('good'); sent.s = ''; }; Net.onLeave = p => { if (!p) return; toast(p.n + ' left'); partyOver(p.id); if (FS) FS.out.add(p.id); };
Net.onStatus = t => { if (!$('nS')) modal('<h2>Play with friends</h2><p id="nS"></p><div class="row"><button data-net="leave">Cancel</button></div>'); $('nS').textContent = t; };
Net.onLost = (t, code) => { const busy = FS || mode === 'show'; FS = null; if (busy) toTown(); modal(`<h2>Play with friends</h2><p id="nL"></p><div class="row">${code ? `<button class="go" data-net="join" data-v="${esc(code)}">Try again</button>` : ''}<button ${code ? '' : 'class="go"'} data-x>OK</button></div>`); $('nL').textContent = t; };
Net.onMsg = (f, m, p) => {
  const q = pals.get(f), k = m.k;
  if (k === 'p' && q) { const first = !q.in; Object.assign(q, { tx: nums(m.x, -31, 31), tz: nums(m.z, -31, 31), ty: nums(m.y, -3.2, 3.2), ta: nums(m.a, -1e4, 1e4), v: nums(m.v, 0, 7), in: m.i | 0, w: m.w | 0, fl: m.fl ? 1 : 0, s: Array.isArray(m.s) ? m.s.slice(0, 5).map(v => nums(v, -40, 40)) : null }); palPet(q, m.t, m.tc, m.ta); if (first && q.in) { q.x = q.tx; q.z = q.tz; q.a = q.ta; } }
  if (k === 'e' && q && isPose(m.e)) q.doll.play(m.e, m.e === 'dance' ? 7 : 2.6); if (k === 'l' && q) q.doll.apply(p.look); if (k === 'n' && q) q.tag.textContent = p.n;
  if (k === 'start' && Net.host) callShow(m.r); partyMsg(f, m, p); if (k === 'out' && FS) FS.out.add(f);
  if (k === 'ps' && FS && FS.line && act && FS.line[FS.at] && FS.line[FS.at].id === f && POSEB[m.p]) { act.d.play(POSEB[m.p][0], 1.5); Snd.fx('shutter'); }
  if (Net.host && FS) { if (k === 'lk') FS.looks.set(f, cleanLook(m.look)); if (k === 'rk' && FS.room) FS.looks.set(f, cleanHome(openHome(m.h))); if (k === 'h') FS.walk.set(f, nums(m.g, 0, 1)); if (k === 'rt') vote(f, m.i, m.r); }
  if (!Net.host && f === 0) { if (k === 'go') showCalled(m); if (FS && FS.room && k === 'rr') FS.got[m.i & 3] = m; if (FS && FS.room && k === 'run') lineRooms([0, 1, 2, 3].map(i => FS.got[i]).filter(Boolean).map(q => ({ id: q.id | 0, n: String(q.n).slice(0, 14), home: cleanHome(openHome(q.h)) }))); if (FS && !FS.room && k === 'run' && Array.isArray(m.line)) { FS.song = m.song | 0; lineUp(m.line); } if (FS && k === 'w') FS.step = m.i | 0; if (FS && k === 'end' && Array.isArray(m.table)) FS.table = m.table; if (FS && k === 'stop') { FS = null; fade(toTown); toast(m.r ? 'The contest was stopped' : 'The show was stopped'); } }
};
const vote = (f, i, r) => { const l = FS.votes[i | 0]; if (l && FS.line[i | 0].id !== f) l.set(f, nums(r, 1, 5)); };

// the room panel
function roomDraw() { if ($('room')) $('room').outerHTML = roomHTML(); }
function roomHTML() {
  const all = [{ id: Net.id, n: Net.hello().n + ' (you)', ready: Net.ready }, ...Net.players.values()].sort((a, b) => a.id - b.id), set = all.length > 1 && all.every(p => p.ready), T = Net.host ? `<h3 style="margin:16px 0 8px">Theme</h3><div class="ch"><button data-net="theme" data-v="-1" aria-pressed="${pickTheme < 0}">Surprise us</button>${THEMES.map((t, i) => `<button data-net="theme" data-v="${i}" aria-pressed="${pickTheme === i}">${t.n}</button>`).join('')}</div>` : '';
  return `<div id="room"><div class="rank">${all.map(p => `<div class="${p.ready ? 'me' : ''}"><b>${p.id + 1}</b><span>${esc(p.n)}</span><span></span><span>${p.ready ? 'Ready' : 'Not ready'}</span></div>`).join('')}</div>
${Net.host ? `<div class="inv"><input type="text" id="ilink" readonly aria-label="Invite link" value="${esc(Net.url())}"><button class="${all.length > 1 ? '' : 'go'}" data-net="copy" id="icopy">${roomNote || 'Copy invite link'}</button></div>` : ''}${T}
<p style="margin:14px 0 0">${all.length < 2 ? 'Send the link to up to three friends. It opens straight into this town, and they need no account.' : set ? 'Everyone is ready. Any of you can start.' : 'When everyone is ready, any of you can start a show. It is free to enter. You all get the same theme and four minutes, and the outfit or the house that fits it best wins.'}</p>
<div class="row"><button class="${set ? '' : 'go'}" data-net="ready" aria-pressed="${!!Net.ready}">${Net.ready ? 'Not ready yet' : 'Ready to play'}</button><button class="${set ? 'go' : ''}" data-net="start" ${set ? '' : 'disabled'}>Start the show</button><button data-net="rooms" ${set ? '' : 'disabled'}>Decorating contest</button></div>${[...parties].map(([id, q]) => PT && PT.id === id || !Net.players.has(id) ? '' : `<div class="row"><button class="yel" data-party="go" data-v="${id}">Go to ${esc(palName(id))}’s party</button></div>`).join('')}</div>`;
}
function friendsMenu() {
  if (Net.on) return modal(`<h2>Your room, ${Net.code}</h2><label class="f">Your runway name<input type="text" id="nm" maxlength="14" value="${esc(S.name)}"></label>${roomHTML()}<div class="row"><button data-x>Back to the street</button><button data-net="leave">Leave the room</button></div>`);
  if (Net.ok) return modal(`<h2>Play with friends</h2><p>Walk around town together, then take on the same runway theme. One of you opens a room and sends the link, and up to three friends just open it. Nobody needs an account.</p><div class="row"><button class="go" data-net="open">Open a room</button></div><label class="f" style="margin-top:18px">Or join with a code<input type="text" id="jc" maxlength="8" autocomplete="off" placeholder="Room code"></label><div class="row"><button data-net="join">Join</button><button data-x>Not now</button></div>`);
  let h = ''; try { h = '#save=' + btoa(unescape(encodeURIComponent(JSON.stringify(S)))); } catch (e) { }
  modal(`<h2>Play with friends</h2><p>Playing together happens on the game’s own page, not inside Claude. This opens it in a new tab with a room ready, and you send the invite link from there.</p><p>Your look, clothes and money come with you the first time. After that, each place keeps its own save.</p><div class="row"><a class="btn go" href="${Net.HOME}?host=1${h}" target="_blank" rel="noopener">Open a room</a><button data-x>Not now</button></div>`);
}
const goRoom = () => { if (friendsMenu.after) { friendsMenu.after = false; friendsMenu(); } else if (Net.askRoom) { const c = Net.askRoom; Net.askRoom = ''; roomOpen(Net.join(c)); } else if (Net.askHost) { Net.askHost = false; roomOpen(Net.open()); } }, roomOpen = p => p.then(() => { if (Net.on) { sent.s = ''; friendsMenu(); } });
async function sendLink() {
  const u = Net.url(); let ok = false; if (navigator.share && touch) try { await navigator.share({ title: 'Strut Street', text: 'Meet me on the runway', url: u }); return; } catch (e) { if (e && e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(u); ok = true; } catch (e) { const f = $('ilink'); if (f) { f.focus(); f.select(); try { ok = document.execCommand('copy'); } catch (x) { } } }
  roomNote = ok ? 'Copied' : 'Select the link to copy it'; if ($('icopy')) $('icopy').textContent = roomNote; clearTimeout(sendLink.t); sendLink.t = setTimeout(() => { roomNote = ''; if ($('icopy')) $('icopy').textContent = 'Copy invite link'; }, 3000);
}
function netClick(a, v) {
  if (a === 'room') friendsMenu(); if (a === 'open') roomOpen(Net.open()); if (a === 'join') { const c = Net.cleanCode(v || ($('jc') && $('jc').value)); if (c) roomOpen(Net.join(c)); else if ($('jc')) $('jc').focus(); }
  if (a === 'copy') sendLink(); if (a === 'theme') { pickTheme = +v; roomDraw(); } if (a === 'ready') ready(!Net.ready); if (a === 'leave') { $('modal').hidden = true; Net.leave(); } if (a === 'start' || a === 'rooms') { const q = a === 'rooms' ? 1 : 0; if (Net.host) callShow(q); else Net.send({ k: 'start', r: q }); }
}
on('bFriends', friendsMenu); $('pals').onclick = () => { friendsMenu.after = true; $('play').click(); };

// a show together
function callShow(rooms) {
  if (!Net.host || FS || !Net.ready || !Net.players.size || [...Net.players.values()].some(p => !p.ready)) return;
  if (rooms) { let t; do t = Math.floor(Math.random() * DESIGNS.length); while (DESIGNS[t] === lastTheme); const m = { k: 'go', r: 1, th: t, ids: [0, ...Net.players.keys()] }; Net.send(m); roomCalled(m); play(directRooms(FS)); return; }
  let t = pickTheme; if (t < 0) do t = Math.floor(Math.random() * THEMES.length); while (THEMES[t] === lastTheme); const m = { k: 'go', th: t, ids: [0, ...Net.players.keys()] }; Net.send(m); showCalled(m); play(directShow(FS));
}
function showCalled(m) {
  endParty(); HM = null; if (m.r) return roomCalled(m);
  const th = THEMES[m.th | 0]; if (!th || !Array.isArray(m.ids)) return; if (mode === 'studio' && !brief) { strip(draft); S.look = copy(draft); save(); }
  cancel(); lastTheme = th; $('modal').hidden = true; const F = FS = { th, ids: m.ids.slice(0, 4).map(Number), looks: new Map(), walk: new Map(), out: new Set(), votes: [], line: null, step: -1, at: -1, done: -1, table: null, song: 0 }; ready(false); for (const p of Net.players.values()) p.ready = false;
  fade(() => { if (FS !== F) return; for (const d of extras) d.dispose(); extras = []; clearCoins(); act = null; walkCam = null; me.root.visible = true; $('lanes').hidden = true; cam.fov = 34; openStudio('dress', { theme: th, secs: 240, done: () => styled(F) }); toast(th.n); });
}
function styled(F) { if (FS !== F) return toTown(); brief = null; F.looks.set(Net.id, copy(S.look)); if (!Net.host) Net.send({ k: 'lk', look: S.look }); me.apply(S.look); mode = 'copy'; tab = 'body'; spin = 0; shift(0, 0); show('bar'); $('bar').style.left = ''; bar('You are ready', 'Waiting for your friends to finish styling'); me.play('hip', 6); }
function lineUp(line) { const F = FS; F.line = line.slice(0, 4).map(w => ({ id: w.id | 0, n: String(w.n).slice(0, 14), look: cleanLook(w.look) })); F.votes = F.line.map(() => new Map()); fade(() => { if (FS === F) { if (mode === 'studio') { strip(draft); S.look = copy(draft); save(); } brief = null; clockEnd = 0; play(friendShow(F)); } }); }
const absent = (F, id) => F.out.has(id) || id !== Net.id && !Net.players.has(id);
async function directShow(F) { // host only
  const t0 = time; await until(() => F.ids.every(i => F.looks.has(i) || absent(F, i)) || time > t0 + 262);
  const line = F.ids.filter(i => !absent(F, i)).map(i => ({ id: i, n: i ? palName(i) : Net.hello().n, look: F.looks.get(i) || (i ? Net.players.get(i).look : S.look) })), names = NAMES.slice().sort(() => Math.random() - .5);
  while (line.length < 4) line.push({ id: -1, n: names.pop(), look: randomLook(F.th, .55) }); line.sort((a, b) => (a.id < 0 ? 0 : 1) - (b.id < 0 ? 0 : 1) || Math.random() - .5);
  F.song = Snd.cur; Net.send({ k: 'run', line, song: F.song }); lineUp(line); await wait(2.4);
  for (let i = 0; i < 4; i++) {
    const w = F.line[i]; F.step = i; Net.send({ k: 'w', i }); await until(() => F.done >= i); const t = time;
    await until(() => (w.id < 0 || absent(F, w.id) || F.walk.has(w.id)) && F.ids.every(q => q === w.id || absent(F, q) || F.votes[i].has(q)) || time > t + 18); await wait(.6);
  }
  const table = F.line.map((w, i) => { const q = scoreLook(w.look, F.th), v = [...F.votes[i].values()], r = w.id < 0 ? .55 + Math.random() * .3 : F.walk.get(w.id) || 0, fans = v.length ? v.reduce((a, b) => a + b, 0) / v.length : 3; return { i, v: clamp(showScore(q, r) * .9 + fans * 2, 5, 100) }; }).sort((a, b) => b.v - a.v);
  Net.send({ k: 'end', table }); F.table = table;
}
async function friendShow(F) {
  mode = 'show'; go(stage); show(); setHud(false); shift(0, 0); $('bar').style.left = ''; cam.fov = 36; stage.userData.podium.visible = false; stage.userData.screen(F.th.n, 'Friends show', F.th.cs[0] === '#ffffff' ? [F.th.cs[1], F.th.cs[2], '#fff'] : F.th.cs);
  Snd.music('show'); if (Snd.cur !== F.song % TRACKS.length) Snd.song(F.song); me.pose = null; me.apply(S.look); me.root.visible = false; let mr = 0;
  for (const w of F.line) { if (w.id === Net.id) w.d = me; else { w.d = new Doll(w.look, { hi: !touch }); w.d.root.visible = false; stage.add(w.d.root); extras.push(w.d); } } toast('Friends show');
  for (let i = 0; i < F.line.length; i++) {
    const w = F.line[i], mine = w.id === Net.id; await until(() => F.step >= i); F.at = i; $('rate').hidden = true; w.d.root.visible = true; stage.userData.hype = .35;
    if (mine) {
      toast('Your turn!'); bar(w.n, 'Hit a pose when the rings meet. Mix them up.'); $('poses').innerHTML = POSEB.map(([k, n], j) => `<button data-p="${j}">${n}</button>`).join(''); drawPoseKeys(); $('poses').hidden = false; await strut(me, w.n, true); $('poses').hidden = true;
      mr = act.hits.reduce((a, h) => a + h.g, 0) / 3; act = null; F.walk.set(Net.id, mr); if (!Net.host) Net.send({ k: 'h', g: mr }); F.done = i; bar(w.n, 'Your friends are scoring you'); me.play('peace', 20);
    } else {
      bar(w.n, w.id < 0 ? 'A rival from the neighbourhood' : 'Your friend is on the runway'); await strut(w.d, w.n, false, w.id >= 0 && !absent(F, w.id)); act = null; F.done = i; w.d.play('peace', 20); let r = 0;
      const draw = () => { $('rate').innerHTML = `<b>Does ${esc(w.n)} fit ${F.th.n}?</b><div>${[1, 2, 3, 4, 5].map(j => `<button aria-label="${j} hearts" data-r="${j}">${heart(j <= r)}</button>`).join('')}</div>${r ? 'Waiting for the others' : ''}`; }; draw(); $('rate').hidden = false;
      $('rate').onclick = e => { const b = e.target.closest('button'); if (!b || r) return; r = +b.dataset.r; draw(); Snd.fx('good'); if (Net.host) vote(0, i, r); else Net.send({ k: 'rt', i, r }); };
    }
    await until(() => F.step > i || F.table); $('rate').hidden = true; w.d.root.visible = false;
  }
  const table = F.table.map(t => { const w = F.line[t.i | 0]; return w && { n: w.n, d: w.d, me: w.id === Net.id, m: scoreLook(w.look, F.th).theme, v: nums(t.v, 0, 100) }; }).filter(Boolean); if (table.length < 4 || new Set(table.map(t => t.d)).size < 4) return toTown();
  FS = null; await finale(table, FPRIZE, 1.3, F.th, scoreLook((F.line.find(w => w.id === Net.id) || S).look, F.th), mr, friendsMenu);
}
// Every frame: say where you are ten times a second, and glide everyone else along
function netFrame(dt) {
  if (!Net.on) return; const intown = mode === 'town' || mode === 'dash';
  if (Net.ready && !FS && !(intown || mode === 'studio' || mode === 'home' || mode === 'drive' || mode === 'inside' || mode === 'decor' || mode === 'shop')) ready(false);
  if ((sent.t += dt) > .1) { sent.t = 0; const m = { k: 'p', ...(PT ? { fl: FL } : {}), i: intown ? 1 : PT && (mode === 'inside' || mode === 'decor') ? 2 : 0, ...(PT ? { w: PT.id } : {}), ...(PT && P.sit ? { s: [P.sit.x, P.sit.y, P.sit.z, P.sit.a, P.sit.lie ? 2 : P.sit.keys ? 3 : 1].map(v => +v.toFixed(2)) } : {}), x: +P.x.toFixed(2), z: +P.z.toFixed(2), y: +P.y.toFixed(2), a: +(P.a % TAU).toFixed(2), v: +(me.speed || 0).toFixed(1), ...(S.home.pets[S.home.pal] ? { t: S.home.pets[S.home.pal].k, tc: S.home.pets[S.home.pal].c, ta: S.home.pets[S.home.pal].a } : {}) }, s = JSON.stringify(m); if (s !== sent.s || (sent.n = (sent.n || 0) + 1) > 20) { sent.s = s; sent.n = 0; Net.send(m); } const l = JSON.stringify(S.look) + S.name; if (l !== sent.l) { sent.l = l; Net.send({ k: 'l', look: S.look }); Net.send({ k: 'n', n: Net.hello().n }); } }
  for (const [id, p] of pals) {
    const vis = p.in === 1 && scene === town || p.in === 2 && scene === inside && !!PT && p.w === PT.id && p.fl === FL && mode !== 'tour'; if (vis && p.doll.root.parent !== scene) { scene.add(p.doll.root); p.x = p.tx; p.z = p.tz; } if (vis && p.pet && p.pet.root.parent !== scene) scene.add(p.pet.root); p.doll.root.visible = vis; if (p.pet) p.pet.root.visible = vis; if (!vis) { p.tag.hidden = true; continue; }
    const e = 1 - Math.exp(-dt * 11); p.x += (p.tx - p.x) * e; p.z += (p.tz - p.z) * e; p.y += (p.ty - p.y) * e; p.a = turn(p.a, p.ta, e); p.doll.air = p.y > .08; p.doll.root.position.set(p.x, p.y, p.z); p.doll.root.rotation.y = p.a + (p.doll.pose === 'twirl' ? p.doll.poseT * 7 : 0); sitPal(p); p.doll.update(dt, p.s ? 0 : p.v); if (p.pet) tagAlong(p.pet, p.x, p.z, p.a, dt);
    const v = V(p.x, 2.12 + p.y, p.z).project(cam), off = v.z > 1 || Math.abs(v.x) > 1.1 || !$('modal').hidden; p.tag.hidden = off; if (!off) p.tag.style.transform = `translate(-50%,-100%) translate(${((v.x + 1) / 2 * W).toFixed(1)}px,${((1 - v.y) / 2 * H).toFixed(1)}px)`;
  }
}
// Browsers stop drawing a hidden tab. A small timer keeps you in step with everyone else
try { let last = 0; const w = new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),50)']))); w.onmessage = () => { const n = performance.now(); if (Net.on && document.hidden && town) for (let d = Math.min(1, (n - last) / 1000); d > .001; d -= .05) step(Math.min(d, .05)); last = n; }; } catch (e) { }

/* ---------- the house on Maple Lane: a garage to fill, cars to drive and pets to look after ---------- */
let home = null, car = null; const live = { cars: [], pets: [], pal: null, key: '' }, hearts = [];
const ownSync = () => { OWN_HOME = S.home.own; if (home) home.userData.sale.visible = !S.home.own; };
const fund = () => { const k = clamp(S.money / HOUSE_PRICE); return `<p style="margin:14px 0 0"><b>House fund</b> ${cash(Math.min(S.money, HOUSE_PRICE))} of ${cash(HOUSE_PRICE)}</p><div class="fund"><i style="width:${k * 100}%"></i></div>`; };
function goHome(x = -6, z = 22, a = PI) {
  decOff(); endParty(); HM = null; P.swim = P.dive = P.ride = null; cancel(); if (!home) { home = buildHome(); home.environment = boot.out; grassPatch(home, touch ? 7000 : 26000, r => { const x = -26 + r() * 52, z = -24 + r() * 54; return HBLOCKS.some(b => b.hw ? holds(b, x, z, .1) : Math.hypot(x - b.x, z - b.z) < b.r) || x > 2.4 && x < 16.6 && z > 5 || x > -7.4 && x < -4.6 && z > 5 || x > -5.4 && x < 3.4 && z > 17.6 && z < 20 || x > -14.6 && x < 2.2 && z > -10 && z < 0 || x > -18.2 && x < -5.8 && z > -20.6 && z < -11.4 || Math.hypot(x - POND.x, z - POND.z) < POND.r + .6 ? null : [x, z]; }, .16); } for (const d of extras) d.dispose(); extras = []; act = null; mode = 'home'; solid = HBLOCKS; yard = [47.5, 41.5]; car = null; Snd.engine(false); Object.assign(P, { x, z, a, y: 0, vy: 0, home: true }); me.air = false; me.root.visible = true; me.root.scale.setScalar(1); orbit.a = a + PI; orbit.p = .2;
  grab(); go(home); me.pose = null; me.apply(S.look); shift(0, 0); cam.fov = 46; cam.updateProjectionMatrix(); $('bar').style.left = ''; show('emotes'); Snd.music('home'); hud(); setHud(true); live.key = ''; ownSync(); homeSync(); buddySync();
}
// put the owned cars in their bays and the pets in the yard
function homeSync() {
  if (!home || scene !== home) return; const key = JSON.stringify([S.home.cars, S.home.pets.map(p => [p.k, p.c, p.a]), S.home.pal]); if (key === live.key) return; live.key = key;
  for (const c of live.cars) if (c) { home.remove(c.root); c.root.traverse(m => m.geometry && m.geometry.dispose()); } for (const p of live.pets) p.m.dispose(); while (HBLOCKS.length && HBLOCKS[HBLOCKS.length - 1].car) HBLOCKS.pop();
  live.cars = S.home.cars.map((c, i) => { if (!c) return null; const m = makeCar(c.k, c.c); park(m, i); home.add(m.root); return m; });
  live.pets = S.home.pets.map((p, i) => ({ i, m: makePet(p.k, p.c, p.a), x: lerp(PEN.x0 + 2, PEN.x1 - 3, Math.random()), z: lerp(-23, -18, Math.random()), a: Math.random() * TAU, rest: Math.random() * 3, tx: 10, tz: -20 })).filter(p => p.i !== S.home.pal || (p.m.dispose(), false)); for (const p of live.pets) home.add(p.m.root); parked();
}
const park = (m, i) => { m.root.position.set(BAYS[i], 0, 5.1 - m.s.L / 2); m.root.rotation.y = 0; m.body.rotation.set(0, 0, 0); m.wheels.forEach(w => w.st.rotation.y = 0); };
function parked() { while (HBLOCKS.length && HBLOCKS[HBLOCKS.length - 1].car) HBLOCKS.pop(); live.cars.forEach((m, i) => { if (m && !(car && car.i === i)) HBLOCKS.push({ x: BAYS[i], z: m.root.position.z, c: 1, s: 0, hw: m.s.W / 2 + .1, hd: m.s.L / 2 + .1, car: 1, low: 1 }); }); }
// the pet who comes along follows you at home and in town
function buddySync() { const p = S.home.pets[S.home.pal], key = p ? p.k + p.c + JSON.stringify(p.a || 0) : ''; if (live.palKey !== key) { if (live.pal) live.pal.dispose(); live.palKey = key; live.pal = p ? makePet(p.k, p.c, p.a) : null; if (live.pal && live.pal.bubble) live.pal.bubble.visible = true; } if (live.pal) { scene.add(live.pal.root); live.pal.root.position.set(P.x - Math.sin(P.a) * 1.4, 0, P.z - Math.cos(P.a) * 1.4); } }
function palPet(q, k, c, acc) { acc = cleanPA(acc); const ok = typeof k === 'string' && Object.prototype.hasOwnProperty.call(PETS, k), key = ok ? k + c + JSON.stringify(acc || 0) : ''; if (q.petKey === key) return; if (q.pet) q.pet.dispose(); q.petKey = key; q.pet = ok ? makePet(k, /^#[0-9a-f]{6}$/i.test(c) ? c : null, acc) : null; if (q.pet) { if (q.pet.bubble) q.pet.bubble.visible = true; town.add(q.pet.root); q.pet.root.position.set(q.tx, 0, q.tz); } }
function tagAlong(m, x, z, a, dt) {
  const r = m.root, tx = x - Math.sin(a) * 1.3 + Math.cos(a) * .7, tz = z - Math.cos(a) * 1.3 - Math.sin(a) * .7, dx = tx - r.position.x, dz = tz - r.position.z, d = Math.hypot(dx, dz); if (d > 12) { r.position.set(tx, 0, tz); return m.update(dt, 0); }
  const v = d < .35 || inPool(r.position.x + dx / d * .5, r.position.z + dz / d * .5) && !m.bubble ? 0 : Math.min(7, d * 3); if (v) { r.rotation.y = turn(r.rotation.y, Math.atan2(dx, dz), 1 - Math.exp(-dt * 9)); r.position.x += dx / d * v * dt; r.position.z += dz / d * v * dt; } else r.rotation.y = turn(r.rotation.y, Math.atan2(x - r.position.x, z - r.position.z), 1 - Math.exp(-dt * 3)); m.update(dt, v);
}
function burst(x, y, z, n = 7) { // floating hearts
  if (!burst.m) burst.m = new THREE.SpriteMaterial({ transparent: true, depthWrite: false, map: canvasTex(64, 64, q => { q.fillStyle = '#e3372e'; q.beginPath(); q.moveTo(32, 56); q.bezierCurveTo(-6, 28, 12, 2, 32, 20); q.bezierCurveTo(52, 2, 70, 28, 32, 56); q.fill(); }, false) });
  for (let i = 0; i < n; i++) { const s = new THREE.Sprite(burst.m); s.position.set(x + (Math.random() - .5) * .7, y + Math.random() * .3, z + (Math.random() - .5) * .7); s.scale.setScalar(.16 + Math.random() * .14); scene.add(s); hearts.push({ s, t: 0, v: .7 + Math.random() * .7, w: Math.random() * 6 }); }
}
const petPet = (m, i) => { wellUp({ fun: 5 }); me.play('clap', 1.1); m.joy = 1.6; burst(m.root.position.x, m.tall * 1.3 + .2, m.root.position.z); Snd.fx('pet'); toast(PETS[S.home.pets[i].k].say + '!'); };
function homeFrame(dt) {
  for (const h of hearts.slice()) { h.t += dt; h.s.position.y += h.v * dt; h.s.position.x += Math.sin(h.t * 5 + h.w) * dt * .25; if (h.t > 1.5) { h.s.parent && h.s.parent.remove(h.s); hearts.splice(hearts.indexOf(h), 1); } }
  if (live.pal && (scene === town || scene === home || scene === inside || scene === shopS)) { live.pal.root.visible = mode !== 'drive' && mode !== 'title' && mode !== 'decor'; tagAlong(live.pal, P.x, P.z, P.a, dt); }
  for (const q of drops.slice()) { q.vy -= 9 * dt; q.s.position.x += q.vx * dt; q.s.position.y += q.vy * dt; q.s.position.z += q.vz * dt; if (q.s.position.y < 0) { if (q.s.parent) q.s.parent.remove(q.s); drops.splice(drops.indexOf(q), 1); } }
  if (scene === inside && inside) insideFrame(dt); if (scene !== home) return;
  { const f = home.userData.float, t = time * .16; home.userData.pool.tick(time, dt); f.position.set(-12 + Math.cos(t) * 2.6, .14 + .02 * Math.sin(time * 1.7), -16 + Math.sin(t * 1.7) * 1.5); f.rotation.y = t * 1.3; }
  for (const p of live.pets) {
    if (PETS[S.home.pets[p.i].k].swim) { // laps of the pond, coming over to say hello
      const by = mode === 'home' && Math.hypot(P.x - POND.x, P.z - POND.z) < POND.r + 1.6, wx = p.tx - p.x, wz = p.tz - p.z, w = Math.hypot(wx, wz); let v = .55; if (!p.wet || w < .2) { p.wet = 1; const a = Math.random() * TAU, r = Math.random() * 1.25; p.tx = POND.x + Math.cos(a) * r; p.tz = POND.z + Math.sin(a) * r; if (Math.hypot(p.x - POND.x, p.z - POND.z) > 1.5) { p.x = POND.x; p.z = POND.z; } }
      if (by) { const a = Math.atan2(P.x - POND.x, P.z - POND.z); p.tx = POND.x + Math.sin(a) * 1.45; p.tz = POND.z + Math.cos(a) * 1.45; if (w < .25) { v = 0; p.a = turn(p.a, a, dt * 4); } }
      if (v) { p.a = turn(p.a, Math.atan2(wx, wz), dt * 3); const g = Math.min(v * dt, w); p.x += wx / (w || 1) * g; p.z += wz / (w || 1) * g; } p.m.root.position.set(p.x, .07 + .02 * Math.sin(time * 2), p.z); p.m.root.rotation.y = p.a; p.m.update(dt, .5); continue;
    }
    const near = mode === 'home' && Math.hypot(P.x - p.x, P.z - p.z) < 2.4, dx = p.tx - p.x, dz = p.tz - p.z, d = Math.hypot(dx, dz), big = p.m.size > .6; let v = 0;
    if (near) p.a = turn(p.a, Math.atan2(P.x - p.x, P.z - p.z), dt * 5); else if (p.rest > 0) p.rest -= dt; else if (d < .4) { p.rest = 1 + Math.random() * 4; p.tx = lerp(PEN.x0 + 1.3, PEN.x1 - 1.3, Math.random()); p.tz = lerp(PEN.z0 + 1.5, PEN.z1 - 1.3, Math.random()); }
    else { v = big ? 1.3 : .95; p.a = turn(p.a, Math.atan2(dx, dz), dt * 3); const ox = p.x, oz = p.z; p.x += Math.sin(p.a) * v * dt; p.z += Math.cos(p.a) * v * dt; const w = Math.hypot(p.x - POND.x, p.z - POND.z), m = POND.r + p.m.size * .6; if (w < m && S.home.pets[p.i].k !== 'duck') { p.x = POND.x + (p.x - POND.x) / w * m; p.z = POND.z + (p.z - POND.z) / w * m; } p.x = clamp(p.x, PEN.x0 + .9, PEN.x1 - .9); p.z = clamp(p.z, PEN.z0 + .9, PEN.z1 - .9); if (p.x > 15.8 && p.z < -21) p.z = -21; if (Math.hypot(p.x - ox, p.z - oz) < v * dt * .4) p.rest = .5, p.tx = 10, p.tz = -18; }
    p.m.root.position.set(p.x, 0, p.z); p.m.root.rotation.y = p.a; p.m.update(dt, v);
  }
}
// what you can do from where you stand at home
const SPOTS = [
  { id: 'exit', x: -6, z: 26, r: 1.8, act: 'Back to town', vb: 'Go', go: () => fade(toTown) },
  { id: 'sale', x: -10.6, z: 19.6, r: 2.8, act: 'Buy this house', vb: 'Buy', no: true, go: () => saleMenu() },
  { id: 'door', x: -6, z: 7.6, r: 1.7, get act() { return S.home.own ? 'Go inside' : 'Buy this house'; }, vb: 'Go in', go: () => S.home.own ? fade(() => goInside()) : saleMenu() },
  ...BAYS.map((x, i) => ({ id: 'bay' + i, x, z: 7.2, r: 1.9, vb: 'Look', get act() { const c = S.home.cars[i]; return !S.home.own ? 'A three-car garage' : c ? 'Your ' + CARS[c.k].n.toLowerCase() : 'Choose a car for bay ' + (i + 1); }, go: () => S.home.own ? carMenu(i) : saleMenu() })),
  { id: 'board', x: -18.9, z: -16, r: 1.3, act: 'Dive in', vb: 'Dive', go: () => { P.dive = { t: 0 }; me.pose = null; Snd.fx('tap'); } },
  { id: 'pets', x: 2.4, z: -15.5, r: 2, vb: 'Look', get act() { return S.home.own ? 'Your pets' : 'A yard for pets'; }, go: () => S.home.own ? petMenu() : saleMenu() }
];
function homeSpot() {
  if (P.dive) return null; if (P.ride) return { id: 'off', act: 'Hop off', vb: 'Hop off', go: () => { P.ride.t = 1; P.ride = null; me.pose = null; me.root.rotation.set(0, P.a, 0); P.z = clamp(P.z + 1.1, POOL.z0 + .4, POOL.z1 - .4); } }; if (P.swim) { const f = home.userData.float; return Math.hypot(P.x - f.position.x, P.z - f.position.z) < 1.9 ? { id: 'float', act: 'Relax on the float', vb: 'Float', go: () => { P.swim = null; P.ride = { t: 0 }; Snd.fx('good'); } } : null; }
  let b = null, s = 9; for (const q of SPOTS) { if (q.no && S.home.own) continue; const d = Math.hypot(P.x - q.x, P.z - q.z); if (d < q.r && d < s) { s = d; b = q; } } if (b) return b;
  const m = live.pets.map(p => [Math.hypot(P.x - p.x, P.z - p.z), p]).filter(p => p[0] < (PETS[S.home.pets[p[1].i].k].swim ? 2.6 : 1.7)).sort((a, b) => a[0] - b[0])[0]; if (m && m[1].m.joy <= 0) return { id: 'pet' + m[1].i, act: 'Pet ' + S.home.pets[m[1].i].n, vb: 'Pet', go: () => petPet(m[1].m, m[1].i) }; return null;
}
// product photos of cars and pets
function snap(key, make, y, span, a) {
  if (cache[key]) return cache[key]; const m = make(), hid = thumbs.children.filter(o => o.visible && !o.isLight); hid.forEach(o => o.visible = false); m.root.rotation.y = a; if (m.update) m.update(.01, 0); thumbs.add(m.root); const c = new THREE.PerspectiveCamera(20, 220 / 150, .1, 60), d = span / 2 / Math.tan(PI / 18) / (220 / 150); c.position.set(0, y + d * .16, d); c.lookAt(0, y, 0);
  const pr = R.getPixelRatio(), hw = R.domElement; R.setScissorTest(true); R.setViewport(0, 0, 220, 150); R.setScissor(0, 0, 220, 150); R.render(thumbs, c); const o = document.createElement('canvas'); o.width = 220; o.height = 150; o.getContext('2d').drawImage(hw, 0, hw.height - 150 * pr, 220 * pr, 150 * pr, 0, 0, 220, 150); R.setScissorTest(false); R.setViewport(0, 0, W, H);
  thumbs.remove(m.root); hid.forEach(o => o.visible = true); m.root.traverse(q => q.geometry && q.geometry.dispose()); return cache[key] = o;
}
const carPic = (k, c) => snap('car' + k + c, () => makeCar(k, c), .7, k === 'limo' ? 6.6 : 5.2, 2.45 - PI / 2), petPic = (k, c, a) => snap('pet' + k + c + JSON.stringify(a || 0), () => makePet(k, c, a), (PETS[k].price > 2000 ? .85 : PETS[k].swim ? .24 : .42) + (a ? .07 : 0), (PETS[k].price > 2000 ? 3.1 : PETS[k].swim ? 1.25 : 1.7) * (a ? 1.22 : 1), .6);
const pics = () => $('card').querySelectorAll('canvas[data-pic]').forEach(c => { const [t, k, q] = c.dataset.pic.split(':'); c.getContext('2d').drawImage(t === 'car' ? carPic(k, q) : petPic(k, q, c.dataset.pa ? JSON.parse(c.dataset.pa) : null), 0, 0); });
const pic = (t, k, c, a) => `<canvas width="220" height="150" data-pic="${t}:${k}:${c}" ${a ? `data-pa='${JSON.stringify(a)}'` : ''}></canvas>`, short = p => S.money < p ? `<small>${cash(p)}</small>Need ${cash(p - S.money)} more` : `<small>${cash(p)}</small>`;
function saleMenu() { const ok = S.money >= HOUSE_PRICE; modal(`<h2>12 Maple Lane</h2><p>A house of your own, with rooms to decorate, a closet, a pool, a garage for three cars and a fenced yard for up to ${PEN_MAX} pets. There is a loop road outside for a drive.</p>${fund()}<p>${ok ? 'You have enough. It is yours if you want it.' : `Earn ${cash(HOUSE_PRICE - S.money)} more in shows and games, and it is yours.`}</p><div class="row">${ok ? `<button class="go" data-home="buy">Buy it for ${cash(HOUSE_PRICE)}</button>` : ''}<button ${ok ? '' : 'class="go"'} data-x>${ok ? 'Not yet' : 'Keep looking around'}</button></div>`); }
function carMenu(i) {
  const c = S.home.cars[i];
  if (c) modal(`<h2>${CARS[c.k].n}</h2><div class="it car" style="cursor:default;padding:0">${pic('car', c.k, c.c)}</div><h3 style="margin:14px 0 8px">Paint, free</h3><div class="sw">${COLORS.map(q => `<button style="background:${q}" aria-label="Colour ${q}" aria-pressed="${q === c.c}" data-home="paint" data-v="${i}:${q}"></button>`).join('')}</div><div class="row"><button class="go" data-home="drive" data-v="${i}">Drive it</button><button data-home="sell" data-v="${i}">Sell for ${cash(CARS[c.k].price / 2)}</button><button data-x>Close</button></div>`);
  else modal(`<h2>Choose a car for bay ${i + 1}</h2><p>You have ${cash(S.money)}. Your garage holds ${GARAGE}.</p><div class="grid">${Object.entries(CARS).map(([k, q]) => `<button class="it car" data-home="car" data-v="${i}:${k}" ${S.money < q.price ? 'disabled' : ''}>${pic('car', k, q.c)}<b>${q.n}</b>${q.d}${short(q.price)}</button>`).join('')}</div><div class="row"><button data-x>Not now</button></div>`, true); pics();
}
function petMenu() {
  const H = S.home; modal(`<h2>Your pets</h2><p>${H.pets.length ? 'One of them can come along with you, even into town.' : 'The yard is empty. Who would you like to bring home?'}</p>${H.pets.map((p, i) => `<div class="petrow">${pic('pet', p.k, p.c, p.a)}<div><input type="text" maxlength="14" aria-label="Name" data-pet="${i}" value="${esc(p.n)}"><div class="ch"><button data-home="pal" data-v="${i}" aria-pressed="${H.pal === i}">${H.pal === i ? 'Coming with you' : 'Bring along'}</button><button data-home="coat" data-v="${i}">Change colour</button><button class="yel" data-home="dress" data-v="${i}">Dress up</button></div></div></div>`).join('')}<h3 style="margin:18px 0 8px">Adopt ${H.pets.length ? 'another' : 'a pet'}</h3>${H.pets.length >= PEN_MAX ? '<p>Your yard is full.</p>' : `<div class="grid">${Object.entries(PETS).map(([k, q]) => `<button class="it pet" data-home="adopt" data-v="${k}" ${S.money < q.price ? 'disabled' : ''}>${pic('pet', k, q.c)}<b>${q.n}</b>${short(q.price)}</button>`).join('')}</div>`}<div class="row"><button class="go" data-x>Done</button></div>`, true); pics();
}
$('card').addEventListener('input', e => { const i = e.target.dataset && e.target.dataset.pet; if (i !== undefined && S.home.pets[i]) { S.home.pets[i].n = e.target.value.trim().slice(0, 14) || PETS[S.home.pets[i].k].n; save(); } });
// pet outfits: buy a thing once, then any pet can wear it
let paColour = {};
function petDress(i) {
  const p = S.home.pets[i]; if (!p) return; const own = k => S.home.pacc.includes(k), worn = p.a || {};
  modal(`<h2>Dress up ${esc(p.n)}</h2><div class="petrow">${pic('pet', p.k, p.c, p.a)}<div><p>Buy something once and all your pets can wear it.</p></div></div>${Object.entries(PASLOT).map(([s, n]) => `<h3 style="margin:16px 0 8px">${n}</h3><div class="grid">${Object.entries(PETACC).filter(([, d]) => d.s === s).map(([k, d]) => `<button class="it pet" data-home="wearpa" data-v="${i}:${k}" aria-pressed="${!!worn[s] && worn[s].k === k}" ${!own(k) && S.money < d.price ? 'disabled' : ''}>${pic('pet', p.k, p.c, { [s]: { k, c: d.c } })}<b>${d.n}</b><small class="${own(k) ? 'own' : ''}">${own(k) ? 'Yours' : cash(d.price)}</small></button>`).join('')}</div>${worn[s] ? sw(COLORS, worn[s].c, 'pc:' + i + ':' + s).replace(/data-a="([^"]+)" data-v="([^"]+)"/g, (m, a, c) => `data-home="papaint" data-v="${a.slice(3)}:${c}"`) : ''}`).join('')}<div class="row"><button data-home="petback" class="go">Done</button></div>`, true); pics();
}
function homeClick(a, v, b) {
  const H = S.home, [i, q] = String(v || '').split(':'), keep = f => { const y = $('card').scrollTop; f(); $('card').scrollTop = y; };
  if (a.startsWith('in-')) return insideClick(a.slice(3), v);
  if (a === 'buy' && !H.own && S.money >= HOUSE_PRICE) { H.own = true; pay(-HOUSE_PRICE, true); ownSync(); $('modal').hidden = true; Snd.fx('win'); Snd.fx('cheer'); toast('Welcome home!'); me.play('cheer', 4); for (let k = 0; k < 4; k++) burst(P.x + (Math.random() - .5) * 4, 1.6 + k * .4, P.z + (Math.random() - .5) * 4, 9); }
  if (!H.own) return;
  if (a === 'car' && CARS[q] && !H.cars[i] && S.money >= CARS[q].price) { H.cars[i] = { k: q, c: CARS[q].c }; pay(-CARS[q].price); homeSync(); toast('It’s yours!'); burst(BAYS[i], 2, 6, 12); carMenu(+i); }
  if (a === 'paint' && H.cars[i]) { H.cars[i].c = q; save(); homeSync(); Snd.fx('wear'); keep(() => carMenu(+i)); }
  if (a === 'sell' && H.cars[i]) { if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Really sell it?'; return; } const p = CARS[H.cars[i].k].price / 2; H.cars[i] = null; pay(p); homeSync(); carMenu(+i); }
  if (a === 'drive' && H.cars[i]) { $('modal').hidden = true; fade(() => getIn(+i)); }
  if (a === 'adopt' && PETS[v] && H.pets.length < PEN_MAX && S.money >= PETS[v].price) { H.pets.push({ k: v, c: PETS[v].c, n: PETS[v].n }); pay(-PETS[v].price); homeSync(); Snd.fx('pet'); toast(PETS[v].say + '!'); keep(petMenu); }
  if (a === 'pal' && H.pets[i]) { H.pal = H.pal === +i ? -1 : +i; save(); homeSync(); buddySync(); keep(petMenu); }
  if (a === 'dress') petDress(+i); if (a === 'petback') petMenu();
  if (a === 'wearpa' && H.pets[i] && PETACC[q]) { const p = H.pets[i], d = PETACC[q], n = Object.assign({}, p.a); if (!H.pacc.includes(q)) { if (S.money < d.price) return; H.pacc.push(q); pay(-d.price); n[d.s] = { k: q, c: d.c }; } else if (n[d.s] && n[d.s].k === q) delete n[d.s]; else n[d.s] = { k: q, c: d.c }; p.a = cleanPA(n); if (!p.a) delete p.a; save(); homeSync(); buddySync(); Snd.fx('pet'); keep(() => petDress(+i)); }
  if (a === 'papaint') { const [pi, s, c] = v.split(':'), p = H.pets[pi]; if (p && p.a && p.a[s]) { p.a[s].c = c; save(); homeSync(); buddySync(); Snd.fx('wear'); keep(() => petDress(+pi)); } }
  if (a === 'coat' && H.pets[i]) { const p = H.pets[i], l = PETC.includes(PETS[p.k].c) ? PETC : [PETS[p.k].c, ...PETC]; p.c = l[(l.indexOf(p.c) + 1) % l.length]; save(); homeSync(); buddySync(); Snd.fx('wear'); keep(petMenu); }
}

// driving: throttle, brakes and grip, with the wheels steering the front
function getIn(i) {
  const m = live.cars[i]; if (!m) return; car = { m, i, x: m.root.position.x, z: m.root.position.z, a: 0, v: 0, st: 0, t: 0 }; parked(); mode = 'drive'; show(); Snd.engine(true); Snd.fx('good'); orbit.d = Math.max(orbit.d, 6.5); followCam.d = 8; car.cam = 0; nearP = OUT; $('near').hidden = false; $('near').dataset.p = '';
  me.pose = null; me.air = false; P.y = 0; me.root.visible = !!m.s.open; if (!m.s.open) toast(m.s.n);
}
const OUT = { id: 'out', act: 'Get out', go: () => getOut() };
function getOut() { if (!car) return; const c = car; Snd.fx('tap'); Snd.engine(false); fade(() => { if (car !== c) return; const i = c.i; park(c.m, i); car = null; goHome(BAYS[i], 9.6, PI); }); }
function drive(dt) {
  const c = car, s = c.m.s, busy = !$('modal').hidden, up = keys.KeyW || keys.ArrowUp, dn = keys.KeyS || keys.ArrowDown, gas = busy ? 0 : Math.max(up ? 1 : 0, pad.gas || 0), brake = !busy && (dn || pad.brake), turnIn = busy ? 0 : clamp((keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0) + pad.x, -1, 1);
  const X = Math.abs(c.x), Z = Math.abs(c.z), onRoad = X > 36.7 || Z > 30.7 || c.x > 2.6 && c.x < 16.4 && c.z > 0, top = onRoad ? s.top : s.top * .45;
  c.v += gas * s.pull * dt * (1 - clamp(c.v / top, 0, 1)); if (brake) c.v -= (c.v > .2 ? 17 : s.pull * .6) * dt; c.v -= c.v * (onRoad ? .22 : .9) * dt; if (!gas && !brake && Math.abs(c.v) < .15) c.v = 0; c.v = clamp(c.v, -6, s.top); if (c.v > top) c.v -= (c.v - top) * 2 * dt;
  c.st = lerp(c.st, turnIn * lerp(.6, .16, clamp(c.v / 26)), 1 - Math.exp(-dt * 7)); const yaw = c.v / (s.L * .62) * Math.tan(c.st); c.a -= clamp(yaw, -2.4, 2.4) * dt;
  c.x += Math.sin(c.a) * c.v * dt; c.z += Math.cos(c.a) * c.v * dt; let bumped = 0;
  for (const e of [s.L / 2 - .9, 0, -s.L / 2 + .9]) { const o = { x: c.x + Math.sin(c.a) * e, z: c.z + Math.cos(c.a) * e }, ox = o.x, oz = o.z; collide(o, .95); const dx = o.x - ox, dz = o.z - oz, d = Math.hypot(dx, dz); if (d > .001) { c.x += dx; c.z += dz; bumped = Math.max(bumped, Math.abs((dx * Math.sin(c.a) + dz * Math.cos(c.a)) / d)); } }
  if (bumped) { if (Math.abs(c.v) > 4 && bumped > .5) { Snd.hit(Snd.ctx ? Snd.ctx.currentTime : 0, .18, 300, .8, .5, Snd.out); c.v *= -.25; } else c.v *= 1 - bumped * .25; }
  const m = c.m; m.root.position.set(c.x, 0, c.z); m.root.rotation.y = c.a; for (const w of m.wheels) { w.sp.rotation.x += c.v / s.wr * dt; if (w.f) w.st.rotation.y = -c.st; } c.lean = lerp(c.lean || 0, clamp(yaw * c.v * .006, -.07, .07), 1 - Math.exp(-dt * 5)); c.dip = lerp(c.dip || 0, brake && c.v > 1 ? .035 : gas && c.v < top * .8 ? -.022 : 0, 1 - Math.exp(-dt * 5)); m.body.rotation.z = -c.lean; m.body.rotation.x = c.dip;
  P.x = c.x; P.z = c.z; P.a = c.a;
  if (s.open) { const sx = .38, sz = -.28; me.root.position.set(c.x + Math.cos(c.a) * sx + Math.sin(c.a) * sz, m.seatY + .03, c.z - Math.sin(c.a) * sx + Math.cos(c.a) * sz); me.root.rotation.y = c.a; if (me.pose !== 'drive') me.play('drive', 1e9); me.update(dt, 0); }
  Snd.rev(clamp(Math.abs(c.v) / s.top), gas, s.wr > .4 ? .8 : s.top > 30 ? 1.25 : 1);
  // chase camera
  const d = (orbit.d + s.L * .55) * (H > W ? 1.35 : 1), e = 1 - Math.exp(-dt * (c.cam ? 5 : 1000)), back = c.v < -1 ? PI : 0; c.cam = c.cam === 0 ? c.a : turn(c.cam, c.a + back * 0, e) || 1e-6; let q = d; for (let k = 2; k < d; k += .4) if (inBlock(c.x - Math.sin(c.cam) * k, c.z - Math.cos(c.cam) * k)) { q = Math.max(2.4, k - .5); break; } c.d = c.d === undefined || q < c.d ? q : lerp(c.d, q, 1 - Math.exp(-dt * 3));
  cam.position.set(c.x - Math.sin(c.cam) * c.d, 1.1 + c.d * .24, c.z - Math.cos(c.cam) * c.d); cam.lookAt(c.x + Math.sin(c.cam) * 2, 1.15, c.z + Math.cos(c.cam) * 2);
  const u = home.userData.sun; u.target.position.set(c.x, 0, c.z); u.position.set(c.x + 13, 24, c.z + 15);
  $('near').hidden = busy || touch && !pad.on; nearP = OUT; if ($('near').dataset.p !== 'out') { $('near').dataset.p = 'out'; $('near').innerHTML = `<kbd>${pad.on || touch ? '○' : 'E'}</kbd>Get out`; }
  if ((c.t -= dt) < 0) { c.t = .15; if (!busy) { $('bar').hidden = false; $('bar').innerHTML = `<span class="spd">${Math.round(Math.abs(c.v) * 2.237)}</span> mph`; } }
}

/* ---------- inside the house ---------- */
let inside = null, FL = 0; const IN = [null, null], IBLOCKS = [], RAY = new THREE.Raycaster(), dec = { g: new Map(), held: null, sel: -1, undo: [], snap: true, tab: 'living', room: false, a: 0, p: 1.02, d: 1, tx: 0, tz: 0, cx: 0, cz: 0, froom: 'living', queue: [] };
// Whose house is on screen: yours, a friend's while you visit, or a contest house with its own budget
let HM = null, PT = null; const hs = () => HM ? HM.home : S.home, who = () => HM || { wins: S.wins + S.rooms, snaps: S.snaps }, contest = () => HM && HM.kind === 'contest';
const purse = () => contest() ? HM.cash : S.money, spend = n => { if (contest()) { HM.cash += n; Snd.fx('buy'); } else pay(n); }, worth = p => contest() ? p : p / 2;
const anyFloor = () => hs().items.filter(q => q.p), placed = () => hs().items.filter(q => q.p && (q.f | 0) === FL), rec = i => hs().items.find(q => q.i === i), solidItem = d => d.how === 'floor' && d.k !== 'mannequin' || d.k === 'mannequin';
function useFloor(f) { // put one floor of the house on screen
  if (inside && FL !== f) { if (dec.held) letGo(); for (const i of [...dec.g.keys()]) dropItem(i); dec.sel = -1; } FL = f;
  if (!IN[f]) { const s = IN[f] = buildInside(f); s.environment = boot.env; s.userData.sides.forEach(g => g.traverse(m => { m.castShadow = false; })); s.userData.shaft.traverse(m => { m.castShadow = false; }); } inside = IN[f]; partyLight(!!PT);
}
function clearStairs() { // the stairs are newer than some houses: anything standing where they go waits in storage
  const l = S.home.items.filter(q => { if (!q.p || q.f) return false; const d = DECOR[q.k]; return d.how === 'wall' ? q.s === 0 && q.x + d.w / 2 > 1.65 && q.x - d.w / 2 < 2.95 : d.how === 'ceil' ? holds(STAIR, q.x, q.z, .3) : hitBox(foot2(q), STAIR); }); if (!l.length) return;
  for (const q of l) { if (DECOR[q.k].surf) for (const o of S.home.items) if (o.p && !o.f && o.y > 0 && DECOR[o.k].how === 'top' && holds(foot2(q), o.x, o.z)) o.p = 0; q.p = 0; } save(); setTimeout(() => toast(l.length === 1 ? 'Stairs added! 1 thing is in storage' : `Stairs added! ${l.length} things are in storage`), 900);
}
function takeStairs(up) { P.climb = { t: 0, up }; getUp(); me.pose = null; Snd.fx('tap'); }
function goInside(x = 0, z = 4.7, a = PI, f = 0) {
  decOff(); if (!FS) cancel(); useFloor(f); P.climb = null; if (!HM) clearStairs(); for (const d of extras) d.dispose(); extras = []; act = null; car = null; Snd.engine(false);
  if (!HM && !S.home.gift) { S.home.gift = true; giveItem('rugr', 0, 1.2); giveItem('plant', 8.4, -.1); save(); setTimeout(() => toast('Make it yours!'), 700); }
  mode = 'inside'; solid = IBLOCKS; yard = [8.72, 6.22]; Object.assign(P, { x, z, a, y: 0, vy: 0, home: true, sit: null }); me.air = false; me.root.visible = true; me.root.rotation.set(0, a, 0); orbit.a = a + PI; orbit.p = .2; orbit.d = 3.6;
  grab(); go(inside); me.pose = null; me.apply(S.look); shift(0, 0); cam.fov = 52; cam.near = .25; cam.updateProjectionMatrix(); $('bar').style.left = ''; show('emotes'); hud(); setHud(true); syncInside(); buddySync(); const p = anyFloor().find(q => q.k === 'record'); Snd.disc = p ? hs().rec : -1; if (p && hs().rec >= 0 && Snd.cur !== hs().rec) Snd.song(hs().rec); Snd.music('inside');
}
const newId = () => hs().items.reduce((a, q) => Math.max(a, q.i), -1) + 1;
function giveItem(k, x, z) { const t = { i: newId(), k, p: 1, x, z, y: 0, r: 0, s: 0, c: DECOR[k].c }; hs().items.push(t); return t; }

/* the parts of an item that change: trophies, photos, swimmers, clothes, flames */
const bedPets = () => { const l = hs().pets.map((p, i) => ({ p, i })).filter(q => q.i !== hs().pal && !PETS[q.p.k].swim && PETS[q.p.k].price < 2000), m = new Map(); anyFloor().filter(q => q.k === 'petbed').forEach((q, i) => l[i] && m.set(q.i, l[i])); return m; };
const axo = () => hs().pets.find(p => PETS[p.k].swim);
function stateKey(q) { const k = q.k; return k + q.c + (k === 'trophy' ? who().wins : k === 'photos' ? JSON.stringify(who().snaps) : k === 'mannequin' ? JSON.stringify(q.l || 0) : k === 'tank' ? JSON.stringify(axo() || 0) : k === 'petbed' ? JSON.stringify((bedPets().get(q.i) || {}).p || 0) : ''); }
const lookPic = l => snap('look' + JSON.stringify(l), () => { const d = new Doll(l); d.play('hip', 9); return { root: d.root, update: () => { d.update(.01); d.update(3); } }; }, 1.0, 3.2, .3);
function dressUp(q, g) { // returns what to animate, and how to clean up
  const o = { up: null, end: null }, add = (geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); g.add(m); return m; }, k = q.k;
  if (k === 'trophy') { const n = Math.min(12, who().wins), b = new Batch(); for (let i = 0; i < n; i++) { const m = flat(i < 4 ? '#e0b84f' : i < 8 ? '#dfe3ea' : '#e59a63', .22, .85), x = (i % 4 - 1.5) * .33, y = 1.25 - Math.floor(i / 4) * .6; b.add(bx(.12, .06, .1, x, y, .02), flat('#2a1a26', .4)); b.add(rod(.014, .03, .08, x, y + .1, .02), m); b.add(surf(8, 18, (a, t) => { const r = .03 + .055 * Math.sqrt(t); return [Math.sin(a) * r + x, y + .14 + t * .15, Math.cos(a) * r + .02]; }), m); for (const e of [-1, 1]) b.add(new THREE.TorusGeometry(.035, .008, 6, 14).translate(x + e * .09, y + .225, .02), m); } if (n) b.flush(g); }
  if (k === 'photos') who().snaps.forEach((s, i) => { const c = document.createElement('canvas'); c.width = 128; c.height = 148; c.getContext('2d').drawImage(lookPic(s.l), 46, 0, 128, 150, 0, 0, 128, 148); const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; add(new THREE.PlaneGeometry(.5, .58), texMat(t), (i % 3 - 1) * .7, i < 3 ? .38 : -.38, .03); });
  if (k === 'mannequin') { const l = copy(q.l || S.look); l.skin = '#efe2d8'; const d = new Doll(l); d.blank(); d.play(['hip', 'power', 'vogue'][q.i % 3] || 'hip', 1e9); for (let i = 0; i < 4; i++) d.update(1); d.root.position.y = .05; g.add(d.root); o.end = () => d.dispose(); }
  if (k === 'tank' && axo()) { const p = makePet('axolotl', axo().c, axo().a); p.root.scale.setScalar(.72); g.add(p.root); o.up = (t, dt) => { const u = t * .45; p.root.position.set(Math.cos(u) * .42, .72 + .1 * Math.sin(t * .9) + .06, Math.sin(u) * .08); p.root.rotation.y = -Math.cos(u) * .0 + (Math.sin(u) > 0 ? -PI / 2 : PI / 2) + .25 * Math.sin(t); p.update(dt, .5); }; o.pet = p; o.end = () => p.dispose(); }
  if (k === 'petbed') { const v = bedPets().get(q.i); if (v) { const p = makePet(v.p.k, v.p.c, v.p.a); p.root.scale.multiplyScalar(.85); p.root.position.y = .02; g.add(p.root); o.up = (t, dt) => p.update(dt, 0); o.pet = p; o.pi = v.i; o.end = () => p.dispose(); } }
  if (k === 'disco') { const m = add(new THREE.SphereGeometry(.32, 28, 20), cloth('#cfd5e0', 'sequin', q.c === '#cfd5e0' ? '#ffffff' : q.c), 0, -.62, 0); o.up = t => { m.rotation.y = t * .8; }; }
  if (k === 'fire') { const f = [-.2, 0, .2].map((x, i) => add(new THREE.ConeGeometry(.12, .5, 10).translate(0, .25, 0), glowOf(i === 1 ? '#ffd166' : '#ff7a2c'), x, .2, .04)); o.up = t => f.forEach((m, i) => { m.scale.set(1 + .15 * Math.sin(t * 9 + i), .75 + .35 * Math.abs(Math.sin(t * (6 + i) + i * 2)), 1); m.rotation.z = .12 * Math.sin(t * 7 + i); }); }
  if (k === 'clock') { const ink = flat('#2a1a26'), h = add(box(.018, .11, .006, 0, .05, 0), ink, 0, 0, .037), m = add(box(.012, .17, .006, 0, .08, 0), ink, 0, 0, .042); o.up = () => { const n = new Date(); m.rotation.z = -n.getMinutes() / 60 * TAU; h.rotation.z = -(n.getHours() % 12 + n.getMinutes() / 60) / 12 * TAU; }; }
  if (k === 'aqua') { const fs = ['#ff7a3c', '#ffc93d', '#ff5c9a', '#ffffff', '#7a3fb0'].map((c, i) => { const m = add(merge([ball(.07, 0, 0, 0, 1.4, .8, .3, 8), new THREE.ConeGeometry(.06, .1, 4).rotateZ(-PI / 2).scale(1, 1, .3).translate(-.12, 0, 0)]), flat(c, .4)); return [m, i]; }); o.up = t => fs.forEach(([m, i]) => { const u = t * (.25 + i * .05) + i * 1.7; m.position.set(Math.sin(u) * .95, -.25 + i * .14 + .04 * Math.sin(t * 1.3 + i), .06); m.rotation.y = Math.cos(u) > 0 ? 0 : PI; }); }
  return o;
}
function seat(q, g) { g.position.set(q.x, q.y, q.z); g.rotation.y = q.r; }
function dropItem(i) { const e = dec.g.get(i); if (!e) return; if (e.o.end) e.o.end(); if (e.g.parent) e.g.parent.remove(e.g); e.g.traverse(m => m.geometry && !m.geometry.userData.shared && m.geometry.dispose()); dec.g.delete(i); }
function showItem(q) { const key = stateKey(q); let e = dec.g.get(q.i); if (e && e.key !== key) { dropItem(q.i); e = null; } if (!e) { const g = makeDecor(q.k, q.c); e = { g, key, o: dressUp(q, g) }; g.userData.item = q.i; dec.g.set(q.i, e); } seat(q, e.g); const p = DECOR[q.k].how === 'wall' ? inside.userData.sides[q.s] : inside; if (e.g.parent !== p) p.add(e.g); return e; }
function syncInside() {
  if (!inside) return; const on = new Set(placed().map(q => q.i)); if (dec.held) on.add(dec.held.q.i); for (const i of [...dec.g.keys()]) if (!on.has(i)) dropItem(i); for (const q of placed()) showItem(q);
  const u = inside.userData, fin = k => hs().fin[k] || {}; u.fin.walls.forEach(m => m.material = wallMat(fin(m.userData.room).w || 'cream')); u.fin.floors.forEach(m => m.material = floorMat(fin(m.userData.room).f || 'oak'));
  IBLOCKS.length = 0; IBLOCKS.push(...PLAN[FL].walls);
  for (const q of placed()) { const d = DECOR[q.k]; if (d.how === 'floor') IBLOCKS.push(Object.assign(foot2(q), { low: d.h < 1.5 || d.w < 1 })); }
  let n = 0; for (const q of placed()) { const l = DECOR[q.k].light; if (l && n < 4) { const p = u.pts[n++], c = Math.cos(q.r), s = Math.sin(q.r); p.position.set(q.x + l[0] * c + l[2] * s, q.y + l[1], q.z - l[0] * s + l[2] * c); p.color.copy(C(l[3] || q.c)); p.intensity = .5; } } for (; n < 4; n++) u.pts[n].intensity = 0;
  const p = placed().find(q => q.k === 'record'); if (p) Snd.hifiAt(p.x, p.z); else Snd.hifiAt();
}

/* what fits where */
const foot2 = (q, pad = .02) => { const d = DECOR[q.k]; return { x: q.x, z: q.z, hw: d.w / 2 - pad, hd: d.d / 2 - pad, c: Math.cos(q.r), s: Math.sin(q.r) }; };
const holds = (b, x, z, m = 0) => { const dx = x - b.x, dz = z - b.z; return Math.abs(dx * b.c - dz * b.s) <= b.hw + m && Math.abs(dx * b.s + dz * b.c) <= b.hd + m; };
function hitBox(a, b) { // two turned rectangles overlap unless some edge direction separates them
  for (const q of [a, b]) for (const [ux, uz] of [[q.c, -q.s], [q.s, q.c]]) { const ext = o => o.hw * Math.abs(o.c * ux - o.s * uz) + o.hd * Math.abs(o.s * ux + o.c * uz); if (Math.abs((a.x - b.x) * ux + (a.z - b.z) * uz) >= ext(a) + ext(b)) return false; } return true;
}
const reachOf = q => { const b = foot2(q, 0), c = Math.abs(b.c), s = Math.abs(b.s); return [c * b.hw + s * b.hd, s * b.hw + c * b.hd]; };
const wallU = q => q.s === 0 || q.s === 3 ? q.x : q.z;
function surfaceAt(x, z, not) { let best = null; for (const q of placed()) { const d = DECOR[q.k]; if (d.surf && q.i !== not && holds(foot2(q), x, z) && (!best || d.surf > DECOR[best.k].surf)) best = q; } return best; }
function fits(q) {
  const d = DECOR[q.k], others = placed().filter(o => o.i !== q.i && !(dec.held && dec.held.kids.some(k => k.q.i === o.i)));
  if (d.how === 'wall') { const u = wallU(q), L = (q.s === 0 || q.s === 3 ? 9 : 6.5) - d.w / 2; if (Math.abs(u) > L + .001) return false; const box = [u - d.w / 2, u + d.w / 2, q.y - d.h / 2, q.y + d.h / 2], over = b => box[0] < b[1] - .01 && box[1] > b[0] + .01 && box[2] < b[3] - .01 && box[3] > b[2] + .01; return !PLAN[FL].nopic[q.s].some(over) && !others.some(o => { const e = DECOR[o.k]; if (e.how !== 'wall' || o.s !== q.s) return false; const v = wallU(o); return over([v - e.w / 2, v + e.w / 2, o.y - e.h / 2, o.y + e.h / 2]); }); }
  const [ex, ez] = reachOf(q), b = foot2(q); if (Math.abs(q.x) + ex > 9.01 || Math.abs(q.z) + ez > 6.51) return false;
  if (d.how === 'ceil') return !(!FL && holds(STAIR, q.x, q.z, .3)) && !others.some(o => DECOR[o.k].how === 'ceil' && Math.hypot(o.x - q.x, o.z - q.z) < .8);
  if (d.how === 'rug') return !PLAN[FL].norug.some(p => hitBox(b, p));
  if (d.how === 'top' && q.y > 0) return !others.some(o => o.y > 0 && DECOR[o.k].how === 'top' && hitBox(b, foot2(o)));
  if (d.how === 'top' && !d.fl) return false;
  return !PLAN[FL].fixed.some(p => hitBox(b, p)) && !(d.how === 'floor' && PLAN[FL].clear.some(p => hitBox(b, p))) && !others.some(o => { const e = DECOR[o.k]; return (e.how === 'floor' || e.how === 'top' && !o.y) && !(d.tuck && e.surf || e.tuck && d.surf) && hitBox(b, foot2(o)); });
}
const grid = (v, g) => dec.snap ? Math.round(v / g) * g : v;
function setSpot(x, z) { // move the held item to a point on the floor, or onto the furniture there
  const h = dec.held, q = h.q, d = DECOR[q.k], [ex, ez] = reachOf(q); h.fx = clamp(x, -9, 9); h.fz = clamp(z, -6.5, 6.5); const top = d.how === 'top', g = top ? .05 : .25; q.x = clamp(grid(x, g), -9 + ex, 9 - ex); q.z = clamp(grid(z, g), -6.5 + ez, 6.5 - ez); q.y = d.how === 'ceil' ? ROOM.h : 0; if (top) { const s = surfaceAt(q.x, q.z, q.i); if (s) q.y = DECOR[s.k].surf; } settle();
}
function setWall(s, u, y) { const h = dec.held, q = h.q, d = DECOR[q.k], L = (s === 0 || s === 3 ? 9 : 6.5) - d.w / 2; h.fs = s; h.fu = u; h.fy = clamp(y, .3, 3); u = clamp(grid(u, .25), -L, L); q.s = s; q.y = clamp(grid(h.fy, .1), d.h / 2 + .15, ROOM.h - d.h / 2 - .05); const w = SIDE[s]; q.r = w.r; q.x = (s === 0 || s === 3 ? u : w.x) + Math.sin(w.r) * d.d / 2; q.z = (s === 0 || s === 3 ? w.z : u) + Math.cos(w.r) * d.d / 2; settle(); }
function settle() { // update the picture: the item, anything standing on it, and the green or red patch
  const h = dec.held, q = h.q, d = DECOR[q.k]; showItem(q); for (const k of h.kids) { const c = Math.cos(q.r - h.r0), s = Math.sin(q.r - h.r0); k.q.x = q.x + k.dx * c + k.dz * s; k.q.z = q.z - k.dx * s + k.dz * c; k.q.r = k.r + q.r - h.r0; showItem(k.q); }
  h.ok = fits(q); const m = dec.patch = dec.patch || new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ transparent: true, opacity: .5, depthTest: false, side: THREE.DoubleSide })); m.renderOrder = 5; m.material.color.copy(C(h.ok ? '#2fbf5b' : '#e3372e')); inside.add(m); m.visible = true;
  if (d.how === 'wall') { m.scale.set(d.w + .12, d.h + .12, 1); m.rotation.set(0, q.r, 0); m.position.set(q.x - Math.sin(q.r) * (d.d / 2 - .02), q.y, q.z - Math.cos(q.r) * (d.d / 2 - .02)); } else { m.scale.set(d.w + .1, d.d + .1, 1); m.rotation.set(-PI / 2, 0, q.r, 'YXZ'); m.rotation.set(-PI / 2, q.r, 0, 'YXZ'); m.position.set(q.x, (d.how === 'top' ? q.y : 0) + .035, q.z); }
}
function aimAt(px, py, wall) { // screen point to a spot in the room
  RAY.setFromCamera({ x: px / W * 2 - 1, y: 1 - py / H * 2 }, cam); const o = RAY.ray.origin, v = RAY.ray.direction, at = t => [o.x + v.x * t, o.y + v.y * t, o.z + v.z * t];
  if (wall) { let best = null; SIDE.forEach((w, s) => { const nx = Math.sin(w.r), nz = Math.cos(w.r), f = v.x * nx + v.z * nz; if (f >= -1e-4) return; const t = ((w.x - o.x) * nx + (w.z - o.z) * nz) / f, p = at(t), u = s === 0 || s === 3 ? p[0] : p[2], L = s === 0 || s === 3 ? 9 : 6.5; const miss = Math.max(0, Math.abs(u) - L) + Math.max(0, -p[1]) * .6 + Math.max(0, p[1] - 3.2); if (t > 0 && (!best || miss < best.miss)) best = { s, u, y: p[1], miss }; }); return best; }
  const onto = y => { const p = at((y - o.y) / v.y); return { x: p[0], z: p[2] }; };
  if (dec.held) { const d = DECOR[dec.held.q.k]; if (d.how === 'ceil') return onto(ROOM.h - .5); if (d.how === 'top') for (const q of placed().filter(q => DECOR[q.k].surf && q.i !== dec.held.q.i).sort((a, b) => DECOR[b.k].surf - DECOR[a.k].surf)) { const p = onto(DECOR[q.k].surf); if (holds(foot2(q), p.x, p.z)) return p; } } return onto(0);
}

/* picking up, putting down, buying */
const mark = () => { dec.undo.push(JSON.stringify([hs().items, purse(), hs().fin, hs().fown])); if (dec.undo.length > 30) dec.undo.shift(); };
function hold(q, how, price = 0) { const back = dec.room; letGo(); const kids = how === 'move' && DECOR[q.k].surf ? placed().filter(o => o.i !== q.i && o.y > 0 && DECOR[o.k].how === 'top' && Math.abs(o.y - DECOR[q.k].surf) < .02 && holds(foot2(q), o.x, o.z)).map(o => ({ q: o, dx: o.x - q.x, dz: o.z - q.z, r: o.r })) : []; dec.held = { q, how, price, kids, back, r0: q.r, was: JSON.stringify(hs().items), ox: 0, oz: 0, ok: false, fx: q.x, fz: q.z, fs: q.s, fu: 0, fy: 1.6 }; dec.sel = -1; dec.room = false; if (DECOR[q.k].how === 'wall') { dec.held.fu = wallU(q); dec.held.fy = q.y || 1.6; } }
function takeNew(k) {
  const d = DECOR[k]; if (hs().items.length >= DECOR_MAX) return toast('The house is full'), false; if (d.one && hs().items.some(q => q.k === k)) return toast('You already have one'), false; if (purse() < d.price) { Snd.fx('no'); toast('Need ' + cash(d.price - purse()) + ' more'); return false; }
  const q = { i: newId(), k, p: 1, f: FL, x: dec.tx, z: dec.tz, y: 0, r: 0, s: 0, c: d.c }; if (k === 'mannequin') q.l = copy(S.look); hold(q, 'new', d.price); freeSpot(); dbar(); return true;
}
function takeStored(i) { const q = copy(rec(i)); q.p = 1; q.f = FL; q.x = dec.tx; q.z = dec.tz; hold(q, 'store'); freeSpot(); dbar(); }
function freeSpot() { const h = dec.held, d = DECOR[h.q.k]; if (d.how === 'wall') { for (const s of [0, 2, 1, 3]) for (let u = 0; u < 9; u += .5) for (const e of [-1, 1]) { setWall(s, u * e, 1.75); if (h.ok) return; } return; } for (let n = 0; n < 160; n++) { const r = .28 * Math.sqrt(n) * 1.1, a = n * 2.4; setSpot(dec.tx + Math.cos(a) * r, dec.tz + 1 + Math.sin(a) * r); if (h.ok) return; } }
function putDown() {
  const h = dec.held; if (!h) return; if (!h.ok) { Snd.fx('no'); toast(DECOR[h.q.k].how === 'top' && !DECOR[h.q.k].fl ? 'Put it on a table' : 'It doesn’t fit there'); if (h.how === 'move') letGo(); return; }
  dec.undo.push(JSON.stringify([JSON.parse(h.was), purse(), hs().fin, hs().fown])); if (dec.undo.length > 30) dec.undo.shift(); dec.held = null; if (dec.patch) dec.patch.visible = false;
  if (h.how === 'new') { hs().items.push(h.q); if (h.price) spend(-h.price); else Snd.fx('good'); } else { const i = hs().items.findIndex(o => o.i === h.q.i); hs().items[i] = h.q; Snd.fx('wear'); }
  if (h.back) { dec.room = true; dec.cx = clamp(h.q.x, -8.8, 8.8); dec.cz = clamp(h.q.z, -6.3, 6.3); }
  save(); syncInside(); dec.sel = h.q.i; dpanel(); dbar();
}
function letGo() { const h = dec.held; if (!h) return; dec.held = null; if (h.back && pad.on) dec.room = true; if (dec.patch) dec.patch.visible = false; hs().items = JSON.parse(h.was); syncInside(); dpanel(); dbar(); }
function turnIt(n) {
  const a = n * (dec.snap ? PI / 4 : PI / 12), h = dec.held; if (h) { if (DECOR[h.q.k].how === 'wall') return; h.q.r += a; setSpot(h.fx, h.fz); Snd.fx('tap'); return; }
  const q = rec(dec.sel); if (!q || DECOR[q.k].how === 'wall') return; hold(q, 'move'); q.r += a; setSpot(q.x, q.z); if (dec.held.ok) putDown(); else { letGo(); Snd.fx('no'); toast('No room to turn it'); dec.sel = q.i; dbar(); }
}
const standing = q => placed().filter(o => o.y > 0 && DECOR[o.k].how === 'top' && DECOR[q.k].surf && Math.abs(o.y - DECOR[q.k].surf) < .02 && holds(foot2(q), o.x, o.z));
function stow(sell) { const q = rec(dec.sel); if (!q) return; mark(); for (const o of standing(q)) o.p = 0; q.p = 0; if (sell) { hs().items = hs().items.filter(o => o.i !== q.i); spend(worth(DECOR[q.k].price)); } else { Snd.fx('wear'); toast('In storage'); } dec.sel = -1; save(); syncInside(); dpanel(); dbar(); }
function undoIt() { letGo(); if (!dec.undo.length) return; const [a, m, f, w] = JSON.parse(dec.undo.pop()); hs().items = a; if (contest()) HM.cash = m; else S.money = m; hs().fin = f; hs().fown = w; dec.sel = -1; hud(); save(); syncInside(); Snd.fx('tap'); dpanel(); dbar(); }

/* decorate mode */
function decorate() { if (mode !== 'inside') return; P.sit = null; me.root.rotation.set(0, P.a, 0); mode = 'decor'; dec.from = FL; dec.froom = PLAN[FL].first; dec.near = cam.near; cam.near = 4; Object.assign(dec, { held: null, sel: -1, undo: [], room: false, a: 0, p: 1.02, d: 1, tx: 0, tz: 0 }); show('studio'); setHud(false); me.root.visible = false; cam.fov = 34; dpanel(true); Snd.fx('good'); if (!HM) toast('Decorate'); }
function decOff() { P.swim = P.dive = P.ride = null; P.walk = null; getUp(); if (mode !== 'decor') return; letGo(); dec.sel = -1; dec.press = dec.grab = null; if (dec.ring) dec.ring.visible = false; $('dbar').hidden = true; me.root.visible = true; inside.userData.cut.scale.y = 1; cam.near = dec.near; cam.updateProjectionMatrix(); mode = 'inside'; }
const decDone = () => { if (contest()) return HM.done(); const { x, z, a } = P, f = FL; fade(() => f === dec.from ? goInside(x, z, a, f) : f ? goInside(.6, -5, 0, 1) : goInside(2.3, -1.2, 0, 0)); };
function dpanel(top) {
  if (mode !== 'decor') return; const y = $('opts').scrollTop, card = (k, attr, note, c) => `<button class="it car" ${attr}><canvas width="220" height="150" data-dp="${k}:${c || DECOR[k].c}"></canvas><b>${DECOR[k].n}</b>${note}</button>`; let h = '';
  $('tabs').innerHTML = DTABS.map(([k, n]) => `<button data-tab="${k}" aria-pressed="${k === dec.tab}">${n}${k === 'store' ? ` (${hs().items.filter(q => !q.p).length})` : ''}</button>`).join('');
  if (dec.tab === 'store') { const l = hs().items.filter(q => !q.p); h = l.length ? `<div class="grid">${l.map(q => card(q.k, `data-ds="${q.i}"`, '<small class="own">Yours</small>', q.c)).join('')}</div>` : '<p>Nothing in storage. Things you put away wait here, and cost nothing to place again.</p>'; }
  else if (dec.tab === 'paint') { const f = hs().fin[dec.froom] || { w: 'cream', f: 'oak' }, row = (t, o, cur) => `<div class="grid">${Object.entries(o).map(([k, v]) => { const own = !v[1] || hs().fown.includes(t + ':' + k); return `<button class="it" data-fin="${t}:${k}" aria-pressed="${cur === k}"><canvas class="fin" width="120" height="58" data-fc="${t}:${k}" style="aspect-ratio:auto"></canvas>${v[0]}<small class="${own ? 'own' : ''}">${own ? 'Yours' : cash(v[1])}</small></button>`; }).join('')}</div>`; h = `<h3>Room</h3><div class="ch">${Object.entries(PLAN[FL].rooms).map(([k, n]) => `<button data-froom="${k}" aria-pressed="${dec.froom === k}">${n}</button>`).join('')}</div><h3>Walls</h3>${row('w', WALLS, f.w)}<h3>Floor</h3>${row('f', FLOORS, f.f)}<p style="margin-top:12px">Buy each once, then use it in any room.</p>`; }
  else h = `<p style="margin-bottom:12px">${touch ? 'Tap something, then drag it into place.' : 'Drag something into the room.'}</p><div class="grid">${Object.values(DECOR).filter(d => d.tab === dec.tab && !(contest() && ['trophy', 'photos', 'homerun'].includes(d.k) && !HM.th.want[d.k])).map(d => card(d.k, `data-dk="${d.k}"`, `<small>${d.price ? cash(d.price) : 'Free'}</small>${purse() < d.price ? 'Need ' + cash(d.price - purse()) + ' more' : ''}`)).join('')}</div>`;
  if (!contest()) h = `<div class="ch" style="margin:0 0 12px">${['Downstairs', 'Upstairs'].map((n, i) => `<button data-floor="${i}" aria-pressed="${FL === i}">${n}</button>`).join('')}</div>` + h;
  if (contest()) h = `<p style="margin-bottom:10px"><b>${HM.th.n}.</b> ${HM.th.hint}. <span class="fit">${HM.th.cs.map(c => `<i style="background:${c}"></i>`).join('')}</span></p>` + h;
  $('opts').innerHTML = h; $('opts').scrollTop = top ? 0 : y; $('foot').innerHTML = `<button data-dd="undo" ${dec.undo.length ? '' : 'disabled'}>Undo</button><button data-dd="snap" aria-pressed="${dec.snap}">${dec.snap ? 'Grid on' : 'Grid off'}</button><button data-dd="spin">Turn view</button><button class="go" data-dd="done">${contest() ? 'Finish' : 'Done'}</button>`;
  dec.queue = []; $('opts').querySelectorAll('canvas[data-dp]').forEach(c => { const o = cache['dec' + c.dataset.dp]; if (o) c.getContext('2d').drawImage(o, 0, 0); else dec.queue.push(c); });
  $('opts').querySelectorAll('canvas[data-fc]').forEach(c => { const [t, k] = c.dataset.fc.split(':'), m = t === 'w' ? wallMat(k) : floorMat(k), x = c.getContext('2d'); if (m.map) { const i = m.map.image, w = Math.min(i.width, i.height * 2, t === 'w' ? 160 : 300); x.drawImage(i, 0, 0, w, w * .483, 0, 0, 120, 58); } else { x.fillStyle = WALLS[k][2]; x.fillRect(0, 0, 120, 58); } });
  const a = $('tabs').querySelector('[aria-pressed=true]'); if (a && top) a.scrollIntoView({ block: 'nearest', inline: 'center' });
}
function decPic(k, c) { const d = DECOR[k], wall = d.how === 'wall', up = d.how === 'ceil'; return snap('dec' + k + ':' + c, () => { const g = new THREE.Group(), it = makeDecor(k, c); g.add(it); if (d.how === 'rug') it.rotation.x = .75; if (['disco', 'mannequin', 'fire', 'clock', 'aqua'].includes(k)) { const o = dressUp({ i: 0, k, c, l: S.look }, it); if (o.up) o.up(1, .01); } return { root: g }; }, wall ? 0 : up ? -d.h / 2 : d.h / 2, Math.max(d.w * 1.25, d.d * 1.2, d.h * 1.75, .3), d.how === 'rug' ? .5 : .45); }
const ICON = { l: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5v6h6M4.500 11a8 8 0 1 1-.5 5"/></svg>', r: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M20 5v6h-6M19.500 11a8 8 0 1 0 .5 5"/></svg>' };
function dbar() {
  const h = dec.held, q = h ? h.q : rec(dec.sel), e = $('dbar'); e.hidden = !q || mode !== 'decor'; if (!q) return; const d = DECOR[q.k], turn = d.how === 'wall' ? '' : `<button data-dd="rl" aria-label="Turn left">${ICON.l}</button><button data-dd="rr" aria-label="Turn right">${ICON.r}</button>`;
  e.innerHTML = h ? `<div class="t"><b>${d.n}<small>${h.how === 'new' ? (d.price ? cash(d.price) : 'Free') : 'Yours'}</small></b>${turn}<button class="go" data-dd="ok">${h.how === 'new' && d.price ? 'Buy' : 'Place'}</button><button data-dd="no">Cancel</button></div>` : `<div class="t"><b>${d.n}<small>Drag to move</small></b>${turn}<button data-dd="stow">Put away</button><button data-dd="sell">${d.price ? (contest() ? 'Return for ' : 'Sell for ') + cash(worth(d.price)) : 'Remove'}</button></div>${sw(COLORS, q.c, 'dc')}`;
}
$('dbar').onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.a === 'dc') { const q = rec(dec.sel); if (q) { mark(); q.c = b.dataset.v; save(); const x = $('dbar').querySelector('.sw').scrollLeft; syncInside(); Snd.fx('wear'); dbar(); $('dbar').querySelector('.sw').scrollLeft = x; } } else dclick(e); };
function dclick(e) {
  const b = e.target.closest('button'); if (!b || dec.noclick > performance.now()) return; const t = b.dataset; if (t.dk) { if (takeNew(t.dk)) Snd.fx('wear'); } else if (t.ds) { takeStored(+t.ds); Snd.fx('wear'); } else if (t.floor) { const f = +t.floor; if (f !== FL) { useFloor(f); go(inside); syncInside(); dec.froom = PLAN[f].first; dec.room = false; dec.cx = dec.cz = 0; me.root.visible = false; Snd.fx('good'); dbar(); dpanel(); } } else if (t.froom) { dec.froom = t.froom; Snd.fx('tap'); dpanel(); }
  else if (t.fin) { const [k, v] = t.fin.split(':'), p = (k === 'w' ? WALLS : FLOORS)[v][1], own = !p || hs().fown.includes(t.fin); if (!own && purse() < p) { Snd.fx('no'); return toast('Need ' + cash(p - purse()) + ' more'); } mark(); hs().fin = copy(hs().fin); hs().fin[dec.froom] = Object.assign({ w: 'cream', f: 'oak' }, hs().fin[dec.froom], { [k]: v }); if (!own) { hs().fown = [...hs().fown, t.fin]; spend(-p); } else { Snd.fx('wear'); save(); } syncInside(); dpanel(); }
  else ({ undo: undoIt, snap: () => { dec.snap = !dec.snap; dpanel(); }, spin: () => { dec.a += PI / 2; }, done: decDone, rl: () => turnIt(1), rr: () => turnIt(-1), ok: putDown, no: letGo, stow: () => stow(), sell: () => stow(true) }[t.dd] || (() => { }))();
}
function dkey(e, code) { if (code === 'KeyR') turnIt(e.shiftKey ? 1 : -1); else if (code === 'KeyZ') undoIt(); else if (code === 'Delete' || code === 'Backspace') { if (dec.held) letGo(); else stow(); } else if (code === 'Escape') { if (dec.held) letGo(); else if (dec.sel >= 0) { dec.sel = -1; dbar(); } else decDone(); } else if (code === 'Enter' && dec.held) putDown(); }
// dragging, from the drawer or in the room
const overPanel = (x, y) => { const b = $('studio').getBoundingClientRect(); return x >= b.left && x <= b.right && y >= b.top && y <= b.bottom; };
function follow(e) { const h = dec.held, wall = DECOR[h.q.k].how === 'wall', a = aimAt(e.clientX, e.clientY, wall); if (!a) return; if (wall) setWall(a.s, a.u, a.y); else setSpot(a.x + h.ox, a.z + h.oz); }
$('opts').addEventListener('pointerdown', e => { if (mode !== 'decor') return; const b = e.target.closest('[data-dk],[data-ds]'); dec.press = b ? { b, id: e.pointerId, x: e.clientX, y: e.clientY, t: e.pointerType } : null; });
$('opts').addEventListener('dragstart', e => e.preventDefault());
addEventListener('pointermove', e => {
  if (mode !== 'decor') return; const p = dec.press;
  if (p && p.id === e.pointerId && !dec.held) { const dx = Math.abs(e.clientX - p.x), dy = Math.abs(e.clientY - p.y); if (p.t === 'mouse' ? dx + dy > 8 : dx > 12 && dx > dy) { dec.press = null; dec.noclick = performance.now() + 1e6; const t = p.b.dataset, ok = t.dk ? takeNew(t.dk) : (takeStored(+t.ds), true); if (ok) dec.held.drag = e.pointerId; } }
  const h = dec.held; if (h && h.drag === e.pointerId && !overPanel(e.clientX, e.clientY)) { h.over = 1; follow(e); }
});
addEventListener('pointerup', e => { if (dec.noclick) dec.noclick = dec.noclick > performance.now() + 9e4 ? performance.now() + 60 : 0; dec.press = null; const h = dec.held; if (mode !== 'decor' || !h || h.drag !== e.pointerId) return; h.drag = undefined; h.ox = h.oz = 0; if (overPanel(e.clientX, e.clientY)) { letGo(); return; } if (h.ok || h.how === 'move') putDown(); else { Snd.fx('no'); dbar(); } });
addEventListener('pointercancel', () => { dec.press = dec.grab = null; if (dec.held) dec.held.drag = undefined; });
function itemUnder(x, y) { RAY.setFromCamera({ x: x / W * 2 - 1, y: 1 - y / H * 2 }, cam); const hits = RAY.intersectObjects([...dec.g.values()].map(q => q.g), true); for (const q of hits) { let o = q.object, vis = true; while (o && o.userData.item === undefined) { vis = vis && o.visible; o = o.parent; } if (o && vis && o.parent.visible) return rec(o.userData.item); } const f = aimAt(x, y); return placed().find(q => DECOR[q.k].how === 'floor' && holds(foot2(q), f.x, f.z, .15)) || null; }
cv.addEventListener('pointerdown', e => { if (mode !== 'decor') return; if (ptr.size > 1) { dec.grab = null; return; } if (dec.held) { dec.held.drag = e.pointerId; follow(e); return; } const q = itemUnder(e.clientX, e.clientY); dec.grab = { q, id: e.pointerId, x: e.clientX, y: e.clientY, moved: false }; if (q) { dec.sel = q.i; Snd.fx('tap'); dbar(); } });
cv.addEventListener('pointermove', e => {
  const g = dec.grab; if (mode !== 'decor' || !g || g.id !== e.pointerId || dec.held || ptr.size > 1) return; const dx = e.clientX - g.x, dy = e.clientY - g.y; if (!g.moved && Math.hypot(dx, dy) < 6) return;
  if (g.q) { const q = g.q; dec.grab = null; hold(q, 'move'); dec.held.drag = e.pointerId; if (DECOR[q.k].how !== 'wall') { const a = aimAt(g.x, g.y); dec.held.ox = q.x - a.x; dec.held.oz = q.z - a.z; } $('dbar').hidden = true; follow(e); } else { g.moved = true; dec.a -= dx * .006; dec.p = clamp(dec.p + dy * .004, .45, 1.5); g.x = e.clientX; g.y = e.clientY; }
});
cv.addEventListener('pointerup', e => { const g = dec.grab; if (mode === 'decor' && g && g.id === e.pointerId) { if (!g.q && !g.moved) { dec.sel = -1; dbar(); } dec.grab = null; } });
function sidesFor() { const c = cam.position, s = inside.userData.sides; s[0].visible = c.z > -6.45; s[1].visible = c.x > -8.95; s[2].visible = c.x < 8.95; s[3].visible = c.z < 6.45; }
function decorFrame(dt) {
  const box = $('studio').getBoundingClientRect(), side = box.height > H * .9, e = 1 - Math.exp(-dt * 7), f = side ? (W - box.width) / H : W / (H - box.height), k = (side ? 1 : H / (H - box.height)) * Math.max(1, 1.42 / f) * (H < 520 ? 1.08 : 1), T = dec.held || dec.sel >= 0;
  if (contest() && HM.end !== undefined) { const l = HM.end ? Math.max(0, HM.end - time) : 0; bar(HM.th.n, `${cash(HM.cash)} left to spend${HM.end ? `. ${Math.floor(l / 60)}:${String(Math.floor(l % 60)).padStart(2, '0')} left` : ''}`); $('bar').style.left = side ? (W - box.width) / 2 + 'px' : ''; if (HM.end && !l && $('modal').hidden) { toast('Time!'); return HM.done(); } }
  shift(side ? box.width / 2 : 0, (side ? 0 : box.height / 2) + (T ? (H < 520 ? 14 : 30) : 0)); $('dbar').style.left = side ? (W - box.width) / 2 + 'px' : '50%'; $('dbar').style.bottom = side ? (pad.on ? $('hint').offsetHeight + 24 + 'px' : '') : box.height + 8 + 'px'; $('dbar').style.maxWidth = side ? W - box.width - 20 + 'px' : '';
  const mx = (keys.ArrowRight || keys.KeyD ? 1 : 0) - (keys.ArrowLeft || keys.KeyA ? 1 : 0), mz = (keys.ArrowDown || keys.KeyS ? 1 : 0) - (keys.ArrowUp || keys.KeyW ? 1 : 0); if (mx || mz) { dec.tx = clamp(dec.tx + (Math.cos(dec.a) * mx + Math.sin(dec.a) * mz) * dt * 6, -8, 8); dec.tz = clamp(dec.tz + (-Math.sin(dec.a) * mx + Math.cos(dec.a) * mz) * dt * 6, -6, 6); }
  const c = dec.c = dec.c || { a: 0, p: 1, d: 1, x: 0, z: 0 }; c.a = lerp(c.a, dec.a, e); c.p = lerp(c.p, dec.p, e); c.d = lerp(c.d, dec.d, e); c.x = lerp(c.x, dec.tx, e); c.z = lerp(c.z, dec.tz, e); const d = 25 * k * c.d;
  cam.position.set(c.x + Math.sin(c.a) * Math.cos(c.p) * d, Math.sin(c.p) * d, c.z + Math.cos(c.a) * Math.cos(c.p) * d); cam.lookAt(c.x, .3, c.z); const u = inside.userData.cut; u.scale.y = lerp(u.scale.y, .28, e); sidesFor(); inside.userData.shaft.visible = false;
  if (dec.queue.length) { const q = dec.queue.shift(); if (q.isConnected) q.getContext('2d').drawImage(decPic(...q.dataset.dp.split(':')), 0, 0); }
  const r = dec.ring = dec.ring || (() => { const m = new THREE.Mesh(new THREE.RingGeometry(.28, .38, 32).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: C('#e3372e'), depthTest: false, transparent: true })); m.renderOrder = 6; inside.add(m); return m; })(); if (r.parent !== inside) inside.add(r); r.visible = dec.room; r.position.set(dec.cx, .05, dec.cz);
}
// controller: browse the drawer, or press triangle to reach into the room
function underRing() { const l = placed(), inB = q => holds(foot2(q), dec.cx, dec.cz, .1), by = h => l.find(q => DECOR[q.k].how === h && inB(q)); return by('top') || by('floor') || by('ceil') || by('rug') || l.filter(q => DECOR[q.k].how === 'wall').map(q => [Math.hypot(q.x - dec.cx, q.z - dec.cz), q]).filter(q => q[0] < 1.4).sort((a, b) => a[0] - b[0]).map(q => q[1])[0]; }
function decPad(p, dt, hit, press1, lx, ly, rx, ry) {
  dec.a -= rx * dt * 2; dec.p = clamp(dec.p + ry * dt * 1.2, .45, 1.5); if (p.b[6]) dec.d = clamp(dec.d * (1 + dt), .35, 1.25); if (p.b[7]) dec.d = clamp(dec.d * (1 - dt), .35, 1.25); const h = dec.held, gx = Math.cos(dec.a) * lx + Math.sin(dec.a) * ly, gz = -Math.sin(dec.a) * lx + Math.cos(dec.a) * ly;
  if (h) {
    hint(tip(['Left stick', 'Move'], ['L1 R1', 'Turn'], ['✕', h.how === 'new' && h.price ? 'Buy and place' : 'Place'], ['○', 'Cancel'])); if (lx || ly) { if (DECOR[h.q.k].how === 'wall') { const ring = [0, 2, 3, 1], sg = s => s === 0 || s === 2 ? 1 : -1, L = s => s === 0 || s === 3 ? 9 : 6.5; let s = h.fs, u = h.fu + sg(s) * lx * dt * 4; if (Math.abs(u) > L(s)) { const n = ring[(ring.indexOf(s) + (lx > 0 ? 1 : 3)) % 4]; u = (lx > 0 ? -1 : 1) * sg(n) * L(n); s = n; dec.a = SIDE[s].r; } setWall(s, u, h.fy - ly * dt * 1.8); } else setSpot(h.fx + gx * dt * 5, h.fz + gz * dt * 5); }
    if (hit(0)) putDown(); else if (hit(1)) letGo(); else if (hit(4)) turnIt(1); else if (hit(5)) turnIt(-1); return;
  }
  if (dec.room) {
    dec.cx = clamp(dec.cx + gx * dt * 6, -8.8, 8.8); dec.cz = clamp(dec.cz + gz * dt * 6, -6.3, 6.3); const q = underRing(), i = q ? q.i : -1; if (i !== dec.sel) { dec.sel = i; dbar(); } hint(tip(['Left stick', 'Find an item'], ['✕', 'Pick up'], ['□', 'Put away'], ['○', 'Back to the drawer']));
    if (q && hit(0)) { hold(q, 'move'); if (DECOR[q.k].how === 'wall') setWall(q.s, wallU(q), q.y); else setSpot(q.x, q.z); dbar(); } else if (q && hit(2)) stow(); else if (hit(1) || hit(3)) { dec.room = false; dec.sel = -1; dbar(); } return;
  }
  hint(tip(['✕', 'Pick up'], ['L1 R1', 'Tabs'], ['△', 'Move things in the room'], ['□', 'Undo'], ['Options', 'Done']));
  if (hit(0)) press1(); else if (hit(3)) { dec.room = true; dec.cx = dec.tx; dec.cz = dec.tz + 1; } else if (hit(2)) undoIt(); else if (hit(9) || hit(1)) decDone(); else if (hit(4) || hit(5)) { const i = DTABS.findIndex(t => t[0] === dec.tab), n = (i + (hit(5) ? 1 : DTABS.length - 1)) % DTABS.length; cursorKey = ''; setCursor(null); $('tabs').children[n].click(); }
}

/* using things */
function insideSpot() {
  if (P.climb) return null;
  if (P.sit) return { id: 'up', act: 'Get up', vb: 'Get up', go: getUp };
  if (!FL && !contest() && P.x > 1.4 && P.x < 3.2 && P.z > -2 && P.z < -.9) return { id: 'st1', act: 'Go upstairs', vb: 'Upstairs', go: () => takeStairs(true) }; if (FL && P.x > .9 && P.x < 2.95 && P.z < -5.2) return { id: 'st0', act: 'Go downstairs', vb: 'Downstairs', go: () => takeStairs(false) };
  if (FL && P.x > 7 && P.z > 3 && P.z < 5.5) return { id: 'tub', act: 'Take a bubble bath', vb: 'Bathe', go: () => { P.sit = { x: 8.45, z: 4.72, y: -.3, a: PI, lie: false, soak: true, t: 0, n: 0 }; me.play('soak', 1e9); Snd.fx('wear'); burst(8.45, 1, 4.2, 8); } };
  if (!FL && Math.abs(P.x) < 1.1 && P.z > 5.1) return HM ? { id: 'bye', act: 'Leave the party', vb: 'Leave', go: () => fade(toTown) } : { id: 'out', act: 'Go outside', vb: 'Go out', go: () => fade(() => goHome(-6, 9.6, 0)) }; if (!FL && !HM && P.x < -6.2 && P.z > 2.3) return { id: 'closet', act: 'Open your closet', vb: 'Dress', go: () => fade(() => openStudio('top', { done: () => fade(() => goInside(-5.2, 3, PI / 2)) })) };
  if (!FL && !HM && P.z < -4.9 && P.x > 4.4) return { id: 'cook', act: 'Cook something', vb: 'Cook', go: recipeMenu };
  const gd = partySpot(); if (gd) return gd; let b = null, s = .75; for (const q of placed()) { const d = DECOR[q.k]; if (!d.use && !d.seat && !d.lie || HM && ['vanity', 'mannequin', 'fridge'].includes(d.use)) continue; if (d.how === 'wall') { const w = Math.hypot(P.x - q.x, P.z - q.z) - .8; if (w < s) { s = w; b = q; } continue; } const f = foot2(q), dx = P.x - q.x, dz = P.z - q.z, u = Math.hypot(Math.max(0, Math.abs(dx * f.c - dz * f.s) - f.hw), Math.max(0, Math.abs(dx * f.s + dz * f.c) - f.hd)); if (u < s) { s = u; b = q; } }
  if (!b) return null; const d = DECOR[b.k], o = (dec.g.get(b.i) || {}).o || {}, act = b.k === 'petbed' ? (o.pet ? 'Pet ' + hs().pets[o.pi].n : 'An empty pet bed') : b.k === 'tank' ? (axo() ? 'Say hello to ' + axo().n : 'An empty tank') : d.act || (d.lie ? 'Lie down' : 'Sit down'); return { id: 'it' + b.i, act, vb: d.use ? 'Use' : d.lie ? 'Lie down' : 'Sit', go: () => useItem(b) };
}
function useItem(q) {
  const d = DECOR[q.k], e = dec.g.get(q.i), o = e ? e.o : {}, c = Math.cos(q.r), s = Math.sin(q.r), at = (x, z) => [q.x + x * c + z * s, q.z - x * s + z * c];
  if (d.use === 'record') return modal(`<h2>Record player</h2><p>Pick a record for the house.</p><div class="list">${TRACKS.map(([n], i) => `<button data-home="in-rec" data-v="${i}"><b>${n}</b><em>${Snd.cur === i ? 'Playing' : 'Play'}</em></button>`).join('')}</div><div class="row"><button data-x>Close</button></div>`);
  if (d.use === 'vanity') return fade(() => openStudio('makeup', { done: () => { const f = FL; fade(() => goInside(P.x, P.z, P.a, f)); } })); if (d.use === 'mirror') return me.play(pick(['hip', 'vogue', 'kiss', 'peace']), 2.6), Snd.fx('good');
  if (d.use === 'photos') { modal(`<h2>Winning outfits</h2><p>${who().snaps.length ? `Your last ${who().snaps.length === 1 ? 'win' : who().snaps.length + ' wins'}.` : 'Win a runway show and the outfit goes up on this wall.'}</p><div class="grid">${who().snaps.map((n, i) => `<div class="it car"><canvas width="220" height="150" data-lk="${i}"></canvas>${esc(n.th)}</div>`).join('')}</div><div class="row"><button class="go" data-x>Close</button></div>`); $('card').querySelectorAll('[data-lk]').forEach(x => x.getContext('2d').drawImage(lookPic(who().snaps[x.dataset.lk].l), 0, 0)); return; }
  if (d.use === 'trophy') { me.play('cheer', 1.6); return toast(who().wins ? who().wins + (who().wins === 1 ? ' trophy!' : ' trophies!') : 'Win a show or a contest to fill it'); }
  if (d.use === 'mannequin') return modal(`<h2>Dress the mannequin</h2><p>Put one of your looks on display.</p><div class="list"><button data-home="in-man" data-v="${q.i}:now"><b>What you’re wearing</b><em>Use</em></button>${S.saves.map((l, i) => l ? `<button data-home="in-man" data-v="${q.i}:${i}"><b>Saved look ${i + 1}</b><em>Use</em></button>` : '').join('')}</div><div class="row"><button data-x>Close</button></div>`);
  if (d.use === 'tank' || d.use === 'petbed') { if (!o.pet) return toast(d.use === 'tank' ? 'Adopt an axolotl in the yard' : 'Adopt a pet in the yard'); o.pet.joy = 1.4; me.play('clap', 1.1); burst(q.x, d.h + .3, q.z); Snd.fx('pet'); return toast(PETS[d.use === 'tank' ? 'axolotl' : hs().pets[o.pi].k].say + '!'); }
  if (d.use === 'fridge') return recipeMenu();
  if (d.use === 'strut') { const [x, z] = at(-2.1, 0); P.x = x; P.z = z; P.a = q.r + PI / 2; orbit.a = P.a + PI * .8; P.walk = { t: 0, a: P.a }; Snd.fx('cheer'); return; }
  let [sx, sz] = [0, 0]; if (d.seat) [sx, sz] = d.seat.map(p => [p, Math.hypot(at(...p)[0] - P.x, at(...p)[1] - P.z)]).sort((a, b) => a[1] - b[1])[0][0]; const [x, z] = d.lie ? at(P.x * c - P.z * s > q.x * c - q.z * s ? d.w * .22 : -d.w * .22, .78) : at(sx, sz);
  P.sit = { x, z, y: d.lie ? d.sh + .1 : d.sh + .09 - .55, a: q.r + (d.face || 0), lie: !!d.lie, keys: d.use === 'piano', t: 0, n: 0 }; me.play(d.lie ? 'lie' : P.sit.keys ? 'keys' : 'sit', 1e9); Snd.duck = P.sit.keys; Snd.route(); Snd.fx('wear');
}
function getUp() { if (!P.sit) return; P.sit = null; me.pose = null; me.root.rotation.set(0, P.a, 0); Snd.duck = false; Snd.route(); }
function insideClick(a, v) {
  if (a === 'rec') { spin33(+v); if (PT && Net.on) Net.send({ k: 'pr', v: +v }); $('modal').hidden = true; toast(TRACKS[v][0]); } if (a === 'man') { const [i, w] = v.split(':'), q = rec(+i), l = w === 'now' ? S.look : S.saves[w]; if (q && l) { q.l = copy(l); save(); syncInside(); $('modal').hidden = true; Snd.fx('wear'); } }
}
function insideFrame(dt) {
  for (const [, e] of dec.g) if (e.o.up) e.o.up(time, dt); partyFrame(dt); if (mode === 'inside') { inside.userData.cut.scale.y = 1; inside.userData.shaft.visible = true; sidesFor(); if ($('modal').hidden || true) Snd.ear(P.x, 1.6, P.z, P.x - cam.position.x, P.z - cam.position.z); }
  const t = P.sit; if (t && mode === 'inside') {
    t.t += dt; if (t.t > .3 && (me.speed > .35 || me.air)) return getUp(); me.root.rotation.order = 'YXZ'; me.root.position.set(t.x, t.y, t.z); me.root.rotation.set(t.lie ? -PI / 2 : 0, t.a, 0); if (!me.pose) me.play(t.lie ? 'lie' : t.keys ? 'keys' : t.soak ? 'soak' : 'sit', 1e9);
    if (t.keys && Snd.ctx && t.t > t.n) { const ch = [[48, 60, 64, 67, 71], [45, 57, 60, 64, 67], [50, 57, 62, 65, 69], [43, 55, 59, 62, 65]][Math.floor(t.t / 2.4) % 4], n = Math.round(t.n / .3) % 8, hz = m => 440 * 2 ** ((m - 69) / 12), now = Snd.ctx.currentTime; if (n === 0) Snd.note(hz(ch[0]), now, 1.8, 'triangle', .2, Snd.out, 1400); Snd.note(hz(ch[1 + (n * 3) % 4] + (n % 4 === 3 ? 12 : 0)), now, 1.1, 'triangle', .15, Snd.out, 3200); t.n += .3; }
  }
  const q = P.climb; if (q && mode === 'inside') { // up or down the steps, then the other floor
    q.t += dt; const k = clamp(q.t / 1.9), z = q.up ? lerp(-1.75, -5.3, k) : lerp(-5.6, -2.3, k); P.x = lerp(P.x, 2.32, 1 - Math.exp(-dt * 9)); P.z = z; P.a = q.up ? PI : 0; P.y = q.up ? clamp((-2 - z) / 3.4) * 3.1 : -clamp((z + 5.4) / 3.4) * 3.1; me.root.position.set(P.x, P.y, P.z); me.root.rotation.set(0, P.a, 0); me.update(dt, 1.9, true); orbit.a = turn(orbit.a, P.a + PI + (q.up ? -.35 : .5), dt * 3);
    if (k === 1 && !q.gone) { q.gone = 1; const up = q.up; fade(() => { if (mode === 'inside') up ? goInside(.6, -5.4, -.1, 1) : goInside(2.1, -1.1, -.2, 0); }); }
  }
  const w = P.walk; if (w && mode === 'inside') { w.t += dt; if (w.t < 2.4) { P.x += Math.sin(w.a) * 1.65 * dt; P.z += Math.cos(w.a) * 1.65 * dt; me.root.position.set(P.x, .05, P.z); me.update(dt, 1.5, true); } else { P.walk = null; me.play(pick(['vogue', 'power', 'star', 'kiss']), 2.4); Snd.fx('shutter'); burst(P.x, 1.9, P.z, 8); } }
}
on('bDec', decorate);

/* ---------- decorating contests: a bare house, a theme, a budget, then a tour of everyone's work ---------- */
const AXO = [{ k: 'axolotl', c: '#ffb3cf', n: 'Bubbles' }], bare = th => ({ kind: 'contest', th, n: S.name, wins: 4, snaps: [], cash: 0, home: { items: [], fin: {}, fown: [], rec: -1, pets: AXO, pal: -1 } });
function contestMenu() { modal(`<h2>Room Rumble</h2><p>You get a bare house, a theme and a budget. Decorate it to fit the theme, then tour three rivals’ houses and see who wins. You don’t need to own a house, and the budget isn’t your own money.</p>${Net.on ? '<div class="row" style="margin:0 0 12px"><button class="go" data-net="room">Decorate against your friends</button></div>' : ''}<div class="list">${CONTESTS.map((s, i) => { const lock = S.fame < s.fame, poor = S.money < s.fee; return `<button data-contest="${i}" ${lock || poor ? 'disabled' : ''}><b>${s.n}</b><em>${cash(s.prize[0])}</em><span>${s.d}</span><i>${lock ? `Needs ${s.fame} fame` : s.fee ? cash(s.fee) + ' entry' : 'Free'}</i></button>`; }).join('')}</div><label class="c"><input type="checkbox" id="relax" ${S.relaxed ? 'checked' : ''}>No timer while I decorate</label><div class="row"><button data-x>Not now</button></div>`); }
function openRoom(th, money, secs, done) { // straight into decorating an empty house
  HM = bare(th); goInside(0, 3.4, PI); HM.cash = money; HM.end = secs ? time + secs : 0; HM.done = () => { HM.done = () => { }; HM.end = 0; letGo(); done(HM); }; syncInside(); dec.tab = 'living'; decorate(); toast(th.n);
}
function startContest(i) {
  const s = CONTESTS[i]; if (S.money < s.fee || S.fame < s.fame) return; if (s.fee) pay(-s.fee); $('modal').hidden = true; let th; do th = pick(DESIGNS); while (th === lastTheme); lastTheme = th;
  fade(() => { if (mode === 'town') toTown(); openRoom(th, s.cash, S.relaxed ? 0 : 300, mine => fade(() => play(rumble(s, i, th, mine)))); });
}
const COLOURED = Object.values(DECOR).filter(d => d.price && d.k !== 'photos');
function autoRoom(th, q, money) { // a rival's house. q (0-1) is how well they follow the theme
  const keep = HM, held = dec.held, R = HM = bare(th), zones = { living: [-5.6, 8.6, .2, 5.2], mid: [-2.7, 2.7, -6.1, -.8], bed: [-8.8, -3.4, -6.1, -1], kitchen: [3.4, 8.8, -5.4, -1] }, on = () => Math.random() < q; dec.held = null; R.cash = money;
  const rand = (a, b) => a + Math.random() * (b - a), put = (k, zone) => {
    const d = DECOR[k]; if (!d || R.cash < d.price || d.price > money * (th.want[k] ? .4 : .14) || d.one && R.home.items.some(o => o.k === k)) return; const it = { i: R.home.items.length, k, p: 1, x: 0, z: 0, y: 0, r: 0, s: 0, c: on() ? pick(th.cs) : Math.random() < .5 ? d.c : pick(COLORS) };
    for (let n = 0; n < 40; n++) {
      if (d.how === 'wall') { const s = it.s = n % 4, w = SIDE[s], u = (s === 0 || s === 3) ? rand(-8, 8) : rand(-6, 6); it.r = w.r; it.y = clamp(1.8, d.h / 2 + .15, 3.1 - d.h / 2); it.x = (s === 0 || s === 3 ? u : w.x) + Math.sin(w.r) * d.d / 2; it.z = (s === 0 || s === 3 ? w.z : u) + Math.cos(w.r) * d.d / 2; }
      else if (d.how === 'ceil') { it.x = rand(-2, 4); it.z = rand(0, 3); it.y = ROOM.h; }
      else if (d.how === 'top') { const t = placed().filter(o => DECOR[o.k].surf); if (!t.length) return; const o = pick(t), e = DECOR[o.k], a = rand(-.36, .36) * e.w, b = rand(-.25, .25) * e.d, c = Math.cos(o.r), s = Math.sin(o.r); it.x = o.x + a * c + b * s; it.z = o.z - a * s + b * c; it.y = e.surf; }
      else {
        const z = zones[zone || pick(['living', 'living', 'mid'])]; it.r = pick([0, PI / 2, PI, -PI / 2]); it.x = rand(z[0], z[1]); it.z = rand(z[2], z[3]);
        const by = k === 'chair' ? 'table' : k === 'stool' ? 'island' : 0, t = by && placed().filter(o => o.k === by); if (t && t.length) { const o = pick(t), e = DECOR[by], sd = pick([1, -1]); it.x = o.x + pick([-.45, .45]); it.z = o.z + sd * (e.d / 2 + .12); it.r = sd > 0 ? PI : 0; }
        else if (d.how === 'floor' && n < 26 && k !== 'plant') { const w = zone === 'bed' ? n % 2 : zone === 'kitchen' ? 2 : pick([1, 2, 3, 0]); it.r = SIDE[w].r; if (w === 1) it.x = -9 + d.d / 2 + .04; if (w === 2) it.x = 9 - d.d / 2 - .04; if (w === 0) it.z = -6.5 + d.d / 2 + .04; if (w === 3) it.z = 6.5 - d.d / 2 - .04; }
      }
      if (d.how === 'rug' && placed().some(o => DECOR[o.k].how === 'rug' && hitBox(foot2(it), foot2(o)))) continue;
      if (fits(it)) { R.home.items.push(it); R.cash -= d.price; return true; }
    }
  };
  for (const z in ROOMS) if (on() || Math.random() < .3) R.home.fin[z] = { w: on() ? pick(th.walls) : pick(Object.keys(WALLS)), f: on() ? pick(th.floors) : pick(Object.keys(FLOORS)) };
  const want = Object.keys(th.want).sort((a, b) => th.want[b] - th.want[a] + Math.random() - .5), zoneFor = k => DECOR[k].tab === 'bed' && k !== 'bean' ? 'bed' : DECOR[k].tab === 'kitchen' ? 'kitchen' : 0, order = { rug: 0, floor: 1, ceil: 2, wall: 3, top: 4 }, list = want.filter(k => Math.random() < q * 1.05 - .1);
  for (const k of ['stool', 'chair', 'bean', 'plant']) if (list.includes(k)) list.push(k, k); const plain = COLOURED.filter(d => !th.want[d.k] && d.how !== 'rug'); while (list.length < 17 + q * 6) list.push(pick(plain).k); if (!list.some(k => DECOR[k].how === 'rug')) list.push(pick(['rugr', 'rugb', 'runner'])); if (!list.some(k => DECOR[k].tab === 'bed' && k !== 'bean')) list.push('bed', 'night'); if (!list.some(k => DECOR[k].tab === 'kitchen')) list.push('table', 'chair', 'chair');
  list.sort((a, b) => order[DECOR[a].how] - order[DECOR[b].how] || DECOR[b].w - DECOR[a].w); for (const k of list) put(k, zoneFor(k)); HM = keep; dec.held = held; return R.home;
}
let tourA = 0;
function tourOn(home, th, n) { HM = Object.assign(bare(th), { home, n, kind: 'tour' }); syncInside(); }
function openTour() { decOff(); mode = 'tour'; go(inside); show(); setHud(false); me.root.visible = false; if (live.pal) live.pal.root.visible = false; $('bar').style.left = ''; cam.fov = 34; cam.near = 2; shift(0, 0); tourA = -.5; inside.userData.cut.scale.y = .28; inside.userData.shaft.visible = false; Snd.music('inside'); }
function tourFrame(dt) { tourA += dt * .14; const f = W / H, d = 25 * Math.max(1, 1.42 / f), p = .82; cam.position.set(Math.sin(tourA) * Math.cos(p) * d, Math.sin(p) * d, Math.cos(tourA) * Math.cos(p) * d); cam.lookAt(0, .2, 0); shift(0, f < 1 ? -20 : H < 520 ? 44 : 14); sidesFor(); }
const hearts5 = (t, r, n) => `<b>${t}</b><div>${[1, 2, 3, 4, 5].map(i => `<button aria-label="${i} hearts" data-r="${i}">${heart(i <= r)}</button>`).join('')}</div>${n || ''}`;
async function rumble(s, tier, th, mine) {
  const names = NAMES.slice().sort(() => Math.random() - .5), field = [0, 1, 2].map(i => ({ n: names[i], home: autoRoom(th, s.q + (Math.random() - .5) * .2, s.cash), rate: 3 })), my = mine.home; openTour();
  for (const r of field) {
    tourOn(r.home, th, r.n); bar(r.n + '’s house', th.n); Snd.fx('good'); await wait(1.2); let done = false; $('rate').innerHTML = hearts5(`Does it fit ${th.n}?`, 0); $('rate').hidden = false;
    $('rate').onclick = e => { const b = e.target.closest('button'); if (!b || done) return; done = true; r.rate = +b.dataset.r; $('rate').innerHTML = hearts5(`Does it fit ${th.n}?`, r.rate); Snd.fx('good'); }; await until(() => done); await wait(.5); $('rate').hidden = true;
  }
  tourOn(my, th, S.name); bar('Your house', 'The judges are looking around'); Snd.fx('cheer'); await wait(4.5);
  const table = field.map(r => { const q = scoreRoom(r.home, th); return { n: r.n, home: r.home, m: q.theme, v: clamp(roomScore(q) + (r.rate - 3) * 1.5, 5, 99) }; }); const q = scoreRoom(my, th); table.push({ n: S.name, home: my, me: true, m: q.theme, v: clamp(roomScore(q), 3, 100) }); table.sort((a, b) => b.v - a.v);
  await roomEnd(table, s.prize, 1 + tier * .6, th, q, contestMenu);
}
async function roomEnd(table, prizes, mult, th, q, again) {
  const pos = table.findIndex(t => t.me), prize = perk(prizes[pos]), fame = Math.round([6, 4, 2, 1][pos] * mult); wellUp({ fun: 16 }, true); if (!pos) S.rooms++; S.fame += fame; pay(prize, true); tourOn(table[0].home, th, table[0].n); bar(table[0].me ? 'You win!' : table[0].n + ' wins!', th.n); Snd.fx('cheer'); Snd.fx(pos ? 'good' : 'win'); await wait(3);
  const say = (v, a) => a[v > .75 ? 0 : v > .42 ? 1 : 2], J = [['Furniture', q.style, ['Every piece tells the story.', 'Good start. Add more that suits the theme.', `Think: ${th.hint.toLowerCase()}.`]], ['Theme colours', q.colour, ['The colours sing together.', 'Close. Recolour a few more pieces.', 'Tap a piece to change its colour to one from the theme.']], ['Walls and floors', q.fin, ['The perfect backdrop.', 'One more room could use a makeover.', 'Try new paint and floors to set the mood.']], ['Every room', q.used, ['The whole house feels lived in.', 'Some rooms need a little more.', 'Decorate the bedroom and the kitchen too.']], ['Finishing touches', q.touch, ['Lovely little details.', 'Nearly there. Add a rug, a lamp or a picture.', 'Rugs, lights, plants and pictures all count.']]];
  modal(`<h2>${['You won!', 'Second place', 'Third place', 'Fourth this time'][pos]}</h2><p>Your house was a <b>${Math.round(q.theme * 100)}% match</b> for ${th.n}. You earned ${cash(prize)} and ${fame} fame.</p><div class="rank">${table.map((t, i) => `<div class="${t.me ? 'me' : ''}"><b>${i + 1}</b><span>${esc(t.n)}<small>${Math.round(t.m * 100)}% on theme</small></span><b>${t.v.toFixed(1)}</b><span>${cash(prizes[i])}</span></div>`).join('')}</div><p class="fit">${q.on.length ? `<b>On theme:</b> ${q.on.join(', ')}. ` : ''}${q.off.length ? `<b>Off theme:</b> ${q.off.join(', ')}. ` : ''}<b>Theme colours:</b> ${th.cs.map(c => `<i style="background:${c}"></i>`).join('')}</p><div class="jud">${J.map(([n, v, a]) => `<div><b><span>${n}</span><span>${(v * 10).toFixed(1)}</span></b><u><i style="width:${v * 100}%"></i></u>${say(v, a)}</div>`).join('')}</div><div class="row"><button class="go" data-do="next">Another contest</button><button data-do="town">Back to town</button></div>`);
  modal.next = () => fade(() => { toTown(); again(); });
}
// with friends: everyone decorates the same theme at once, then all screens tour the houses together
function roomCalled(m) {
  const th = DESIGNS[m.th | 0]; if (!th || !Array.isArray(m.ids)) return; if (mode === 'studio' && !brief) { strip(draft); S.look = copy(draft); save(); } endParty(); cancel(); lastTheme = th; $('modal').hidden = true;
  const F = FS = { room: true, th, ids: m.ids.slice(0, 4).map(Number), looks: new Map(), out: new Set(), votes: [], got: [], line: null, step: -1, at: -1, done: -1, table: null }; ready(false); for (const p of Net.players.values()) p.ready = false;
  fade(() => { if (FS !== F) return; for (const d of extras) d.dispose(); extras = []; clearCoins(); act = null; walkCam = null; brief = null; clockEnd = 0; $('lanes').hidden = true; decOff(); openRoom(th, 3600, 240, my => { if (FS !== F) return toTown(); F.looks.set(Net.id, my.home); if (!Net.host) Net.send({ k: 'rk', h: packHome(my.home, 0) }); openTour(); tourOn(my.home, th, S.name); bar('Your house is ready', 'Waiting for your friends to finish'); }); });
}
async function directRooms(F) { // host only
  const t0 = time; await until(() => F.ids.every(i => F.looks.has(i) || absent(F, i)) || time > t0 + 262); const line = F.ids.filter(i => F.looks.has(i) && !absent(F, i)).map(i => ({ id: i, n: i ? palName(i) : Net.hello().n, home: F.looks.get(i) })), names = NAMES.slice().sort(() => Math.random() - .5);
  while (line.length < 4) line.unshift({ id: -1, n: names.pop(), home: autoRoom(F.th, .55, 3600) }); line.forEach((w, i) => Net.send({ k: 'rr', i, id: w.id, n: w.n, h: packHome(w.home, 0) })); Net.send({ k: 'run' }); lineRooms(line); await wait(1.6);
  for (let i = 0; i < 4; i++) { const w = F.line[i]; F.step = i; Net.send({ k: 'w', i }); await until(() => F.done >= i); const t = time; await until(() => F.ids.every(q => q === w.id || absent(F, q) || F.votes[i].has(q)) || time > t + 18); await wait(.6); }
  const table = F.line.map((w, i) => { const v = [...F.votes[i].values()], fans = v.length ? v.reduce((a, b) => a + b, 0) / v.length : 3; return { i, v: clamp(roomScore(scoreRoom(w.home, F.th)) * .9 + fans * 2, 3, 100) }; }).sort((a, b) => b.v - a.v); Net.send({ k: 'end', table }); F.table = table;
}
function lineRooms(line) { const F = FS; F.line = line.slice(0, 4); F.votes = F.line.map(() => new Map()); if (F.line.length < 4) return toTown(); fade(() => { if (FS === F) play(roomTour(F)); }); }
async function roomTour(F) {
  openTour(); toast('House tour');
  for (let i = 0; i < 4; i++) {
    const w = F.line[i], mine = w.id === Net.id; await until(() => F.step >= i); F.at = i; $('rate').hidden = true; tourOn(w.home, F.th, w.n); bar(mine ? 'Your house' : w.n + '’s house', mine ? 'Your friends are scoring it' : w.id < 0 ? 'A rival from the neighbourhood' : F.th.n); Snd.fx('good'); await wait(mine ? 3 : 1.4); F.done = i;
    if (!mine) { let r = 0; const draw = () => { $('rate').innerHTML = hearts5(`Does it fit ${F.th.n}?`, r, r ? 'Waiting for the others' : ''); }; draw(); $('rate').hidden = false; $('rate').onclick = e => { const b = e.target.closest('button'); if (!b || r) return; r = +b.dataset.r; draw(); Snd.fx('good'); if (Net.host) vote(0, i, r); else Net.send({ k: 'rt', i, r }); }; }
    await until(() => F.step > i || F.table);
  }
  $('rate').hidden = true; const table = F.table.map(t => { const w = F.line[t.i | 0]; return w && { n: w.n, home: w.home, me: w.id === Net.id, m: scoreRoom(w.home, F.th).theme, v: nums(t.v, 0, 100) }; }).filter(Boolean); if (table.length < 4 || !table.some(t => t.me)) return toTown(); FS = null; await roomEnd(table, FPRIZE, 1.3, F.th, scoreRoom(table.find(t => t.me).home, F.th), friendsMenu);
}

/* ---------- house parties: friends come round, or the neighbours do ---------- */
const parties = new Map(), PLEN = 150; // friends' houses that are open right now: id -> { home, wins, snaps }
function spin33(v) { if (!TRACKS[v]) return; hs().rec = Snd.disc = v; Snd.song(v); if (!HM) save(); }
function partyMenu() {
  if (PT) return modal(`<h2>End the party?</h2><p>${Net.on && Net.players.size ? 'Your friends will go back to town.' : 'Your guests will head home, and you keep the tips so far.'}</p><div class="row"><button class="go" data-x>Keep dancing</button><button data-party="end">End it</button></div>`);
  const f = Net.on && Net.players.size; modal(`<h2>Throw a party</h2><p>${f ? 'Everyone in your room gets an invitation to your house. They can look around, sit down, play the piano, change the record and dance. Only you can move the furniture. When you dance together, the mood goes up and you all earn money.' : 'Five neighbours come round for two and a half minutes. They will ask for things, such as a song or a dance. Say yes to keep the mood up and earn tips.'}</p>${f ? '' : `<p>${Net.on ? 'Nobody else is in your room yet, so the neighbours are coming.' : 'Want real friends there? Open a room with the friends button first.'}</p>`}<div class="row"><button class="go" data-party="start">Open the door</button><button data-x>Not now</button></div>`);
}
function partyClick(a, v) { if (a === 'menu') partyMenu(); if (a === 'start') startParty(); if (a === 'end') { $('modal').hidden = true; endParty(true); } if (a === 'go') goParty(+v); }
function startParty() {
  if (PT || HM || mode !== 'inside') return; $('modal').hidden = true; const friends = Net.on && Net.players.size; PT = { mine: true, id: Net.on ? Net.id : 0, friends: !!friends, n: S.name, t: 0, mood: friends ? 0 : 20, tips: 0, yes: 0, guests: [], req: null, next: 7, sent: '', st: 0, gifts: 0 };
  if (!friends) { const names = NAMES.slice().sort(() => Math.random() - .5); for (let i = 0; i < (touch ? 4 : 5); i++) { const doll = new Doll(randomLook()); doll.root.visible = false; IN[0].add(doll.root); PT.guests.push({ doll, n: names[i], x: 0, z: 6, a: PI, tx: [0, -2.6, 2.6, -4.2, 4.4][i], tz: [2.6, 3.2, 3.4, 1, 1.4][i], v: 0, rest: 0, left: 9, at: 1 + i * 1.6, sit: null }); } }
  partyLight(true); Snd.fx('cheer'); toast('Party time!'); if (friends) sendParty();
}
function endParty(show) { // from any way out of the house
  const p = PT; if (!p) return; PT = null; partyLight(false); for (const g of p.guests) { g.doll.dispose(); } $('bub').hidden = true; if (mode === 'inside') { $('bar').hidden = true; syncInside(); }
  if (p.mine) { if (p.friends) Net.send({ k: 'pz' }); else if (p.t > 20) { const w = p.mood / 100, fame = Math.round(1 + w * 4), bonus = Math.round(p.mood * clamp(p.t / PLEN)); S.fame += fame; pay(bonus, true); if (show) { Snd.fx('win'); modal(`<h2>${w > .8 ? 'Party of the year!' : w > .5 ? 'What a night!' : 'The guests went home early'}</h2><p>The mood ended at ${Math.round(p.mood)}%. You said yes to ${p.yes} ${p.yes === 1 ? 'request' : 'requests'}, and your guests left ${cash(p.tips + bonus)} and ${fame} fame.</p><p>${w > .8 ? '' : 'Dance near your guests, and give them what they ask for before they get bored. A record player, a piano and more seats give you more ways to please them.'}</p><div class="row"><button class="go" data-x>Tidy up</button></div>`); } } }
}
const partyLight = v => IN.forEach(s => s && s.children.forEach(l => { if (l.isHemisphereLight || l.isDirectionalLight) { l.userData.full = l.userData.full || l.intensity; l.intensity = l.userData.full * (v ? .58 : 1); } }));
const partyOver = id => { parties.delete(id); if (PT && !PT.mine && PT.id === id) { toast('The party is over'); fade(toTown); } roomDraw(); };
function sendParty() { const h = JSON.stringify(packHome(S.home)); if (PT.sent === h) return; PT.sent = h; const m = h.length < 14000 ? packHome(S.home) : packHome(S.home, 0); Net.send({ k: 'pa', h: m }); const b = JSON.stringify([S.wins + S.rooms, S.snaps]); Net.send({ k: 'pb', w: S.wins + S.rooms, s: b.length < 14000 ? S.snaps : [] }); }
function partyMsg(f, m, p) {
  const k = m.k;
  if (k === 'pa') { const q = parties.get(f) || { wins: 0, snaps: [] }, first = !q.home; q.home = cleanHome(openHome(m.h)); q.home.gift = true; parties.set(f, q); if (PT && !PT.mine && PT.id === f && HM) { HM.home = q.home; syncInside(); } else if (first) { toast(p.n + ' is having a party!'); Snd.fx('good'); if (!FS && !PT && (mode === 'town' || mode === 'home' || mode === 'inside') && $('modal').hidden) modal(`<h2>You’re invited!</h2><p>${esc(p.n)} is having a house party.</p><div class="row"><button class="go" data-party="go" data-v="${f}">Go to the party</button><button data-x>Not now</button></div>`); } roomDraw(); }
  if (k === 'pb') { const q = parties.get(f); if (q) { q.wins = Math.max(0, m.w | 0); q.snaps = (Array.isArray(m.s) ? m.s : []).slice(0, 6).filter(s => s && s.l).map(s => ({ l: cleanLook(s.l), th: String(s.th).slice(0, 24) })); if (PT && !PT.mine && PT.id === f && HM) { HM.wins = q.wins; HM.snaps = q.snaps; syncInside(); } } }
  if (k === 'pz') partyOver(f); if (k === 'pr' && PT && pals.get(f) && pals.get(f).w === PT.id && mode === 'inside') { spin33(m.v | 0); toast(p.n + ' put on ' + (TRACKS[m.v | 0] || [''])[0]); }
}
function goParty(id) {
  const q = parties.get(id); if (!q || FS) return; $('modal').hidden = true; if (!Net.players.has(id)) return parties.delete(id);
  fade(() => { if (mode !== 'town') toTown(); endParty(); HM = { kind: 'visit', n: palName(id), home: q.home, wins: q.wins, snaps: q.snaps, cash: 0 }; PT = { mine: false, id, friends: true, n: palName(id), t: 0, mood: 0, guests: [], req: null, gifts: 0 }; goInside(0, 4.7, PI); partyLight(true); toast(palName(id) + '’s house'); });
}
function sitPal(p) { const s = p.s && p.in === 2 ? p.s : null, r = p.doll.root; if (s) { const k = s[4] === 2 ? 'lie' : s[4] === 3 ? 'keys' : 'sit'; r.rotation.order = 'YXZ'; r.position.set(s[0], s[1], s[2]); r.rotation.set(k === 'lie' ? -PI / 2 : 0, s[3], 0); if (p.doll.pose !== k) p.doll.play(k, 1e9); p.down = true; } else if (p.down) { p.down = false; p.doll.pose = null; r.rotation.x = 0; } }
// what guests ask for. ok says whether you have given it to them yet
const nearG = (g, r = 3.4) => !FL && Math.hypot(P.x - g.x, P.z - g.z) < r, OOH = ['What a lovely home!', 'Who does your decorating?', 'Best party on Maple Lane!', 'I could move in here.', 'Is there cake?', 'My feet will hurt tomorrow. Worth it.'];
function askFor(g) {
  const have = k => placed().some(q => DECOR[q.k].use === k), o = [{ t: 'Dance with me!', ok: () => me.pose === 'dance' && nearG(g) }, { t: 'Strike a pose with me!', ok: () => ['vogue', 'peace', 'hip', 'kiss'].includes(me.pose) && nearG(g) }];
  if (have('record')) { let i; do i = Math.floor(Math.random() * TRACKS.length); while (i === Snd.cur); o.push(...Array(2).fill({ t: `Can you play ${TRACKS[i][0]}?`, ok: () => Snd.cur === i })); } if (have('piano')) o.push({ t: 'Play us something on the piano!', ok: () => P.sit && P.sit.keys }); if (placed().some(q => DECOR[q.k].seat && !DECOR[q.k].use)) o.push({ t: 'Come and sit with us!', ok: () => P.sit && !P.sit.keys && !P.sit.lie });
  const a = o.filter(q => q.t !== PT.last && !q.ok()); return a.length ? { g, ...pick(a), end: PT.t + 26 } : null;
}
function partySpot() { const r = PT && PT.req; if (!r || !nearG(r.g, 1.9)) return null; const k = r.t.startsWith('Dance') ? 'dance' : r.t.startsWith('Strike') ? 'vogue' : ''; return k ? { id: 'ask' + r.g.n + k, act: (k === 'dance' ? 'Dance with ' : 'Pose with ') + r.g.n, vb: k === 'dance' ? 'Dance' : 'Pose', go: () => emote(k) } : null; }
function partyFrame(dt) {
  const T = PT; if (!T || mode !== 'inside' && mode !== 'decor') return; if ($('modal').hidden) T.t += dt; const u = inside.userData;
  u.pts.forEach((p, i) => { p.color.setHSL((time * .13 + i * .27) % 1, .85, .55); p.intensity = 1.5 + .7 * Math.sin(time * 4 + i * 2); if (T.lit !== u) p.position.set([-3, 3, 7, 0][i], 2.6, [2.5, 3.5, 1, -2][i]); });
  if (T.mine && T.friends && (T.st += dt) > 1) { T.st = 0; sendParty(); }
  if (T.friends) {
    const n = [...pals.values()].filter(p => p.in === 2 && p.w === T.id), dance = me.pose === 'dance' && n.some(p => p.fl === FL && p.doll.pose === 'dance'); T.mood = clamp(T.mood + (dance ? 7 : -.6) * dt, 0, 100);
    if (T.mood >= 100) { T.mood = 0; if (T.gifts < 5) { T.gifts++; pay(120); toast('Dance floor bonus: ' + cash(120)); Snd.fx('cheer'); burst(P.x, 2, P.z, 10); } else toast('Legendary dancing!'); }
    if (mode === 'inside') { bar(T.mine ? 'Your party' : T.n + '’s party', n.length ? n.length === 1 ? 'Dance together to lift the mood' : `${n.length + 1} people here. Dance together!` : 'Waiting for guests'); mood(T.mood); } return;
  }
  if (T.t > PLEN) return endParty(true); if (FL) { if (T.req) T.req.end += dt; T.mood = clamp(T.mood - .35 * dt, 0, 100); $('bub').hidden = true; if (mode === 'inside') { bar('Your party', 'Your guests are downstairs'); mood(T.mood); } return; } let near = null, best = 2.4;
  for (const g of T.guests) {
    if (T.t < g.at) continue; const r = g.doll.root; r.visible = mode === 'inside' || mode === 'decor';
    if (T.req && T.req.g === g && nearG(g, 2.6) && !g.sit) { g.v = 0; g.a = turn(g.a, Math.atan2(P.x - g.x, P.z - g.z), dt * 5); if (me.pose === 'dance' && g.doll.pose !== 'dance') g.doll.play('dance', 4); }
    else if (g.rest > 0) { g.rest -= dt; g.v = 0; if (g.rest <= 0 && g.sit) { g.sit = null; g.doll.pose = null; } }
    else { const dx = g.tx - g.x, dz = g.tz - g.z; if (Math.hypot(dx, dz) < .35 || (g.left -= dt) < 0) mingle(g); else { g.a = turn(g.a, Math.atan2(dx, dz), dt * 4); g.v = 1.3; const ox = g.x, oz = g.z; g.x += Math.sin(g.a) * 1.3 * dt; g.z += Math.cos(g.a) * 1.3 * dt; collide(g, .28); if (Math.hypot(g.x - ox, g.z - oz) < .6 * dt) g.left -= dt * 6; } }
    if (!g.sit) for (const o of T.guests) if (o !== g && !o.sit && T.t > o.at) { const dx = g.x - o.x, dz = g.z - o.z, D = Math.hypot(dx, dz); if (D < .75) { g.x += (D ? dx / D : 1) * dt; g.z += (D ? dz / D : 0) * dt; collide(g, .28); } }
    r.rotation.x = 0; if (g.sit) { g.v = 0; if (g.doll.pose !== 'sit') g.doll.play('sit', 1e9); r.position.set(g.sit.x, g.sit.y, g.sit.z); r.rotation.y = g.sit.a; } else { r.position.set(g.x, 0, g.z); r.rotation.y = g.a + (g.doll.pose === 'twirl' ? g.doll.poseT * 7 : 0); } g.doll.update(dt, g.v); const d = Math.hypot(P.x - g.x, P.z - g.z); if (g.line && d < best) { best = d; near = g; }
  }
  if (me.pose === 'dance' && T.guests.some(g => T.t > g.at && nearG(g))) T.mood += 2.2 * dt; T.mood = clamp(T.mood - .35 * dt, 0, 100);
  if (T.req) { if (T.req.ok()) { const g = T.req.g, tip = 20 + Math.round(T.mood / 20) * 10; T.last = T.req.t; T.req = null; T.next = T.t + 3 + Math.random() * 3; T.yes++; T.mood = clamp(T.mood + 14, 0, 100); T.tips += tip; pay(tip); toast(`${g.n} tipped ${cash(tip)}`); burst(g.x, 2, g.z, 7); if (!g.sit) g.doll.play('cheer', 1.6); } else if (T.t > T.req.end) { T.last = T.req.t; T.req = null; T.next = T.t + 4; T.mood = clamp(T.mood - 6, 0, 100); } }
  else if (T.t > T.next && T.t < PLEN - 12) { const l = T.guests.filter(g => T.t > g.at + 3); T.req = l.length ? askFor(pick(l)) : null; T.next = T.t + 2; if (T.req) Snd.fx('good'); }
  if (mode !== 'inside') return; const l = Math.max(0, PLEN - T.t); bar('Your party', `${T.req ? T.req.g.n + ': “' + T.req.t + '”' : 'Mingle, dance and listen out for requests'} ${Math.floor(l / 60)}:${String(Math.floor(l % 60)).padStart(2, '0')}`); mood(T.mood);
  const g = T.req ? T.req.g : near, b = $('bub'); if (g && $('modal').hidden) { const s = g.sit, v = V(s ? s.x : g.x, s ? 1.75 : 2.15, s ? s.z : g.z).project(cam); b.hidden = v.z > 1 || Math.abs(v.x) > 1.05; b.textContent = T.req ? T.req.t : g.line; b.style.left = clamp((v.x + 1) / 2 * W, 8, W - 240) + 'px'; b.style.top = clamp((1 - v.y) / 2 * H - 40, 130, H - 160) + 'px'; } else b.hidden = true;
}
const mood = v => { $('bar').insertAdjacentHTML('beforeend', `<div class="mood"><i style="width:${Math.round(v)}%"></i></div>`); };
function mingle(g) { // arrived somewhere: enjoy it for a while, then pick the next place
  g.v = 0;
  if (g.go) { const q = g.go; g.go = null; g.rest = 4 + Math.random() * 6; if (q.seat) { g.sit = q.seat; g.doll.play('sit', 1e9); g.line = pick(OOH); return; } g.a = Math.atan2(q.x - g.x, q.z - g.z); g.line = pick([`I love your ${DECOR[q.k].n.toLowerCase()}!`, `Where did you find that ${DECOR[q.k].n.toLowerCase()}?`]); g.doll.play(pick(['peace', 'clap', 'hip']), 2); g.left = 12; return; }
  if (!g.rested) { g.rested = 1; g.rest = 3 + Math.random() * 6; g.line = Math.random() < .5 ? pick(OOH) : g.line; g.doll.play(Math.random() < .7 ? 'dance' : pick(['peace', 'vogue', 'cheer', 'twirl']), g.rest); return; }
  g.rested = 0; g.left = 12; const open = placed().filter(q => zoneOf(q) !== 'bed' && !(q.x < -5.8 && q.z > 2)), seats = open.filter(q => DECOR[q.k].seat && !DECOR[q.k].use), a = Math.random();
  if (a < .28 && seats.length) { const q = pick(seats), d = DECOR[q.k], [sx, sz] = pick(d.seat), c = Math.cos(q.r), s = Math.sin(q.r), x = q.x + sx * c + sz * s, z = q.z - sx * s + sz * c, near = (o) => Math.hypot(o.x - x, o.z - z) < .5; if (!PT.guests.some(o => o.sit && near(o.sit)) && !(P.sit && near(P.sit))) { const f = d.d / 2 + .45, ang = q.r + (d.face || 0); g.tx = x + Math.sin(ang) * f; g.tz = z + Math.cos(ang) * f; g.go = { seat: { x, z, y: d.sh + .09 - .55, a: ang } }; return; } }
  if (a < .6 && open.length) { const q = pick(open), d = DECOR[q.k], f = Math.max(d.w, d.d) / 2 + .6; if (d.how !== 'top') { g.tx = clamp(q.x + Math.sin(q.r) * f, -5.4, 8.4); g.tz = clamp(q.z + Math.cos(q.r) * f, -5.6, 5.8); g.go = q; return; } }
  g.tx = -5 + Math.random() * 12; g.tz = .3 + Math.random() * 4.6;
}
on('bParty', partyMenu);

/* ---------- PS5 (or any standard) controller ---------- */
// Button numbers: 0 cross, 1 circle, 2 square, 3 triangle, 4 L1, 5 R1, 6 L2, 7 R2, 8 Create, 9 Options, 10 L3, 11 R3, 12-15 d-pad up, down, left, right
const GL = { 0: '✕', 1: '○', 2: '□', 3: '△', 4: 'L1', 5: 'R1' }, was = [], padState = { seen: false, blocked: false };
let cursor = null, cursorKey = '', navDir = '', navT = 0, hintNow = '', rumbler = null;
const dead = v => Math.abs(v) < .16 ? 0 : Math.sign(v) * (Math.abs(v) - .16) / .84;
const k = n => `<kbd>${n}</kbd>`;
function readPad() {
  let list = []; try { list = navigator.getGamepads ? [...navigator.getGamepads()] : []; padState.blocked = false; } catch (e) { padState.blocked = true; }
  list = list.filter(g => g && g.connected !== false && g.buttons.length > 9); if (!list.length) return null;
  const g = list.find(g => /dualsense|054c|playstation|wireless controller/i.test(g.id)) || list.find(g => g.mapping === 'standard') || list[0];
  const b = i => { const q = g.buttons[i]; return !!q && (q.pressed || q.value > .4); }, ax = i => g.axes[i] || 0;
  if (g.mapping === 'standard' || !/dualsense|054c/i.test(g.id)) return { g, b: Array.from({ length: 18 }, (_, i) => b(i)), a: [ax(0), ax(1), ax(2), ax(3)] };
  // some browsers pass the controller through unsorted: square first, and the d-pad as one axis
  const h = g.axes.length > 9 ? Math.round((ax(9) + 1) * 3.5) : 8, hat = s => h >= 0 && h < 8 && s.includes(h), o = [1, 2, 0, 3, 4, 5, 6, 7, 8, 9, 10, 11].map(b);
  return { g, b: o.concat([hat([7, 0, 1]), hat([3, 4, 5]), hat([5, 6, 7]), hat([1, 2, 3])]), a: [ax(0), ax(1), ax(2), ax(5)] };
}
function usePad(v) {
  if (pad.on === v) return; pad.on = v; document.body.classList.toggle('pad', v); $('near').dataset.p = ''; drawEmotes(); hintNow = '';
  if (!v) { setCursor(null); pad.x = pad.y = 0; pad.run = false; $('hint').hidden = true; } drawPoseKeys(); drawLaneKeys();
}
function drawPoseKeys() { $('poses').querySelectorAll('[data-p]').forEach(b => { const i = +b.dataset.p; b.innerHTML = (pad.on || touch ? k(GL[i]) : k(i + 1)) + POSEB[i][1]; }); }
function drawLaneKeys() { $('lanes').querySelectorAll('u').forEach((u, i) => { u.textContent = pad.on || touch ? ['□', '✕', '△', '○'][i] : LANE[i][0]; }); }
const buzz = { perfect: [.5, .8, 130], good: [.15, .5, 80], no: [.6, .1, 160], coin: [0, .35, 45], gem: [.3, .8, 160], win: [.7, .7, 380], buy: [.1, .5, 90], cheer: [.35, .2, 420] }, fx0 = Snd.fx;
Snd.fx = function (n) { fx0.call(Snd, n); const q = buzz[n]; if (pad.on && q && rumbler) try { const p = rumbler.playEffect('dual-rumble', { duration: q[2], strongMagnitude: q[0], weakMagnitude: q[1] }); if (p && p.catch) p.catch(() => { }); } catch (e) { } };

// A highlight that the d-pad or left stick moves between the buttons on screen
const seen = e => e.isConnected && !e.disabled && e.offsetParent !== null;
const keyFor = e => e.id + JSON.stringify(e.dataset);
function zone() {
  if (!$('modal').hidden) return [$('card')]; if (mode === 'studio' || mode === 'decor' && !dec.held && !dec.room) return [$('opts'), $('foot')]; if (!$('rate').hidden) return [$('rate')]; if (mode === 'copy' && !$('poses').hidden) return [$('poses')]; return null;
}
const btnsIn = z => [...z.querySelectorAll('button, a.btn, input[type=checkbox]')].filter(seen);
function setCursor(e, scroll) { if (cursor && cursor !== e) cursor.classList.remove('pf'); cursor = e; if (!e) return; cursorKey = keyFor(e); e.classList.add('pf'); if (scroll) e.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
function keepCursor(z) {
  if (cursor && seen(cursor) && z.some(q => q.contains(cursor))) return; const all = z.flatMap(btnsIn);
  setCursor(all.find(e => keyFor(e) === cursorKey) || (z[0].id === 'rate' ? all[2] : z[0].id === 'card' ? all.find(e => e.classList.contains('go')) : z[0].querySelector('.it[aria-pressed=true]')) || all[0] || null);
}
function move(z, d) {
  if (!cursor) return; const r = cursor.getBoundingClientRect(), here = z.find(q => q.contains(cursor)), v = d === 'up' || d === 'down';
  const best = (list, r) => { let b = null, s = 1e9; for (const e of list) { if (e === cursor) continue; const q = e.getBoundingClientRect(), gap = { right: q.left - r.right, left: r.left - q.right, down: q.top - r.bottom, up: r.top - q.bottom }[d]; if (gap < -6) continue; const off = v ? Math.max(0, q.left - r.right, r.left - q.right) : Math.max(0, q.top - r.bottom, r.top - q.bottom), mid = v ? Math.abs(q.left + q.right - r.left - r.right) / 2 : Math.abs(q.top + q.bottom - r.top - r.bottom) / 2; if (!v && off > 0) continue; const t = Math.max(0, gap) + off * 2.5 + mid * .25; if (t < s) { s = t; b = e; } } return b; };
  let n = best(btnsIn(here), r);
  if (!n && v && z.length > 1) { const o = z[here === z[0] ? 1 : 0]; if ((d === 'down') === (here === z[0])) { const f = o.getBoundingClientRect(); n = best(btnsIn(o).filter(e => { const q = e.getBoundingClientRect(); return q.bottom > f.top && q.top < f.bottom - 8; }), r); } }
  if (n) { setCursor(n, true); Snd.fx('tap'); }
}
function pause() { if (FS) return modal(`<h2>Leave the show?</h2><p>Your friends will carry on without you.</p><div class="row"><button class="go" data-x>Stay</button><button data-do="town">Leave</button></div>`); modal(`<h2>Take a break?</h2><p id="pz">Everything has stopped while you decide. If you leave now, this round won’t count.</p><div class="row"><button class="go" data-x>Keep going</button><button data-do="town">Leave</button></div>`); if (Snd.ctx && Snd.ctx.state === 'running') { Snd.hold(true); } }
const paused = () => !$('modal').hidden && !!$('pz');
function hint(h) { if (Snd.ctx && Snd.ctx.state !== 'running' && S.sound && !Snd.held) h += '<span>Click once for sound</span>'; if (h === hintNow) return; hintNow = h; $('hint').innerHTML = h; $('hint').hidden = !h; }
const tip = (...a) => a.map(([b, t]) => `<span>${k(b)}${t}</span>`).join('');
function pollPad(dt) {
  if (Snd.held && !paused()) { Snd.hold(false); }
  const p = readPad(); if (!p) { if (padState.seen) { padState.seen = false; usePad(false); if (mode !== 'title') toast('Controller disconnected'); } was.length = 0; return; }
  if (!padState.seen) { padState.seen = true; if (mode !== 'title') toast('Controller ready'); }
  rumbler = p.g.vibrationActuator && p.g.vibrationActuator.playEffect ? p.g.vibrationActuator : null;
  const [lx, ly, rx, ry] = p.a.map(dead), hit = i => p.b[i] && !was[i], any = p.b.some((v, i) => v && !was[i]);
  if (any || Math.hypot(lx, ly) > .3 || Math.hypot(rx, ry) > .3) usePad(true); if (!pad.on) { p.b.forEach((v, i) => was[i] = v); return; }
  const z = zone(), free = $('modal').hidden, walking = roam() && free, driving = mode === 'drive' && free;
  pad.x = walking || driving ? lx : 0; pad.gas = driving ? Math.max(p.b[7] ? 1 : 0, (p.g.buttons[7] || {}).value || 0) : 0; pad.brake = driving && p.b[6]; pad.y = walking ? ly : 0; pad.run = walking && (p.b[7] || p.b[10]);
  if (walking) { if (rx || ry) pad.look = 1.2; else pad.look -= dt; orbit.a -= rx * Math.abs(rx) * dt * 3.2; orbit.p = clamp(orbit.p + ry * Math.abs(ry) * dt * 1.9, .02, 1.1); if (p.b[4]) wheel(1 + dt * 1.2); if (p.b[5]) wheel(1 - dt * 1.2); }
  if (z) {
    keepCursor(z);
    const d = p.b[12] ? 'up' : p.b[13] ? 'down' : p.b[14] ? 'left' : p.b[15] ? 'right' : Math.hypot(lx, ly) < .5 ? '' : Math.abs(lx) > Math.abs(ly) ? (lx > 0 ? 'right' : 'left') : ly > 0 ? 'down' : 'up';
    if (d !== navDir) { navDir = d; navT = .38; if (d) move(z, d); } else if (d && (navT -= dt) < 0) { navT = .1; move(z, d); }
  } else { if (cursor) setCursor(null); cursorKey = ''; navDir = ''; }
  const press1 = () => { const c = cursor; if (c && seen(c)) c.click(); };
  if (mode === 'title') { hint(''); if (hit(0) || hit(9)) $('play').click(); }
  else if (!free) {
    $('card').scrollTop += ry * dt * 900; const x = $('card').querySelector('[data-x]') || $('card').querySelector('[data-do=town]'); hint(tip(['✕', 'Choose'], ['○', 'Back']));
    if (hit(0)) press1(); else if (x && (hit(1) || hit(9) && x.dataset.x !== undefined)) x.click();
  } else if (driving) { hint(tip(['R2', 'Gas'], ['L2', 'Brake, reverse'], ['Left stick', 'Steer'], ['✕', 'Horn'], ['○', 'Get out'])); if (hit(0)) Snd.fx('horn'); else if (hit(1)) getOut(); else if (hit(9)) $('bMenu').click(); }
  else if (mode === 'decor') decPad(p, dt, hit, press1, lx, ly, rx, ry);
  else if (mode === 'town' || mode === 'home' || mode === 'inside' || mode === 'shop') {
    hint(tip(['R2', 'Run'], ['✕', nearP ? nearP.vb || 'Go in' : 'Jump'], ['△', mode === 'inside' ? 'Decorate' : 'Places'], ['Options', 'Menu']));
    townKeys(hit);
  } else if (mode === 'dash') { hint(tip(['R2', 'Run'], ['✕', 'Jump'], ['Options', 'Pause'])); if (hit(0)) jump(); }
  else if (mode === 'studio') {
    spin += rx * dt * 3; zoom = clamp(zoom * (1 + ry * dt), .55, 1.6); const f = n => { const b = $('foot').querySelector(`[data-f=${n}]`); if (b && !b.disabled) b.click(); else Snd.fx('no'); };
    hint(tip(['✕', 'Try on'], ['L1 R1', 'Tabs'], ['□', 'Undo'], ['△', 'Buy look'], ['R3', 'Surprise me'], ['Options', brief ? 'Walk' : 'Wear it']));
    if (hit(0)) press1(); else if (hit(1)) { const b = $('foot').querySelector('[data-f=done]'); if (b) setCursor(b); } else if (hit(2)) f('undo'); else if (hit(3)) f('buy'); else if (hit(11)) f('rand'); else if (hit(9)) f('done');
    else if (hit(4) || hit(5)) { const i = TABS.findIndex(t => t[0] === tab), n = (i + (hit(5) ? 1 : TABS.length - 1)) % TABS.length; cursorKey = ''; setCursor(null); $('tabs').children[n].click(); }
  } else if (mode === 'show') {
    if (z) { hint(tip(['✕', 'Give hearts'])); if (hit(0)) press1(); }
    else if (act && act.player) { hint(''); for (let i = 0; i < 6; i++) if (hit(i)) tryPose(i); }
    else { const c = act && !act.fixed; hint(c ? tip(['✕', 'Skip ahead']) : ''); if (c && hit(0)) act.skip = true; }
  } else if (mode === 'copy') { hint(z ? tip(['✕', 'Choose']) : ''); if (z && hit(0)) press1(); }
  else if (mode === 'beat') { hint(''); [[14, 2], [13, 0], [12, 3], [15, 1]].forEach((q, l) => { if (q.some(hit)) press(l); }); }
  if (free && (hit(8) && brief && mode === 'studio' || hit(9) && ['show', 'dash', 'copy', 'beat', 'tour'].includes(mode)) && $('modal').hidden && !$('bQuit').hidden) pause();
  p.b.forEach((v, i) => was[i] = v);
}
const PADH = [['Left stick', 'Walk, or move through menus'], ['R2 or L3', 'Run'], ['Right stick', 'Look around, or turn your model'], ['✕', 'Jump, go in, choose'], ['○', 'Twirl, or go back'], ['□', 'Cheer, or undo'], ['△', 'Places, or buy your look'], ['L1 R1', 'Zoom, or switch tabs'], ['L2', 'Centre the camera'], ['D-pad', 'Emotes, or move through menus'], ['Options', 'Menu, pause, or finish styling']];
const padInfo = () => padState.blocked ? '<p><b>Controller</b> This browser is blocking controllers on this page.</p>' : padState.seen ? `<p><b>Controller connected</b></p><div class="ctl">${PADH.map(([a, b]) => `<span>${k(a)}</span><span>${b}</span>`).join('')}</div>` : '<p><b>Controller</b> Connect your PS5 controller by Bluetooth or USB, then press any button.</p>';

/* ---------- the same controller, drawn on a touch screen ---------- */
const centre = () => { orbit.a = P.a + PI; orbit.p = .24; };
function townKeys(hit) { if (hit(6)) centre(); if (hit(0)) { if (nearP) enter(nearP); else jump(); } else if (hit(3)) { if (mode === 'inside') decorate(); else $('bMap').click(); } else if (hit(9)) $('bMenu').click(); else if (hit(8)) $('bSnd').click(); else for (const [i, e] of PADE) if (hit(i)) emote(e); }
const vp = { a: [0, 0, 0, 0], b: [], tap: [], run: false, on: false };
{
  const B = (i, c, t, n) => `<button data-b="${i}" class="${c}" aria-label="${n}">${t}</button>`;
  $('vp').innerHTML = `<div class="sh l">${B(6, '', 'L2<small>Centre</small>', 'L2, centre the camera')}${B(4, '', 'L1<small>Zoom −</small>', 'L1, zoom out')}</div><div class="sh r">${B(5, '', 'R1<small>Zoom +</small>', 'R1, zoom in')}${B(7, '', 'R2<small>Run</small>', 'R2, run')}</div>
<div class="dp">${B(12, 'u', '', 'D-pad up, wave')}${B(14, 'le', '', 'D-pad left, blow a kiss')}${B(15, 'ri', '', 'D-pad right, dance')}${B(13, 'd', '', 'D-pad down, vogue')}</div>
<div class="st ls" data-s="0"><i></i></div><div class="st rs" data-s="2"><i></i></div>
<div class="fc">${B(3, 'u', '△<small>Places</small>', 'Triangle, places')}${B(2, 'le', '□<small>Cheer</small>', 'Square, cheer')}${B(1, 'ri', '○<small>Twirl</small>', 'Circle, twirl')}${B(0, 'd', '✕<small id="vx">Jump</small>', 'Cross, jump or go in')}</div>
<div class="mid">${B(8, '', 'Create<small>Sound</small>', 'Create, sound on or off')}${B(9, '', 'Options<small>Menu</small>', 'Options, menu')}</div>`;
}
// Each control remembers the finger holding it. A phone can swallow the message that a finger lifted (a swipe from the edge, a call, a screen opening),
// so whenever anything is touched the list of fingers really on the glass is checked, and a control whose finger has gone lets go
const ctl = [];
function vpClear() { for (const c of ctl) c.drop(); vp.a = [0, 0, 0, 0]; vp.b = []; vp.tap = []; vp.run = false; }
const TOUCHEV = 'ontouchstart' in window, NOPAS = { passive: false };
function control(el, down, move, up) {
  let id = null; const c = { get id() { return id; }, drop() { if (id === null) return; id = null; up(); }, take(k, p) { if (id !== null) return; id = k; down(p); }, slide(k, p) { if (id === k && move) move(p); } }; ctl.push(c);
  if (TOUCHEV) { el.addEventListener('touchstart', e => { const t = e.changedTouches[0]; c.take(t.identifier, t); }, NOPAS); el.addEventListener('touchmove', e => { for (const t of e.changedTouches) c.slide(t.identifier, t); }, NOPAS); for (const n of ['touchend', 'touchcancel']) el.addEventListener(n, e => { for (const t of e.changedTouches) if (t.identifier === id) c.drop(); }); }
  el.addEventListener('pointerdown', e => { if (TOUCHEV && e.pointerType === 'touch') return; e.preventDefault(); try { el.setPointerCapture(e.pointerId); } catch (x) { } c.drop(); c.take('p' + e.pointerId, e); }); el.addEventListener('pointermove', e => c.slide('p' + e.pointerId, e)); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(n, e => { if (id === 'p' + e.pointerId) c.drop(); });
}
const fingers = e => { const on = new Set([...e.touches].map(t => t.identifier)); for (const c of ctl) if (typeof c.id === 'number' && !on.has(c.id)) c.drop(); if (!e.touches.length && e.type !== 'touchstart') { ptr.clear(); pinch = 0; drag = null; } };
for (const n of ['touchstart', 'touchmove', 'touchend', 'touchcancel']) document.addEventListener(n, fingers, { capture: true, passive: true });
document.addEventListener('visibilitychange', () => { vpClear(); ptr.clear(); drag = null; }); addEventListener('pagehide', vpClear); addEventListener('orientationchange', vpClear);
$('vp').addEventListener('contextmenu', e => e.preventDefault());
for (const t of ['touchstart', 'touchmove', 'touchend']) $('vp').addEventListener(t, e => { if (e.cancelable) e.preventDefault(); }, NOPAS); // stops the same tap from also clicking whatever opens underneath, and the page from sliding
for (const b of document.querySelectorAll('#vp [data-b]')) { const i = +b.dataset.b; control(b, () => { vp.b[i] = vp.tap[i] = true; b.classList.add('dn'); }, null, () => { vp.b[i] = false; b.classList.remove('dn'); }); }
for (const s of document.querySelectorAll('#vp .st')) { // analog: the further you push, the faster you go
  const n = +s.dataset.s, dot = s.firstElementChild;
  const go = e => { const q = s.getBoundingClientRect(), R = q.width * .36; if (!R) return; let x = (e.clientX - q.left - q.width / 2) / R, y = (e.clientY - q.top - q.height / 2) / R; const m = Math.hypot(x, y); if (!n) { vp.run = m > 1.02; s.classList.toggle('dn', vp.run); } if (m > 1) { x /= m; y /= m; } vp.a[n] = x; vp.a[n + 1] = y; dot.style.transform = `translate(${x * R}px,${y * R}px)`; };
  control(s, go, go, () => { vp.a[n] = vp.a[n + 1] = 0; if (!n) vp.run = false; s.classList.remove('dn'); dot.style.transform = ''; });
}
const caps = [[0, 'Jump', 'Horn'], [1, 'Twirl', 'Get out'], [2, 'Cheer', 'Horn'], [6, 'Centre', 'Brake'], [7, 'Run', 'Gas']]; caps.now = false;
function pollTouch(dt) {
  const wheelOn = mode === 'drive', v = touch && !pad.on && (roam() || wheelOn) && $('modal').hidden;
  if (v !== vp.on) { vp.on = v; $('vp').hidden = !v; document.body.classList.toggle('vp', v); vpClear(); if (!pad.on) { pad.x = pad.y = 0; pad.run = false; } }
  if (!v) return; const [lx, ly, rx, ry] = vp.a.map(dead);
  if (caps.now !== wheelOn) { caps.now = wheelOn; for (const [i, a, b] of caps) document.querySelector(`#vp [data-b="${i}"] small`).textContent = wheelOn ? b : a; $('vx').parentNode.classList.remove('hot'); }
  if (wheelOn) { pad.x = lx; pad.gas = vp.b[7] ? 1 : Math.max(0, -ly - .35) * 1.5; pad.brake = !!vp.b[6]; shift(0, H > W ? H * .13 : 0); const t = vp.tap; vp.tap = []; if (t[0] || t[2]) Snd.fx('horn'); else if (t[1]) getOut(); else if (t[3]) $('bMap').click(); else if (t[9]) $('bMenu').click(); else if (t[8]) $('bSnd').click(); return; }
  pad.x = lx; pad.y = ly; pad.run = vp.run || !!vp.b[7]; if (rx || ry) pad.look = 1.2; else pad.look -= dt;
  orbit.a -= rx * Math.abs(rx) * dt * 3.2; orbit.p = clamp(orbit.p + ry * Math.abs(ry) * dt * 1.9, .02, 1.1); if (vp.b[4]) wheel(1 + dt * 1.2); if (vp.b[5]) wheel(1 - dt * 1.2);
  shift(0, H > W ? H * .13 : 0); const t = nearP && mode !== 'dash' ? nearP.vb || 'Go in' : 'Jump'; if ($('vx').textContent !== t) { $('vx').textContent = t; $('vx').parentNode.classList.toggle('hot', t !== 'Jump'); }
  const w3 = mode === 'inside' ? 'Decorate' : 'Places', b3 = document.querySelector('#vp [data-b="3"] small'); if (b3.textContent !== w3) b3.textContent = w3;
  const tap = vp.tap; vp.tap = []; const hit = i => tap[i]; if (mode !== 'dash') townKeys(hit); else if (hit(0)) jump(); else if (hit(6)) centre(); else if (hit(9)) pause(); else if (hit(8)) $('bSnd').click();
}

/* ---------- main loop ---------- */
function size() { W = innerWidth || 1; H = innerHeight || 1; R.setSize(W, H, false); cam.aspect = W / H; cam.clearViewOffset(); cam.updateProjectionMatrix(); } addEventListener('resize', size);
let prevT = 0, watchT = 0;
function step(dt) {
  const open = !$('modal').hidden; if (wasOpen && !open) grab(); wasOpen = open; if (paused()) return;
  time += dt; for (const j of jobs.slice()) { let ok = false; try { ok = j.f(); } catch (e) { jobs.splice(jobs.indexOf(j), 1); j.no(e); continue; } if (ok) { const i = jobs.indexOf(j); if (i >= 0) jobs.splice(i, 1); j.ok(); } }
  if (mode === 'title') { crowd(dt); me.root.position.set(2.0, 0, 11.5); me.root.rotation.y = -.25; if (!me.pose) me.play(pick(['hip', 'wave', 'peace', 'vogue']), 3); me.update(dt); const n = W / H < 1; cam.position.set(n ? 1.8 : .9, n ? 1.7 : 1.35, n ? 18 : 16); cam.lookAt(n ? 1.9 : .75, n ? .6 : 1.35, 10); const u = town.userData.sun; u.target.position.set(1, 0, 8); u.position.set(14, 24, 23); }
  else if (mode === 'decor') decorFrame(dt);
  else if (mode === 'tour') tourFrame(dt);
  else if (mode === 'drive') drive(dt);
  else if (roam()) { walk(dt); if (mode !== 'dash') nearby(); else $('near').hidden = true; coins.forEach((c, i) => { c.m.rotation.y = time * 3 + i; c.m.position.y = .9 + .1 * Math.sin(time * 4 + i); }); }
  else if (mode === 'studio' || mode === 'copy') studioFrame(dt); else if (mode === 'show') { showFrame(dt); confettiTick(dt); } else if (mode === 'beat') { beatFrame(dt); confettiTick(dt); }
  $('bParty').hidden = mode !== 'inside' || !!HM || !$('modal').hidden; $('bParty').textContent = PT ? 'End party' : 'Party'; $('bDec').hidden = mode !== 'inside' || !!HM || !$('modal').hidden || vp.on; $('bQuit').hidden = !(['show', 'dash', 'copy', 'beat'].includes(mode) || mode === 'studio' && brief || mode === 'tour' || mode === 'decor' && !!HM) || !$('modal').hidden;
  netFrame(dt); homeFrame(dt); shopFrame(dt); biteFrame(dt); wellFrame(dt);
  if (scene === town) { town.userData.tick(time); if (mode !== 'title') Snd.ear(P.x, 1.6, P.z, P.x - cam.position.x, P.z - cam.position.z); const q = 1 + .16 * Snd.thump(); for (const m of town.userData.cones) m.scale.set(q, q, 1 + (q - 1) * 4); }
}
function frame(t) { requestAnimationFrame(frame); const dt = Math.min(.05, (t - prevT) / 1000 || .016); prevT = t; pollPad(dt); pollTouch(dt); step(dt); cam.updateProjectionMatrix(); FX.render(scene, cam, scene === town ? 'town' : scene === home ? 'home' : scene === inside || scene === shopS ? 'inside' : scene === stage ? 'stage' : 'studio'); FX.watch((t - watchT) / 1000); watchT = t; for (const q of scene.userData.sway || []) q.value = time; }
async function boot() {
  try { await Promise.race([Promise.all([document.fonts.load("40px 'Bagel Fat One'"), document.fonts.load('700 16px Figtree')]), new Promise(r => setTimeout(r, 2500))]); } catch (e) { }
  FX.resize = size; FX.init(R, touch); FX.set(S.gfx || 'auto'); town = buildTown(); studio = buildStudio(); stage = buildStage(); const env = makeEnv(R); town.environment = studio.environment = stage.environment = env; boot.env = env; boot.out = town.environment = makeOutdoorEnv(R);
  thumbs = new THREE.Scene(); thumbs.background = C('#ffe9ee'); thumbs.environment = env; lightsFor(thumbs, .7, .6).castShadow = false;
  for (let i = 0; i < (touch ? 6 : 9); i++) { const a = i / 9 * TAU, d = new Doll(randomLook()); const n = { doll: d, x: Math.cos(a) * 7.5, z: Math.sin(a) * 7.5, a, tx: Math.cos(a + 1) * 9, tz: Math.sin(a + 1) * 9, left: 14, rest: 0 }; town.add(d.root); npcs.push(n); }
  go(town); size(); hud(); setHud(false); show(); $('hud').hidden = true; $('bFs').hidden = !(fsOK || touch); document.body.classList.toggle('touch', touch); $('play').textContent = Net.askRoom ? 'Join your friends' : S.met ? 'Keep playing' : 'Play'; $('pals').hidden = !!Net.askRoom || Net.askHost; requestAnimationFrame(frame);
  $('play').onclick = () => { if (touch && fsOK && !fsOn()) full(true); Snd.place = S.place; Snd.pin = S.song >= 0; if (Snd.pin) Snd.cur = S.song; Snd.start(); Snd.toggle(S.sound); $('title').remove(); $('hud').hidden = false; if (S.met) { toTown(); return goRoom(); } toTown(); modal(`<h2>Welcome to Strut Street</h2><p>You have ${cash(S.money)} and a head full of ideas. Visit the shops around the square, then follow the red carpet to the Runway Hall. The three games on the south side pay cash too.</p><label class="f">What should we call you?<input type="text" id="nm" maxlength="16" placeholder="Your runway name"></label><p>${touch ? 'Walk with the left stick and look around with the right one. At a red ring, press ✕ to go in.' : 'Walk with the arrow keys (or W A S D), hold Shift to run, drag to look around, and press E at a red ring to go in. A PS5 controller works too: press any button on it.'}</p><div class="row"><button class="go" data-x data-pend>Let’s go</button></div>`); S.met = true; };
}
window.__game = { goShop, get SH() { return SH; }, get DN() { return DN; }, get shopS() { return shopS; }, foodMenu, recipeMenu, eat, cook, wellMenu, useSpot, shopSpot, foodPic, photo, petPic, get FL() { return FL; }, takeStairs, FX, orbit, get PT() { return PT; }, get HM() { return HM; }, parties, startContest, startParty, autoRoom, scoreRoom: (h, t) => scoreRoom(h, t), roomScore, get dec() { return dec; }, goInside, decorate, get inside() { return inside; }, aimAt, fits, spots: () => insideSpot(), get home() { return home; }, get car() { return car; }, goHome, drive, homeSpot: () => nearP, live, Net, pals, get FS() { return FS; }, callShow, styled: () => finish(), get S() { return S; }, P, step, me, get mode() { return mode; }, enter, PLACES, startShow, toTown, get act() { return act; }, tryPose, press: l => press(l), pollPad, pollTouch, vp, get cursor() { return cursor; }, pad, get notes() { return notes; }, get coins() { return coins; }, get queue() { return queue; }, orbit };
boot();
})();
