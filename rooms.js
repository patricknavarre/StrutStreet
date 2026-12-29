// rooms.js: decorating contests. The themes, how a house is judged, and how one is packed up to send to friends.
// want: the furniture that suits the theme, and how much each counts. walls and floors: the finishes that suit it.
const DESIGNS = [
  { n: 'Disco Den', hint: 'Dance floor, bright lights and somewhere to flop', cs: ['#ff5c9a', '#7a3fb0', '#cfd5e0', '#ffc93d'], want: { disco: 3, neon: 2, lights: 2, record: 2, bean: 1.5, homerun: 2, mirw: 1, floorl: 1, sofa: 1 }, walls: ['lilac', 'wine', 'dots', 'leopard'], floors: ['checkb', 'checkp', 'terrazzo'] },
  { n: 'Cozy Cabin', hint: 'A warm fire, soft seats and a stack of books', cs: ['#8a4f2d', '#d9a06a', '#e3372e', '#ffc93d'], want: { fire: 3, armchair: 2, shelf: 1.5, books: 1.5, candles: 1.5, rugb: 1.5, teddy: 1, lamp: 1, coffee: 1, bed: 1, petbed: 1 }, walls: ['cream', 'butter', 'wine', 'coral'], floors: ['walnut', 'oak', 'herring'] },
  { n: 'Under the Sea', hint: 'Water, fish and every shade of blue', cs: ['#7fc8f2', '#2a5bd7', '#2fb7b0', '#ffffff'], want: { tank: 3, aqua: 3, bed: 1, bean: 1.5, plant: 1.5, rugr: 1, sofa: 1, lights: 1, mirw: 1, flower: 1, island: 1 }, walls: ['sky', 'mint'], floors: ['marble', 'terrazzo'] },
  { n: 'Palace Suite', hint: 'Gold, sparkle and a bed fit for royalty', cs: ['#e0b84f', '#ffb3cf', '#ffffff', '#ff9db8'], want: { canopy: 3, chand: 3, vanity: 2, mirror: 1.5, mirw: 1.5, piano: 2, candles: 1, night: 1, fire: 1, mannequin: 1 }, walls: ['blush', 'stripe', 'hearts', 'lilac'], floors: ['marble', 'carpet', 'herring'] },
  { n: 'Garden Party', hint: 'Leaves, flowers and cake for everyone', cs: ['#5fae5b', '#ff9db8', '#ffffff', '#ffc93d'], want: { plant: 3, flower: 2, cactus: 1.5, table: 2, chair: 1.5, cake: 2, lights: 1.5, island: 1, runner: 1 }, walls: ['floral', 'mint', 'butter'], floors: ['oak', 'herring', 'terrazzo'] },
  { n: 'Corner Diner', hint: 'Stools at the counter and pie under glass', cs: ['#e3372e', '#ffffff', '#7fd1c7', '#ffc93d'], want: { island: 3, stool: 2.5, fridge: 2.5, cake: 2, table: 1.5, chair: 1.5, neon: 1.5, clock: 1.5, record: 1 }, walls: ['dots', 'stripe', 'coral', 'mint'], floors: ['checkb', 'checkp'] },
  { n: 'Music Studio', hint: 'Instruments, records and a comfy listening spot', cs: ['#2a1a26', '#7a3fb0', '#e3372e', '#e0b84f'], want: { piano: 3, record: 3, sofa: 1.5, neon: 2, art1: 1.5, floorl: 1, bean: 1, rugb: 1, shelf: 1, trophy: 1 }, walls: ['wine', 'lilac', 'cream', 'leopard'], floors: ['walnut', 'herring', 'checkb'] },
  { n: 'Movie Night', hint: 'A big screen, big cushions and low lights', cs: ['#1f2a63', '#7a3fb0', '#e3372e', '#ffc93d'], want: { tv: 3, sofa: 2, bean: 2, lamp: 1.5, lights: 1.5, rugb: 1, coffee: 1, armchair: 1, cake: 1, art1: 1, teddy: 1 }, walls: ['wine', 'coral', 'lilac', 'sky'], floors: ['carpet', 'walnut', 'oak'] }
];
const CONTESTS = [
  { n: 'Open House', fee: 0, fame: 0, cash: 6000, q: .35, prize: [260, 170, 110, 60], d: 'Free entry. A $6,000 budget.' },
  { n: 'Best on the Block', fee: 80, fame: 12, cash: 9000, q: .6, prize: [700, 380, 200, 80], d: 'Neighbours with taste. A $9,000 budget.' },
  { n: 'Dream Home Cup', fee: 250, fame: 30, cash: 16000, q: .85, prize: [2200, 1100, 550, 150], d: 'Only showpieces will do. A $16,000 budget.' }
];
const zoneOf = q => q.z < -.4 ? q.x < -3 ? 'bed' : q.x > 3 ? 'kitchen' : 'living' : 'living';
// Every part comes out between 0 and 1. The first of each thing on theme counts in full, a second and third count a little
function scoreRoom(h, th) {
  const l = h.items.filter(q => q.p), n = {}, on = [], off = []; let got = 0, hit = 0, col = 0, cmax = 0;
  for (const q of l) {
    const d = DECOR[q.k], w = Object.prototype.hasOwnProperty.call(th.want, q.k) ? th.want[q.k] : 0, k = n[q.k] = (n[q.k] || 0) + 1; if (k < 4) got += w * (k === 1 ? 1 : .25); if (w) hit++; if (k === 1) (w ? on : off).push(d.n);
    const big = Math.sqrt(d.w * Math.max(d.d, d.h)); cmax += big; if (th.cs.some(c => near(c, q.c))) col += big;
  }
  const focus = l.length ? hit / l.length : 0, style = clamp(got / 11) * (.6 + .4 * clamp(focus / .55)), colour = cmax ? clamp(col / cmax / .7) : 0;
  let fin = 0, used = 0; const has = k => l.some(k);
  for (const [z, w, need] of [['living', .5, 7], ['bed', .25, 3], ['kitchen', .25, 3]]) { const f = h.fin[z] || { w: 'cream', f: 'oak' }; fin += w * ((th.walls.includes(f.w) ? .5 : 0) + (th.floors.includes(f.f) ? .5 : 0)); used += w * clamp(l.filter(q => zoneOf(q) === z).length / need); }
  const touch = (has(q => DECOR[q.k].how === 'rug') + has(q => DECOR[q.k].how === 'wall') + has(q => DECOR[q.k].how === 'top' && q.y > 0) + has(q => DECOR[q.k].light) + has(q => ['plant', 'flower', 'cactus'].includes(q.k))) / 5;
  return { style, colour, fin, used, touch, on, off, theme: clamp(style * .6 + colour * .22 + fin * .18) };
}
// Out of 100: furniture 40, colours 18, walls and floors 14, all rooms used 16, finishing touches 12
const roomScore = s => s.style * 40 + s.colour * 18 + s.fin * 14 + s.used * 16 + s.touch * 12;
// A house as a short list, so it fits in one message. looks: how many mannequin outfits may come along
const packHome = (h, looks = 4) => ({ i: h.items.filter(q => q.p).map(q => { const a = [q.k, +q.x.toFixed(2), +q.z.toFixed(2), +q.y.toFixed(2), +q.r.toFixed(3), q.s + (q.f ? 4 : 0), q.c]; if (q.l && looks-- > 0) a.push(q.l); return a; }), f: h.fin, r: h.rec, p: h.pets, a: h.pal });
const openHome = m => { m = m && typeof m === 'object' ? m : {}; return { own: true, items: (Array.isArray(m.i) ? m.i : []).slice(0, DECOR_MAX).filter(Array.isArray).map(([k, x, z, y, r, s, c, l]) => ({ k, x, z, y, r, s: (s | 0) % 4, f: s > 3 ? 1 : 0, c, l, p: 1 })), fin: m.f, rec: m.r, pets: m.p, pal: m.a }; };
