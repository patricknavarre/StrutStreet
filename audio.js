// audio.js: the soundtrack (real tracks, in music/) plus synthesised sound effects.
// A third entry marks a song for the house: only the record player plays it, never a show or the town.
// Every runway show restarts its track from the top. Beat Strut keeps its own synth beat, because its steps are timed to it.
const TRACKS = [['Tech Closer', 'tech-closer'], ['Flat Tire', 'flat-tire'], ['Leave the Lights On', 'leave-the-lights-on'], ['Last Echo', 'last-echo'], ['Still Here', 'still-here'], ['Runway Ready', 'runway-ready'], ['Runway Ready 2', 'runway-ready-2'], ['Bouncy Bedtime', 'bouncy-bedtime', 'house'], ['Fuzzy Memories', 'fuzzy-memories', 'house']];
const Snd = {
  on: true, ctx: null, kind: null, bpm: 108, cur: 0, pin: false, held: false, dead: false, ready: false, urls: [], tok: 0, fails: 0,
  fair(i) { i %= TRACKS.length; while (TRACKS[i][2]) i = (i + 1) % TRACKS.length; return i; }, // the first song from i on that isn't kept for the house
  // one <audio> element, first played inside a tap so phones allow it from then on
  openDeck() {
    const a = this.el = new Audio(); a.preload = 'auto'; a.src = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA='; const p = a.play(); if (p) p.catch(() => { });
    this.deck = this.ctx.createGain(); this.deck.gain.value = .5; this.ctx.createMediaElementSource(a).connect(this.deck); this.near = this.ctx.createGain(); this.pa = this.ctx.createGain(); this.pa.gain.value = 0; this.deck.connect(this.near); this.near.connect(this.out); this.deck.connect(this.pa); this.rig();
    a.addEventListener('ended', () => { if (this.ready) this.song(this.pin || this.kind === 'show' || this.disc === this.cur && this.kind === 'inside' ? this.cur : this.fair(this.cur + 1)); });
    document.addEventListener('visibilitychange', () => { if (document.hidden) a.pause(); else this.roll(); });
    if (!this.pin) this.cur = this.fair(Math.floor(Math.random() * TRACKS.length)); this.song(this.cur);
  },
  // The town's speakers: one feed, tuned like an outdoor PA, sent to a 3D-positioned source at each speaker, with a little plaza echo
  rig() {
    const c = this.ctx, hp = c.createBiquadFilter(), lp = c.createBiquadFilter(), mid = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 70; lp.type = 'lowpass'; lp.frequency.value = 9000; mid.type = 'peaking'; mid.frequency.value = 1600; mid.gain.value = 2.5; mid.Q.value = .8;
    this.pa.connect(hp); hp.connect(mid); mid.connect(lp);
    this.horns = SPEAKERS.map(([x, y, z]) => { const p = c.createPanner(); p.panningModel = 'equalpower'; p.distanceModel = 'inverse'; p.refDistance = 4; p.rolloffFactor = 1.4; if (p.positionX) { p.positionX.value = x; p.positionY.value = y; p.positionZ.value = z; } else p.setPosition(x, y, z); lp.connect(p); p.connect(this.out); return p; });
    const n = Math.floor(c.sampleRate * 1.1), ir = c.createBuffer(2, n, c.sampleRate); for (let k = 0; k < 2; k++) { const d = ir.getChannelData(k); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 4; }
    const v = c.createConvolver(), w = c.createGain(); v.buffer = ir; w.gain.value = .16; lp.connect(v); v.connect(w); w.connect(this.out);
    this.hi = c.createGain(); this.hi.gain.value = 0; const q = this.hiP = c.createPanner(); q.panningModel = 'equalpower'; q.distanceModel = 'inverse'; q.refDistance = 2.5; q.rolloffFactor = .8; this.deck.connect(this.hi); this.hi.connect(q); q.connect(this.out);
    this.scope = c.createAnalyser(); this.scope.fftSize = 512; this.scope.smoothingTimeConstant = .5; this.deck.connect(this.scope); this.bins = new Uint8Array(this.scope.frequencyBinCount);
  },
  // how the town plays: 'speakers' (from the lampposts), 'all' (the same everywhere) or 'off'
  place: 'speakers',
  route() {
    if (!this.el) return; const t = this.ctx.currentTime, out = this.kind === 'town' || this.kind === 'dash', hifi = this.kind === 'inside' && this.hifi, pa = out && this.place === 'speakers';
    this.deck.gain.setTargetAtTime((this.kind === 'show' || pa ? 1 : hifi ? .95 : .6) * (this.duck ? .12 : 1), t, this.kind === 'show' ? .02 : .3);
    this.pa.gain.setTargetAtTime(pa ? .65 : 0, t, .15); this.hi.gain.setTargetAtTime(hifi ? .8 : 0, t, .15); this.near.gain.setTargetAtTime(hifi || pa || out && this.place === 'off' ? 0 : 1, t, this.kind === 'show' ? .02 : .15);
  },
  ear(x, y, z, fx, fz) { // you hear from where your character stands, facing the way the camera looks
    if (!this.pa) return; const l = this.ctx.listener, t = this.ctx.currentTime, m = Math.hypot(fx, fz) || 1; fx /= m; fz /= m;
    if (l.positionX) { const s = (p, v) => p.setTargetAtTime(v, t, .04); s(l.positionX, x); s(l.positionY, y); s(l.positionZ, z); s(l.forwardX, fx); s(l.forwardZ, fz); l.forwardY.value = 0; } else { l.setPosition(x, y, z); l.setOrientation(fx, 0, fz, 0, 1, 0); }
  },
  // the record player at home plays from where it stands
  hifiAt(x, z) { this.hifi = x !== undefined; if (this.hiP && this.hifi) { const p = this.hiP; if (p.positionX) { p.positionX.value = x; p.positionY.value = .9; p.positionZ.value = z; } else p.setPosition(x, .9, z); } this.route(); },
  thump() { if (!this.scope || this.el.paused || this.place !== 'speakers') return 0; this.scope.getByteFrequencyData(this.bins); return Math.max(0, (this.bins[0] + this.bins[1]) / 510 - .55) / .45; },
  async song(i) { // load a track whole, then play it from the start
    i = this.cur = i % TRACKS.length; const my = ++this.tok; this.ready = false;
    try { if (!this.urls[i]) { const r = await fetch('music/' + TRACKS[i][1] + '.mp3'); if (!r.ok) throw 0; this.urls[i] = URL.createObjectURL(new Blob([await r.arrayBuffer()], { type: 'audio/mpeg' })); } }
    catch (e) { if (my !== this.tok) return; if (++this.fails >= TRACKS.length) this.dead = true; else this.song(this.fair(i + 1)); return; } // no tracks at all: the synth takes over
    if (my !== this.tok) return; this.fails = 0; this.el.src = this.urls[i]; this.ready = true; this.roll();
  },
  roll() { if (this.ready && this.kind && this.kind !== 'beat' && !this.held && !document.hidden && this.el.paused) { const p = this.el.play(); if (p) p.catch(() => { }); } },
  hold(v) { this.held = v; if (v) { this.el && this.el.pause(); this.ctx.suspend().catch(() => { }); } else { this.ctx.resume().catch(() => { }); this.roll(); } },
  start() { if (!this.ctx) { try { const c = this.ctx = new (window.AudioContext || window.webkitAudioContext)(); this.out = c.createGain(); this.out.gain.value = this.on ? .55 : 0; const k = c.createDynamicsCompressor(); this.out.connect(k); k.connect(c.destination); this.mus = c.createGain(); this.mus.gain.value = .5; this.mus.connect(this.out); const n = this.noise = c.createBuffer(1, c.sampleRate, c.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; setInterval(() => this.sched(), 40); this.openDeck(); } catch (e) { return; } } if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => { }); this.roll(); },
  toggle(v) { this.on = v; if (this.ctx) this.out.gain.setTargetAtTime(v ? .55 : 0, this.ctx.currentTime, .03); },
  now() { return this.ctx && this.ctx.state === 'running' ? this.ctx.currentTime : performance.now() / 1000; },
  note(f, t, d, type = 'triangle', v = .2, to = this.out, cut = 6000) { const c = this.ctx; if (!c) return; const o = c.createOscillator(), g = c.createGain(), l = c.createBiquadFilter(); l.type = 'lowpass'; l.frequency.setValueAtTime(cut, t); l.frequency.exponentialRampToValueAtTime(Math.max(200, cut * .3), t + d); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(l); l.connect(g); g.connect(to); o.start(t); o.stop(t + d + .05); return o; },
  hit(t, d, f, q, v, to = this.mus, type = 'bandpass') { const c = this.ctx; if (!c) return; const s = c.createBufferSource(), g = c.createGain(), l = c.createBiquadFilter(); s.buffer = this.noise; s.loop = true; l.type = type; l.frequency.value = f; l.Q.value = q; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + d); s.connect(l); l.connect(g); g.connect(to); s.start(t, Math.random() * .5); s.stop(t + d + .02); },
  kick(t, v = .7) { const o = this.note(120, t, .22, 'sine', v, this.mus); if (o) { o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(42, t + .12); } },
  music(kind, bpm) {
    if (!this.ctx) return; const from = this.kind; this.kind = kind;
    if (this.el) {
      this.route(); // full volume on the runway
      if (kind === 'beat') this.el.pause(); else if (from === 'show' && kind !== 'show' && !this.pin) this.song(this.fair(this.cur + 1)); // a new track for the next show
      else if (TRACKS[this.cur][2] && kind !== 'inside' && kind !== 'studio') this.song(this.fair(this.cur)); // house songs stay in the house
      else { if (kind === 'show' && this.ready) this.el.currentTime = 0; this.roll(); }
    }
    this.bpm = bpm || { town: 96, studio: 88, show: 118, beat: 118 }[kind] || 100; this.step = 0; this.t = this.ctx.currentTime + .1; this.t0 = this.t; },
  sched() {
    if (!this.kind || this.ctx.state !== 'running' || (this.kind !== 'beat' && !this.dead)) return; if (this.t < this.ctx.currentTime - .5) this.t = this.ctx.currentTime + .05;
    while (this.t < this.ctx.currentTime + .15) { this.play(this.step, this.t); this.t += 15 / this.bpm; this.step++; }
  },
  // a car engine: two detuned saws and a sub, revving with speed
  engine(v) {
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime; if (v && !this.eng) { const g = c.createGain(), f = c.createBiquadFilter(); g.gain.value = 0; f.type = 'lowpass'; f.frequency.value = 300; f.connect(g); g.connect(this.out); const o = [['sawtooth', 1], ['sawtooth', 1.012], ['triangle', .5]].map(([ty, k]) => { const q = c.createOscillator(); q.type = ty; q.frequency.value = 50 * k; q.connect(f); q.start(); q.k = k; return q; }); this.eng = { g, f, o }; }
    else if (!v && this.eng) { const e = this.eng; this.eng = null; e.g.gain.setTargetAtTime(0, t, .08); e.o.forEach(q => q.stop(t + .6)); }
  },
  rev(speed, gas, deep = 1) { if (!this.eng) return; const t = this.ctx.currentTime, gear = Math.min(3, Math.floor(speed * 3.6)), r = (speed * 3.6 - gear) * .75 + .25, hz = (38 + 62 * r + gear * 5) * deep; this.eng.o.forEach(q => q.frequency.setTargetAtTime(hz * q.k, t, .07)); this.eng.f.frequency.setTargetAtTime(220 + 700 * r + gas * 500, t, .08); this.eng.g.gain.setTargetAtTime(.05 + .07 * gas + .03 * speed, t, .08); },
  play(n, t) {
    const hz = m => 440 * 2 ** ((m - 69) / 12), s = n % 16, bar = Math.floor(n / 16), big = this.kind === 'show' || this.kind === 'beat';
    const ch = big ? [[57, 60, 64, 67], [53, 57, 60, 64], [48, 55, 59, 64], [55, 59, 62, 65]][bar % 4] : [[60, 64, 67, 71], [57, 60, 64, 67], [62, 65, 69, 72], [55, 59, 62, 65]][bar % 4], root = ch[0] - 24;
    if (big) { if (s % 4 === 0) this.kick(t); if (s % 8 === 4) this.hit(t, .16, 1700, .8, .5); this.hit(t, s % 4 === 2 ? .12 : .035, 9000, .7, s % 4 === 2 ? .22 : .1, this.mus, 'highpass'); if ([0, 3, 6, 8, 11, 14].includes(s)) this.note(hz(root + (s === 14 ? 12 : 0)), t, .19, 'sawtooth', .3, this.mus, 700); if ([2, 6, 10, 13].includes(s)) ch.forEach(m => this.note(hz(m), t, .16, 'sawtooth', .05, this.mus, 2600)); if (bar % 2 && [0, 3, 6, 10, 12].includes(s)) this.note(hz(ch[(s * 7 + bar) % 4] + 24), t, .2, 'square', .035, this.mus, 3000); }
    else { if (s === 0 || s === 10) this.kick(t, .4); if (s === 4 || s === 12) this.hit(t, .09, 2400, 1, .15); if (s % 2 === 0) this.hit(t, .03, 9000, .7, .055, this.mus, 'highpass'); if (s === 0) ch.forEach((m, i) => this.note(hz(m), t + i * .02, 1.7, 'triangle', .07, this.mus, 1500)); if ([0, 6, 10].includes(s)) this.note(hz(root + 12), t, .32, 'triangle', .28, this.mus, 500); if ([2, 5, 8, 11, 14].includes(s) && (bar * 5 + s * 3) % 7 < 4) this.note(hz(ch[(bar + s) % 4] + 12), t, .5, 'sine', .08, this.mus); }
  },
  splash() { if (!this.ctx || this.mute) return; const c = this.ctx, t = c.currentTime, n = c.createBufferSource(), L = c.sampleRate * .7 | 0, b = c.createBuffer(1, L, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < L; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / L * 5); n.buffer = b; const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.setValueAtTime(1900, t); f.frequency.exponentialRampToValueAtTime(500, t + .6); f.Q.value = .7; const g = c.createGain(); g.gain.value = .38; n.connect(f); f.connect(g); g.connect(this.out); n.start(); },
  fx(k) {
    if (!this.ctx) return; const t = this.ctx.currentTime, a = (ns, g = .07, d = .18, ty = 'triangle', v = .16) => ns.forEach((m, i) => this.note(440 * 2 ** ((m - 69) / 12), t + i * g, d, ty, v));
    ({ tap: () => a([79], 0, .06, 'sine', .1), wear: () => { this.hit(t, .16, 3200, .7, .18, this.out); a([76, 83], .05, .1, 'sine', .08); }, buy: () => { a([88, 93, 100], .06, .3, 'square', .05); this.hit(t, .05, 8000, 1, .2, this.out); }, coin: () => a([88, 95], .05, .18, 'square', .05), gem: () => a([84, 88, 91, 96, 100], .04, .25, 'triangle', .1), no: () => a([55, 50], .09, .16, 'sawtooth', .07), good: () => a([76, 81], .05, .14), perfect: () => a([81, 85, 88, 93], .035, .22), win: () => a([72, 76, 79, 84, 79, 84, 88, 91], .1, .38, 'triangle', .16), shutter: () => { this.hit(t, .03, 5000, 1, .5, this.out); this.hit(t + .06, .04, 3500, 1, .4, this.out); }, cheer: () => { const c = this.ctx, s = c.createBufferSource(), g = c.createGain(), l = c.createBiquadFilter(); s.buffer = this.noise; s.loop = true; l.type = 'bandpass'; l.frequency.value = 1300; l.Q.value = .5; g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.3, t + .4); g.gain.exponentialRampToValueAtTime(.0001, t + 2.6); s.connect(l); l.connect(g); g.connect(this.out); s.start(t); s.stop(t + 2.7); for (let i = 0; i < 34; i++) this.hit(t + Math.random() * 2, .03, 1500 + Math.random() * 1500, 1, .16, this.out); }, horn: () => a([64, 68], 0, .4, 'square', .06), pet: () => a([84, 91, 96], .05, .16, 'sine', .1), step: () => this.hit(t, .035, 900, 1.5, .07, this.out) }[k] || (() => { }))();
  }
};
