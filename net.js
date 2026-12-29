// net.js: rooms for up to four friends. Same approach as Command and descend.
// One player opens a room and shares a link. Browsers connect directly (WebRTC through PeerJS, whose free public server only introduces them).
// The player who opened the room passes messages between the others and keeps shows in step.
const Net = (() => {
  const HOME = 'https://patricknavarre.github.io/StrutStreet/', PRE = 'strutstreet-', PROTO = 3, MAX = 4;
  const qs = new URLSearchParams(location.search), ok = !window.claude && /^http/.test(location.protocol);
  const local = /^(localhost|127\.)/.test(location.hostname) && /broker=(\d+)/.exec(location.hash);
  const N = { ok, HOME, MAX, on: false, host: false, id: 0, code: '', busy: 0, players: new Map(), hello: () => ({}), onMsg() { }, onChange() { }, onLost() { }, onStatus() { }, onJoin() { }, onLeave() { }, askRoom: '', askHost: qs.has('host') };
  let peer = null, up = null, beat = 0; const links = new Map(); // host: id -> connection
  const cleanCode = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8), name = s => String(s ?? '').replace(/[^\p{L}\p{N} _.'-]/gu, '').trim().slice(0, 14) || 'Player';
  const newCode = () => { const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; return [...crypto.getRandomValues(new Uint8Array(5))].map(v => A[v % 32]).join(''); };
  const mem = v => { try { if (v === undefined) return sessionStorage.getItem('ss-host') || ''; v ? sessionStorage.setItem('ss-host', v) : sessionStorage.removeItem('ss-host'); } catch (e) { } return ''; };
  N.cleanCode = cleanCode; N.askRoom = cleanCode(qs.get('room')); if (N.askRoom && N.askRoom === mem()) { N.askHost = true; N.askRoom = ''; }
  N.url = () => (local || /github\.io$/.test(location.hostname) ? location.origin + location.pathname : HOME) + '?room=' + N.code;
  // When two networks refuse a direct line, a relay can pass the traffic on: put its address in relay.json, as {"url": "an address that returns a list of ICE servers"}
  const relay = { l: [], p: null }, soon = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('slow')), ms))]);
  const getRelay = () => relay.p || (relay.p = (async () => { try { const get = async u => (await soon(fetch(u, { cache: 'no-store' }), 6000)).json(), j = await get('relay.json'); let l = j.iceServers; if (typeof j.url === 'string' && /^https:\/\//.test(j.url)) l = await get(j.url); if (l && !Array.isArray(l)) l = l.iceServers || [l]; relay.l = (Array.isArray(l) ? l : []).filter(x => x && (x.urls || x.url)).map(x => ({ ...x, urls: x.urls || x.url })).slice(0, 6); } catch (e) { relay.p = null; } })());
  const opts = () => ({ ...(local ? { host: '127.0.0.1', port: +local[1], path: '/', secure: false } : {}), config: { iceServers: [...(local ? [] : [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }]), ...relay.l] } });
  const lib = () => lib.p || (lib.p = new Promise((yes, no) => { if (window.Peer) return yes(); const s = document.createElement('script'); s.src = 'lib/peerjs.min.js'; s.onload = yes; s.onerror = () => { lib.p = null; no(new Error('lib')); }; document.head.append(s); }));
  const kinds = d => { const t = d && d.sdp || ''; return { pub: /typ srflx/.test(t), relay: /typ relay/.test(t) }; };
  function whyNot(pc) {
    if (!pc) return 'The connection never started. Try again.'; const a = kinds(pc.localDescription), b = kinds(pc.remoteDescription), brave = navigator.brave ? ' In Brave, open Settings, search for WebRTC and set the IP handling policy to Default.' : '';
    if (!pc.remoteDescription) return 'Your friend’s browser did not answer. Ask them to bring the game’s tab to the front, then try again.';
    if (!a.pub && !a.relay) return 'This browser or network is hiding its address, so your friend’s browser cannot reach it. Turn off any VPN.' + brave;
    if (!b.pub && !b.relay) return 'Your friend’s browser or network is hiding its address. Ask them to turn off any VPN.';
    return 'The room is open, but these two networks would not allow a direct line. Try another browser or network, such as a phone hotspot.' + brave;
  }
  const put = (c, m) => { if (c && c.open) try { c.send(m); } catch (e) { } };
  // Everyone else gets m. Guests send to the host, who passes on the kinds that everyone needs
  const SHARED = new Set(['p', 'e', 'l', 'n', 'rd', 'ps', 'out', 'pa', 'pb', 'pz', 'pr']);
  N.send = m => { if (!N.on) return; if (N.host) for (const l of links.values()) put(l.c, { ...m, f: 0 }); else put(up, m); };
  const add = (id, h) => { const p = { id, n: name(h && h.n), look: cleanLook(h && h.look), ready: false }; N.players.set(id, p); return p; };
  function gone(id) { const l = links.get(id), p = N.players.get(id); if (!l) return; links.delete(id); N.players.delete(id); try { l.c.close(); } catch (e) { } for (const q of links.values()) put(q.c, { k: 'gone', f: 0, id }); N.onLeave(p); N.onChange(); }
  function shared(f, m) { const p = N.players.get(f); if (!p) return; if (m.k === 'l') p.look = cleanLook(m.look); if (m.k === 'n') { p.n = name(m.n); } if (m.k === 'rd') p.ready = !!m.v; N.onMsg(f, m, p); if (m.k === 'n' || m.k === 'rd') N.onChange(); }
  function fromGuest(l, m) {
    if (!m || typeof m !== 'object' || typeof m.k !== 'string') return; l.got = performance.now(); if (m.k === 'pi') return;
    if (m.k === 'hi') {
      if (l.id !== undefined) return; if (m.v !== PROTO) { put(l.c, { k: 'old' }); setTimeout(() => l.c.close(), 500); return; }
      let id = 1; while (links.has(id)) id++; if (id >= MAX) { put(l.c, { k: 'full' }); setTimeout(() => l.c.close(), 500); return; }
      l.id = id; links.set(id, l); const p = add(id, m), h = N.hello(); put(l.c, { k: 'wel', id, list: [{ id: 0, n: h.n, look: h.look, ready: N.ready }, ...[...N.players.values()].filter(q => q.id !== id)] });
      for (const [i, q] of links) if (i !== id) put(q.c, { k: 'in', f: 0, id, n: p.n, look: p.look }); N.onJoin(p); N.onChange(); return;
    }
    if (l.id === undefined) return; if (m.k === 'bye') return gone(l.id);
    if (SHARED.has(m.k)) for (const [i, q] of links) if (i !== l.id) put(q.c, { ...m, f: l.id }); shared(l.id, m);
  }
  function fromHost(m) {
    if (!m || typeof m !== 'object' || typeof m.k !== 'string') return; N.got = performance.now(); const k = m.k; if (k === 'pi') return;
    if (k === 'full') return lost('That room already has four players.'); if (k === 'old') return lost('Your games are different versions. Everyone should reload the page, then open a new room.'); if (k === 'bye') return lost('The player who opened the room left, so it closed.');
    if (k === 'wel') { N.id = m.id | 0; N.players.clear(); for (const q of Array.isArray(m.list) ? m.list.slice(0, MAX) : []) add(q.id | 0, q).ready = !!q.ready; N.welcome && N.welcome(); return; }
    if (k === 'in') { const p = add(m.id | 0, m); N.onJoin(p); N.onChange(); return; } if (k === 'gone') { const p = N.players.get(m.id); if (p) { N.players.delete(m.id); N.onLeave(p); N.onChange(); } return; }
    shared(m.f | 0, m);
  }
  function begin(o) {
    Object.assign(N, { on: true, ready: false, got: performance.now() }, o); try { history.replaceState(null, '', location.pathname + '?room=' + N.code + location.hash); } catch (e) { }
    clearInterval(beat); beat = setInterval(() => { N.send({ k: 'pi' }); const t = performance.now(); if (N.host) { for (const [id, l] of links) if (t - l.got > 20000) gone(id); } else if (t - N.got > 20000) lost('The connection to the room was lost.'); }, 2000); N.onChange();
  }
  N.leave = () => { clearInterval(beat); N.send({ k: 'bye' }); const p = peer; peer = up = null; links.clear(); N.players.clear(); Object.assign(N, { on: false, host: false, id: 0, busy: 0, ready: false, code: '' }); mem(''); if (p) setTimeout(() => { try { p.destroy(); } catch (e) { } }, 250); try { history.replaceState(null, '', location.pathname + location.hash); } catch (e) { } N.onChange(); };
  const lost = (t, code) => { N.leave(); N.onLost(t, code); };
  N.open = async () => {
    if (N.on || N.busy) return; const go = N.busy = Symbol(); N.onStatus('Opening a room');
    try {
      await Promise.all([lib(), getRelay()]); let p = null, code = mem();
      for (let i = 0; i < 5 && !p; i++) { code = i === 0 && code ? code : newCode(); p = await new Promise((yes, no) => { const q = new Peer(PRE + code, opts()); q.once('open', () => yes(q)); q.once('error', e => { q.destroy(); e.type === 'unavailable-id' ? yes(null) : no(e); }); }); }
      if (!p) throw new Error('id'); if (N.busy !== go) return p.destroy(); peer = p; N.busy = 0; mem(code); p.off('error'); p.on('error', e => console.warn(e.type || e));
      p.on('connection', c => { const l = { c, got: performance.now() }; c.on('data', m => { if (peer === p) fromGuest(l, m); }); c.on('close', () => { if (l.id !== undefined && links.get(l.id) === l) gone(l.id); }); });
      p.on('disconnected', () => { if (peer === p && !p.destroyed) setTimeout(() => { try { p.reconnect(); } catch (e) { } }, 1500); });
      begin({ host: true, id: 0, code });
    } catch (e) { console.warn(e); if (N.busy === go) lost('Could not open a room. Check your internet connection and try again.'); }
  };
  N.join = async code => {
    code = cleanCode(code); if (N.on || N.busy || !code) return; const go = N.busy = Symbol(); N.onStatus('Joining room ' + code); let p;
    try {
      await Promise.all([lib(), getRelay()]); p = await new Promise((yes, no) => { const q = new Peer(opts()); q.once('open', () => yes(q)); q.once('error', no); }); let c;
      for (let n = 0; ; n++) {
        c = p.connect(PRE + code, { reliable: true, serialization: 'json' });
        try { await new Promise((yes, no) => { const t = setTimeout(() => no(new Error('time')), 14000), bad = e => { clearTimeout(t); no(e); }; c.once('open', () => { clearTimeout(t); yes(); }); c.once('error', bad); p.once('error', bad); }); break; }
        catch (e) { if (e.type === 'peer-unavailable' || N.busy !== go) throw e; e.why = whyNot(c.peerConnection); if (n) throw e; try { c.close(); } catch (x) { } N.onStatus('Still trying to reach your friend'); }
      }
      if (N.busy !== go) return p.destroy(); peer = p; up = c;
      await new Promise((yes, no) => { const t = setTimeout(() => no(new Error('time')), 10000); N.welcome = () => { clearTimeout(t); N.welcome = null; yes(); }; c.on('data', m => { if (up === c) fromHost(m); }); c.on('close', () => { if (up === c) lost('The connection to the room was lost.'); }); put(c, { k: 'hi', v: PROTO, ...N.hello() }); });
      if (N.busy !== go) return; N.busy = 0; begin({ host: false, code });
    } catch (e) { console.warn(e); try { p && p.destroy(); } catch (x) { } if (N.busy === go) lost(e.type === 'peer-unavailable' ? `There is no open room called ${code}. Your friend may have closed it, so ask for a new link.` : e.message === 'lib' || e.type === 'network' || e.type === 'server-error' ? 'Could not reach the service that connects players. Check your internet connection and try again.' : e.why || whyNot(null), code); }
  };
  addEventListener('pagehide', () => { if (N.on) N.send({ k: 'bye' }); });
  return N;
})();
