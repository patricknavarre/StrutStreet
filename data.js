// data.js: everything you can wear, the themes, the shows and how judges score.
const COLORS = ['#ffffff', '#f7e3c8', '#d8a878', '#8a5230', '#2a2230', '#8d93a3', '#e3372e', '#ff7a3c', '#ffc93d', '#8fc23f', '#1f8a5b', '#2fb7b0', '#7fc8f2', '#2a5bd7', '#1f2a63', '#b79be8', '#7a3fb0', '#ff5c9a', '#ffb3cf', '#8f1535', '#d9b45b', '#cfd5e0'];
const SKINS = ['#fbe0d0', '#f5cdb4', '#ecb792', '#dba077', '#c48658', '#a86c43', '#8c5534', '#6e4028', '#53301f', '#3c2218'];
const HAIRC = ['#1b1418', '#3a2319', '#6b3f24', '#9c5a2c', '#c98a45', '#ecc879', '#f6ead0', '#b5381f', '#e0562b', '#ff7fb0', '#b48cf0', '#4f8df0', '#3fc1b0', '#d9dde6'];
const EYEC = ['#6b4226', '#3a2418', '#8a6a34', '#4d8a4a', '#3f86c9', '#7d8fa6', '#8f5bd0', '#d0507e'];
const LIPC = ['#d9304c', '#a81535', '#ff6f91', '#f08a78', '#c26a5a', '#8c2f5e', '#5a1c2e', '#ff9ac0', '#e8552e', '#2a1720', '#7d5cc9', '#d9a441'];
const SHC = ['#e8a0b4', '#c98a5e', '#d9b45b', '#8f5bd0', '#4f8df0', '#2fb7a5', '#5a3a30', '#ff7a5c', '#cfd5e8', '#e3372e', '#8fc23f', '#2a2230'];
const PATS = ['solid', 'stripe', 'pinstripe', 'dots', 'plaid', 'check', 'floral', 'leopard', 'hearts', 'sequin', 'denim'];
const PATN = { solid: 'Plain', stripe: 'Stripes', pinstripe: 'Pinstripe', dots: 'Dots', plaid: 'Plaid', check: 'Checks', floral: 'Floral', leopard: 'Leopard', hearts: 'Hearts', sequin: 'Sequins', denim: 'Denim' };

// slot, id, name, price, build, tags, default colour, options
const ITEM = {}, bySlot = {};
const I = (slot, id, name, price, g, tags, c, o = {}) => { ITEM[id] = Object.assign({ slot, id, name, price, g, tags: tags.split(' '), c }, o); (bySlot[slot] = bySlot[slot] || []).push(ITEM[id]); };
I('top', 'tee', 'Crew tee', 0, 'tee', 'casual sporty street', '#ffffff');
I('top', 'tank', 'Ribbed tank', 0, 'tank', 'casual sporty beach', '#ff5c9a');
I('top', 'hoodie', 'Slouchy hoodie', 90, 'hoodie', 'street sporty cozy casual', '#7fc8f2');
I('top', 'turtle', 'Turtleneck', 110, 'turtle', 'classic cozy vintage', '#2a2230');
I('top', 'puff', 'Puff-sleeve blouse', 120, 'puff', 'romantic vintage preppy', '#ffffff');
I('top', 'knit', 'Chunky knit', 140, 'knit', 'cozy winter casual', '#f7e3c8');
I('top', 'varsity', 'Varsity jacket', 180, 'varsity', 'sporty street preppy', '#1f8a5b');
I('top', 'blazer', 'Sharp blazer', 220, 'blazer', 'classic office preppy', '#1f2a63');
I('top', 'halter', 'Sequin halter', 260, 'halter', 'glam party disco', '#d9b45b', { p: 'sequin' });
I('top', 'biker', 'Biker jacket', 320, 'biker', 'edgy street rock', '#2a2230', { fin: 'leather' });
I('bottom', 'jeans', 'Slim jeans', 0, 'jeans', 'casual street rock', '#2a5bd7', { p: 'denim' });
I('bottom', 'shorts', 'Track shorts', 0, 'shorts', 'sporty beach casual', '#e3372e');
I('bottom', 'pleat', 'Pleated skirt', 110, 'pleat', 'preppy vintage romantic sporty', '#8f1535');
I('bottom', 'wide', 'Wide-leg trousers', 130, 'wide', 'classic office vintage disco', '#f7e3c8');
I('bottom', 'cargo', 'Cargo pants', 140, 'cargo', 'street edgy sporty', '#8d93a3');
I('bottom', 'maxi', 'Breezy maxi skirt', 160, 'maxi', 'romantic beach fantasy', '#ffb3cf');
I('bottom', 'midi', 'Satin midi skirt', 190, 'midi', 'glam classic romantic party', '#1f8a5b', { fin: 'satin' });
I('bottom', 'leatherpants', 'Leather trousers', 260, 'leatherpants', 'edgy rock glam', '#2a2230', { fin: 'leather' });
I('dress', 'sundress', 'Sundress', 0, 'sundress', 'casual beach romantic', '#ffc93d', { p: 'floral', c2: '#e3372e' });
I('dress', 'shift', 'Mod shift', 180, 'shift', 'vintage preppy party', '#ff7a3c');
I('dress', 'jumpsuit', 'Studio jumpsuit', 240, 'jumpsuit', 'disco party glam', '#7a3fb0', { fin: 'satin' });
I('dress', 'slip', 'Satin slip gown', 280, 'slip', 'glam classic romantic', '#8f1535', { fin: 'satin' });
I('dress', 'coat', 'Snow queen coat', 340, 'coat', 'winter cozy fantasy royal', '#ffffff', { c2: '#7fc8f2' });
I('dress', 'tux', 'Velvet tuxedo', 380, 'tux', 'classic glam office royal', '#1f2a63', { fin: 'satin' });
I('dress', 'tulle', 'Cloud tulle dress', 420, 'tulle', 'fantasy romantic royal', '#ffb3cf');
I('dress', 'mermaid', 'Mermaid gown', 560, 'mermaid', 'glam fantasy party', '#2fb7b0', { p: 'sequin', c2: '#1f8a5b' });
I('dress', 'ballgown', 'Grand ball gown', 650, 'ball', 'royal fantasy glam', '#7fc8f2', { fin: 'satin' });
I('shoes', 'sneaker', 'Court sneakers', 0, 'sneaker', 'casual sporty street', '#ffffff');
I('shoes', 'flat', 'Bow flats', 0, 'flat', 'romantic preppy casual vintage beach', '#ffb3cf');
I('shoes', 'loafer', 'Buckle loafers', 90, 'loafer', 'preppy office classic cozy', '#8a5230');
I('shoes', 'block', 'Block heels', 150, 'block', 'vintage party classic romantic office', '#e3372e');
I('shoes', 'boot', 'Ankle boots', 160, 'boot', 'edgy street cozy winter rock', '#2a2230');
I('shoes', 'cowboy', 'Stitched western boots', 230, 'cowboy', 'casual rock vintage', '#8a5230');
I('shoes', 'stiletto', 'Stilettos', 240, 'stiletto', 'glam party royal fantasy', '#d9b45b');
I('shoes', 'knee', 'Knee-high boots', 260, 'knee', 'vintage edgy winter disco rock', '#ffffff');
I('shoes', 'platform', 'Mega platforms', 300, 'platform', 'disco street party edgy', '#ff5c9a');
I('hair', 'straight', 'Sleek and long', 0, '', 'classic glam vintage', ''); I('hair', 'bob', 'French bob', 0, '', 'vintage classic office', ''); I('hair', 'fade', 'Curly fade', 0, '', 'street sporty casual', ''); I('hair', 'pony', 'High ponytail', 0, '', 'sporty street party', '');
I('hair', 'pixie', 'Swept pixie', 60, '', 'edgy rock office', ''); I('hair', 'braids', 'Twin braids', 80, '', 'preppy beach casual cozy', ''); I('hair', 'waves', 'Big waves', 100, '', 'glam romantic beach', ''); I('hair', 'afro', 'Halo afro', 100, '', 'disco vintage street', '');
I('hair', 'buns', 'Space buns', 110, '', 'party street fantasy', ''); I('hair', 'topknot', 'Top knot', 120, '', 'royal glam cozy', ''); I('hair', 'curls', 'Cascading curls', 150, '', 'royal romantic glam fantasy', ''); I('hair', 'halfup', 'Half-up pony', 150, '', 'fantasy romantic preppy', ''); I('hair', 'hime', 'Extra-long with bangs', 180, '', 'fantasy edgy winter', '');
I('headwear', 'beanie', 'Pom beanie', 60, 'beanie', 'cozy winter street', '#e3372e'); I('headwear', 'bow', 'Big hair bow', 70, 'bow', 'romantic preppy vintage', '#ff5c9a', { fin: 'satin' }); I('headwear', 'beret', 'Beret', 80, 'beret', 'vintage classic romantic', '#8f1535'); I('headwear', 'cat', 'Cat ears', 90, 'cat', 'party fantasy', '#2a2230', { c2: '#ffb3cf' }); I('headwear', 'sunhat', 'Sun hat', 100, 'sunhat', 'beach romantic', '#f7e3c8'); I('headwear', 'flowers', 'Flower crown', 150, 'flowers', 'romantic fantasy beach', '#ff5c9a'); I('headwear', 'tiara', 'Tiara', 300, 'tiara', 'royal glam fantasy', '#cfd5e0', { c2: '#ff5c9a' });
I('eyewear', 'round', 'Round shades', 60, 'round', 'casual rock vintage', '#d9b45b', { c2: '#8f1535' }); I('eyewear', 'cateye', 'Cat-eye shades', 90, 'cateye', 'glam vintage classic beach', '#e3372e', { c2: '#2a2230' }); I('eyewear', 'starshades', 'Star shades', 120, 'starshades', 'disco party rock', '#ffc93d', { c2: '#ff5c9a' });
I('neck', 'choker', 'Gem choker', 60, 'choker', 'edgy rock party', '#2a2230', { c2: '#ff5c9a' }); I('neck', 'scarf', 'Wool scarf', 80, 'scarf', 'cozy winter', '#e3372e', { p: 'plaid' }); I('neck', 'chain', 'Chunky chain', 110, 'chain', 'street rock disco', '#d9b45b'); I('neck', 'pearls', 'Pearls', 140, 'pearls', 'classic royal office vintage', '#ffffff');
I('ears', 'hoops', 'Hoops', 50, 'hoops', 'street disco casual beach', '#d9b45b'); I('ears', 'drops', 'Crystal drops', 120, 'drops', 'glam royal winter fantasy', '#7fc8f2');
I('bag', 'tote', 'Canvas tote', 40, 'tote', 'casual beach cozy', '#f7e3c8'); I('bag', 'clutch', 'Evening clutch', 130, 'clutch', 'glam party classic', '#d9b45b', { p: 'sequin' }); I('bag', 'mini', 'Mini handbag', 160, 'mini', 'office preppy vintage classic', '#e3372e', { fin: 'leather' });
I('back', 'cape', 'Royal cape', 350, 'cape', 'royal fantasy winter', '#8f1535'); I('back', 'wings', 'Fairy wings', 500, 'wings', 'fantasy', '#7fc8f2');

const MAKEUP = [
  { k: 'lip', n: 'Lips', o: { bare: 'Bare', tint: 'Tint', matte: 'Matte', gloss: 'Gloss', ombre: 'Ombré', glitter: 'Glitter' }, c: 'lipc', cs: LIPC },
  { k: 'shadow', n: 'Eyeshadow', o: { none: 'None', soft: 'Soft wash', smoky: 'Smoky', cut: 'Cut crease', glitter: 'Glitter' }, c: 'shadowc', cs: SHC },
  { k: 'liner', n: 'Eyeliner', o: { none: 'None', classic: 'Classic', cat: 'Cat wing', graphic: 'Graphic', smudge: 'Smudged' }, c: 'linerc', cs: ['#1d0d16', '#5a3020', '#ffffff', '#2a5bd7', '#1f8a5b', '#7a3fb0', '#e3372e', '#d9b45b'] },
  { k: 'lash', n: 'Lashes', o: { none: 'None', natural: 'Natural', full: 'Full', dolly: 'Dolly' } },
  { k: 'brow', n: 'Brows', o: { soft: 'Soft arch', bold: 'Bold', thin: 'Thin', straight: 'Straight' } },
  { k: 'blush', n: 'Blush', o: { none: 'None', soft: 'Soft', lifted: 'Lifted', doll: 'Doll', sunkissed: 'Sun-kissed' }, c: 'blushc', cs: ['#ff7d92', '#f59a7c', '#d9566b', '#c46a4e', '#b5488f', '#ffa9c4'] },
  { k: 'extra', n: 'Finishing touch', o: { none: 'None', freckles: 'Freckles', mole: 'Beauty mark', gems: 'Gems', stars: 'Stars', hearts: 'Hearts' } }
];
const MKTAGS = { smoky: 'edgy rock glam', cut: 'disco vintage party', glitter: 'disco party fantasy glam', soft: 'romantic casual beach', cat: 'glam vintage classic rock', graphic: 'edgy disco street', smudge: 'rock edgy', gems: 'fantasy royal party disco', stars: 'disco party fantasy', hearts: 'romantic party', freckles: 'casual beach cozy', matte: 'classic glam office royal', gloss: 'party glam beach street', bare: 'casual sporty cozy', tint: 'casual romantic cozy sporty', natural: 'office casual', mole: 'vintage classic', sunkissed: 'beach sporty', doll: 'romantic fantasy vintage' };

const THEMES = [
  { n: 'Winter Wonderland', t: 'winter cozy fantasy', cs: ['#ffffff', '#7fc8f2', '#cfd5e0', '#1f2a63'], hint: 'Snow, ice and warm layers' },
  { n: 'Red Carpet', t: 'glam classic', cs: ['#e3372e', '#8f1535', '#2a2230', '#d9b45b'], hint: 'Gowns, satin and serious sparkle' },
  { n: 'Disco Fever', t: 'disco party', cs: ['#d9b45b', '#ff5c9a', '#7a3fb0', '#ff7a3c'], hint: 'Sequins, platforms, big hair' },
  { n: 'Royal Ball', t: 'royal', cs: ['#d9b45b', '#8f1535', '#7fc8f2', '#ffffff'], hint: 'Tiaras, capes and grand skirts' },
  { n: 'Rockstar', t: 'rock edgy', cs: ['#2a2230', '#e3372e', '#cfd5e0', '#8f1535'], hint: 'Leather, boots and attitude' },
  { n: 'Garden Party', t: 'romantic vintage', cs: ['#ffb3cf', '#ffc93d', '#8fc23f', '#ffffff'], hint: 'Florals and pretty details' },
  { n: 'Beach Day', t: 'beach', cs: ['#2fb7b0', '#ffc93d', '#ff7a3c', '#ffffff'], hint: 'Sunny, breezy, easy' },
  { n: 'Boss Energy', t: 'office classic', cs: ['#1f2a63', '#2a2230', '#ffffff', '#f7e3c8'], hint: 'Tailoring that means business' },
  { n: 'Fairy Tale', t: 'fantasy', cs: ['#b79be8', '#ffb3cf', '#7fc8f2', '#8fc23f'], hint: 'Wings, tulle and magic' },
  { n: 'Street Style', t: 'street', cs: ['#ff7a3c', '#2a2230', '#8d93a3', '#7fc8f2'], hint: 'Cool, comfy, a bit oversized' },
  { n: 'Swinging Sixties', t: 'vintage', cs: ['#ff7a3c', '#ffc93d', '#ffffff', '#e3372e'], hint: 'Mod shapes and bold prints' },
  { n: 'Game Day', t: 'sporty', cs: ['#e3372e', '#ffffff', '#2a5bd7', '#ffc93d'], hint: 'Team colours, ready to move' },
  { n: 'Cozy Café', t: 'cozy', cs: ['#8a5230', '#f7e3c8', '#d8a878', '#8f1535'], hint: 'Knits, scarves and warm tones' }
];
const SHOWS = [
  { n: 'Street Casting', fame: 0, fee: 0, prize: [220, 140, 90, 50], q: .32, d: 'Free entry. Friendly judges, new faces.' },
  { n: 'Boutique Show', fame: 5, fee: 60, prize: [520, 300, 160, 60], q: .55, d: 'Rivals who read the brief.' },
  { n: 'City Gala', fame: 16, fee: 150, prize: [1200, 650, 320, 100], q: .75, d: 'Big sparkle, sharp judges.' },
  { n: 'World Final', fame: 36, fee: 400, prize: [3200, 1600, 800, 200], q: .92, d: 'The best of the best.' }
];
const NAMES = ['Zuri', 'Marlo', 'Indie', 'Kaito', 'Fern', 'Dax', 'Lux', 'Odette', 'Rio', 'Saoirse', 'Milo', 'Priya', 'Bex', 'Theo', 'Anouk', 'Juno', 'Cleo', 'Ezra', 'Wren', 'Soleil'];
const CLOTHES = ['top', 'bottom', 'dress', 'shoes'], ACCS = ['headwear', 'eyewear', 'neck', 'ears', 'bag', 'back'];

const wear = (id, c, p, c2) => { const i = ITEM[id]; return { id, c: c || i.c, p: p || i.p || 'solid', c2: c2 || i.c2 || null }; };
const freshLook = () => ({
  shape: 'a', skin: '#c48658', eye: '#6b4226', hair: 'straight', hairColor: '#3a2319', top: wear('tee', '#ffb3cf'), bottom: wear('jeans'), dress: null, shoes: wear('sneaker'),
  headwear: null, eyewear: null, neck: null, ears: null, bag: null, back: null,
  mk: { lip: 'tint', lipc: '#ff6f91', shadow: 'none', shadowc: '#e8a0b4', liner: 'none', linerc: '#1d0d16', lash: 'natural', brow: 'soft', blush: 'soft', blushc: '#ff7d92', extra: 'none' }
});
// A random person. With a theme, q (0-1) is how well they follow it.
function randomLook(theme, q = .5) {
  const L = freshLook(), tags = theme ? theme.t.split(' ') : null, on = () => theme && Math.random() < q;
  const choose = s => { const a = bySlot[s], m = tags ? a.filter(i => i.tags.some(t => tags.includes(t))) : []; return (on() && m.length ? pick(m) : pick(a)).id; };
  const col = () => on() ? pick(theme.cs) : pick(COLORS), piece = s => { const id = choose(s), i = ITEM[id]; return wear(id, Math.random() < .75 ? col() : i.c, i.p || (Math.random() < .28 ? pick(PATS) : 'solid'), i.c2); };
  L.shape = pick(['a', 'a', 'b', 'b', 'c']); L.skin = pick(SKINS); L.eye = pick(EYEC); L.hair = choose('hair'); L.hairColor = pick(Math.random() < .75 ? HAIRC.slice(0, 8) : HAIRC);
  if (Math.random() < .5) L.dress = piece('dress'); else { L.top = piece('top'); L.bottom = piece('bottom'); }
  L.shoes = piece('shoes'); for (const s of ACCS) if (Math.random() < (theme ? .15 + q * .4 : .22) && !(s === 'back' && !theme)) L[s] = piece(s);
  for (const m of MAKEUP) { const ks = Object.keys(m.o), hit = tags ? ks.filter(k => (MKTAGS[k] || '').split(' ').some(t => tags.includes(t))) : []; L.mk[m.k] = on() && hit.length ? pick(hit) : pick(ks); if (m.c) L.mk[m.c] = pick(m.cs); }
  L.mk.linerc = Math.random() < .8 ? '#1d0d16' : L.mk.linerc; if (!theme) { L.mk.extra = Math.random() < .3 ? L.mk.extra : 'none'; if (L.mk.shadow === 'cut') L.mk.shadow = 'soft'; }
  return L;
}
const hsl = h => { const o = {}; new THREE.Color(h).getHSL(o); return o; };
const near = (a, b) => { const x = new THREE.Color(a), y = new THREE.Color(b); return Math.hypot(x.r - y.r, x.g - y.g, x.b - y.b) < .3; };
// How well a look fits a theme decides who wins. Every piece is judged on its style, and on whether its colour belongs to the theme
function scoreLook(L, th) {
  const tags = th.t.split(' '), fit = i => { const k = tags.findIndex(t => i.tags.includes(t)); return k < 0 ? 0 : k ? .9 : 1; };
  const W = { dress: 3, top: 1.5, bottom: 1.5, shoes: 1.2, hair: .8 }, main = (L.dress ? ['dress'] : ['top', 'bottom']).concat('shoes').filter(s => L[s]), acc = ACCS.filter(s => L[s]);
  const on = [], off = []; let got = 0, max = 0, col = 0, cmax = 0;
  for (const s of main.concat('hair', acc)) {
    const i = ITEM[s === 'hair' ? L.hair : L[s].id], w = W[s] || .5, f = fit(i); got += w * f; max += w; (f ? on : off).push(i.name);
    if (s !== 'hair') { cmax += w; if (th.cs.some(c => near(c, L[s].c))) col += w; }
  }
  const style = got / max, colour = cmax ? col / cmax : 0, theme = clamp(style * .75 + colour * .25);
  const mk = MAKEUP.map(m => L.mk[m.k]), worn = mk.filter(v => v !== 'none' && v !== 'bare').length, mkHit = mk.filter(v => (MKTAGS[v] || '').split(' ').some(t => tags.includes(t))).length;
  const beauty = clamp(worn / 7 * .3 + Math.min(mkHit, 2) / 2 * .7), detail = clamp(acc.filter(s => fit(ITEM[L[s].id])).length / 3);
  return { theme, style, colour, beauty, detail, on, off };
}
// Out of 100: the outfit's theme match is 80, on-theme makeup 6, on-theme extras 5 and the walk 9
const showScore = (q, walk) => q.theme * 80 + q.beauty * 6 + q.detail * 5 + walk * 9;
// Looks that arrive from other players are rebuilt from known parts only
function cleanLook(o) {
  const L = freshLook(), has = (a, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(a, k), hex = (v, d) => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v : d;
  if (!o || typeof o !== 'object') return L;
  if (has(SHAPES, o.shape)) L.shape = o.shape; if (has(HAIR, o.hair)) L.hair = o.hair; for (const k of ['skin', 'eye', 'hairColor']) L[k] = hex(o[k], L[k]);
  for (const s of CLOTHES.concat(ACCS)) { const p = o[s]; if (p === null) L[s] = null; else if (p && has(ITEM, p.id) && ITEM[p.id].slot === s) L[s] = { id: p.id, c: hex(p.c, ITEM[p.id].c), p: has(PATTERNS, p.p) ? p.p : 'solid', c2: hex(p.c2, null) }; }
  if (!L.dress) { L.top = L.top || wear('tee'); L.bottom = L.bottom || wear('jeans'); }
  const m = o.mk && typeof o.mk === 'object' ? o.mk : {}; for (const q of MAKEUP) { if (has(q.o, m[q.k])) L.mk[q.k] = m[q.k]; if (q.c) L.mk[q.c] = hex(m[q.c], L.mk[q.c]); }
  return L;
}
