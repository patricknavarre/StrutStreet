// fx.js: the finish on every picture. The scene is drawn in high dynamic range, then gets soft contact shadows, glow and a colour grade.
// It also gives every surface a little texture and a rim of light, by adding to three.js's own shaders. Slower devices step down by themselves.
const FX = (() => {
  /* ---------- surfaces: patterns made in the shader, so nothing has to download ---------- */
  const K = THREE.ShaderChunk, G = (k, a) => { K[k] += '\n#ifdef STANDARD\n' + a + '\n#endif\n'; };
  G('common', `#ifdef HAIR
varying vec3 vTan; varying vec3 vInf; uniform vec3 uHi;
#endif
varying vec3 vObj;
float h31(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float vnoise(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}`);
  G('begin_vertex', `vObj = position;
#ifdef HAIR
#ifdef HAIRSOLID
  { float k = smoothstep(-.12, -.6, position.y); vTan = normalize(normalMatrix * vec3(0., -1., 0.)); vInf = vec3(k, 1., .5); transformed += uSw * k * 1.1; }
#else
  vTan = normalize(normalMatrix * tang); vInf = inf; transformed += uSw * inf.x * 1.25; transformed.xz += inf.x * .0075 * vec2(sin(uT * 1.7 + position.x * 24. + position.y * 7.), cos(uT * 1.3 + position.z * 21. + position.y * 6.));
#endif
#endif`); K.uv_pars_vertex = '#if defined(STANDARD) && defined(HAIR)\nuniform vec3 uSw; uniform float uT;\n#ifndef HAIRSOLID\nattribute vec3 tang; attribute vec3 inf;\n#endif\n#endif\n' + K.uv_pars_vertex;
  G('color_fragment', `float grain = vnoise(vObj * 3.1) * .6 + vnoise(vObj * 13.) * .4, bump = 0.; // broad patches and fine speckle
#if defined(LEAF)
  float lf = vnoise(vObj * 5.5) * .6 + vnoise(vObj * 15.) * .4; diffuseColor.rgb *= .62 + .72 * lf; diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.18, 1.1, .7), smoothstep(.5, .85, lf)); bump = lf * .09;
#elif defined(SIDING)
  float bd = fract(vObj.y * 3.4), gv = mix(smoothstep(0., .14, bd), .93, clamp(fwidth(vObj.y * 3.4) * 2.2, 0., 1.)); diffuseColor.rgb *= (.76 + .24 * gv) * (.94 + .12 * vnoise(vec3(floor(vObj.y * 3.4) * 7., vObj.xz * .6))) * (.96 + .08 * grain); bump = grain * .003;
#elif defined(STONE)
  diffuseColor.rgb *= .86 + .22 * grain; bump = grain * .012;
#elif defined(PLANK)
  float wg = vnoise(vec3(vObj.x * 2., vObj.y * 34., vObj.z * 34.)) * .5 + vnoise(vec3(vObj.xz * 4., vObj.y * 9.)) * .5; diffuseColor.rgb *= .74 + .42 * wg; bump = wg * .006;
#elif defined(LAWN)
  float g1 = vnoise(vObj * .35), g2 = vnoise(vObj * 2.2), g3 = vnoise(vObj * 26.); diffuseColor.rgb *= .5 + .24 * g1 + .2 * g2 + .3 * g3; diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.12, 1.03, .8), g1 * .5); bump = g3 * .02;
#elif defined(HAIR)
#ifndef HAIRSOLID
  diffuseColor.rgb *= vInf.y * mix(.5, 1.12, smoothstep(0., .45, vInf.z));
#else
  diffuseColor.rgb *= .82 + .36 * vnoise(vObj * vec3(90., 14., 90.));
#endif
#elif defined(SKIN)
  diffuseColor.rgb *= .97 + .06 * grain; bump = vnoise(vObj * 420.) * .00022;
#elif defined(RIM)
  diffuseColor.rgb *= .97 + .05 * grain; bump = (vnoise(vObj * vec3(11., 17., 11.) + 3.) * .7 + vnoise(vObj * vec3(26., 13., 26.)) * .3) * .0075; // soft folds in the cloth
#else
  diffuseColor.rgb *= .95 + .09 * grain; bump = grain * .0025;
#endif`);
  G('roughnessmap_fragment', 'roughnessFactor = clamp(roughnessFactor * (.88 + .24 * grain), .04, 1.);');
  G('normal_fragment_maps', `#if !defined(HAIR)
  { vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), bA = cross(sy, normal), bB = cross(normal, sx); float dt = dot(sx, bA), hx = dFdx(bump), hy = dFdy(bump), near1 = 1. - smoothstep(9., 34., vViewPosition.z); vec3 gr = sign(dt) * (hx * bA + hy * bB) * near1; vec3 bn = normalize(abs(dt) * normal - gr); if (abs(dt) > 1e-12) normal = bn; }
#endif`);
  K.tonemapping_fragment = `#if defined(STANDARD) && defined(HAIR) && NUM_DIR_LIGHTS > 0
  { vec3 V1 = normalize(vViewPosition), N1 = normalize(normal), L1 = directionalLights[0].direction, T1 = normalize(vTan), H1 = normalize(L1 + V1); float sh = (vnoise(vec3(vObj.xz * 60., 1.)) - .5) * .22, lit = smoothstep(-.25, .5, dot(N1, L1)); float a1 = dot(normalize(T1 + N1 * (sh - .1)), H1), a2 = dot(normalize(T1 + N1 * (sh + .14)), H1); float s1 = pow(max(0., 1. - a1 * a1), 60.), s2 = pow(max(0., 1. - a2 * a2), 14.); gl_FragColor.rgb += (uHi * .2 * s1 + diffuseColor.rgb * .62 * s2) * lit * directionalLights[0].color * .5; float fr = pow(1. - clamp(abs(dot(N1, V1)), 0., 1.), 2.6); gl_FragColor.rgb += diffuseColor.rgb * fr * .45; }
#endif
#if defined(STANDARD) && defined(SKIN)
  { vec3 V1 = normalize(vViewPosition), N1 = normalize(normal); float fr = pow(1. - clamp(dot(N1, V1), 0., 1.), 3.); gl_FragColor.rgb += diffuseColor.rgb * vec3(1., .62, .5) * fr * .3;
#if NUM_DIR_LIGHTS > 0
    float nl = dot(N1, directionalLights[0].direction), sss = exp(-pow((nl - .06) / .3, 2.)); gl_FragColor.rgb += diffuseColor.rgb * vec3(.55, .13, .07) * sss * directionalLights[0].color * .22;
#endif
  }
#endif
#if defined(STANDARD) && defined(RIM)
  { float fr = pow(1. - clamp(dot(normalize(normal), normalize(vViewPosition)), 0., 1.), 3.2); gl_FragColor.rgb += (diffuseColor.rgb * .55 + .1) * fr * vec3(1., .86, .8) * RIM; }
#endif\n` + K.tonemapping_fragment;
  const as = (m, k, v = '') => { m.defines = Object.assign({}, m.defines, { [k]: v }); return m; };

  /* ---------- the picture ---------- */
  const vert = 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }', tri = new THREE.BufferGeometry();
  tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); tri.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
  const S = new THREE.Scene(), Q = new THREE.Mesh(tri, null), cam0 = new THREE.Camera(); Q.frustumCulled = false; S.add(Q);
  const pass = (f, u) => new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader: 'varying vec2 u;\n' + f, uniforms: Object.fromEntries(Object.entries(u).map(([k, v]) => [k, { value: v }])), depthTest: false, depthWrite: false, toneMapped: false });
  const V2 = () => new THREE.Vector2(), M4 = () => new THREE.Matrix4();
  const mAO = pass(`uniform sampler2D d; uniform mat4 ip; uniform mat4 pj; uniform vec2 px; uniform float rad;
vec3 at(vec2 c){ vec4 p = ip * vec4(vec3(c, texture2D(d, c).x) * 2. - 1., 1.); return p.xyz / p.w; }
void main(){ float z0 = texture2D(d, u).x; if (z0 > .99999) { gl_FragColor = vec4(1.); return; } vec3 p = at(u);
  vec3 l = at(u - vec2(px.x, 0.)), r = at(u + vec2(px.x, 0.)), b = at(u - vec2(0., px.y)), t = at(u + vec2(0., px.y));
  vec3 dx = abs(l.z - p.z) < abs(r.z - p.z) ? p - l : r - p, dy = abs(b.z - p.z) < abs(t.z - p.z) ? p - b : t - p, n = normalize(cross(dx, dy));
  float dist = -p.z, ph = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) * 6.2832, s = 0.; vec2 R = vec2(pj[0][0], pj[1][1]) * rad * .5 / dist; R *= min(1., .16 / max(R.x, R.y));
  for (int i = 0; i < 12; i++) { float a = ph + float(i) * 2.4, q = sqrt((float(i) + .5) / 12.); vec3 v = at(u + vec2(cos(a), sin(a)) * q * R) - p; float vv = dot(v, v); s += max(0., dot(v, n) - .02 - dist * .006) / (vv + .012) * smoothstep(rad * rad * 2.2, 0., vv); }
  float ao = max(0., 1. - s * rad * .34); gl_FragColor = vec4(mix(ao, 1., smoothstep(18., 45., dist)), dist / 100., 0., 1.); }`, { d: null, ip: M4(), pj: M4(), px: V2(), rad: .55 });
  const mBlur = pass(`uniform sampler2D a; uniform vec2 px; void main(){ vec2 c = texture2D(a, u).xy; float s = c.x, w = 1.; for (int x = -2; x < 2; x++) for (int y = -2; y < 2; y++) { vec2 q = texture2D(a, u + (vec2(x, y) + .5) * px).xy; float k = max(0., 1. - abs(q.y - c.y) * 900. / (1. + c.y * 60.)); s += q.x * k; w += k; } gl_FragColor = vec4(s / w, c.y, 0., 1.); }`, { a: null, px: V2() });
  const mBright = pass(`uniform sampler2D a; uniform vec2 px; uniform float th; vec3 g(vec2 o){ return min(texture2D(a, u + o * px).rgb, vec3(12.)); } void main(){ vec3 c = (g(vec2(-1,-1)) + g(vec2(1,-1)) + g(vec2(-1,1)) + g(vec2(1,1))) * .25; float m = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * smoothstep(th, th + .7, m), 1.); }`, { a: null, px: V2(), th: 1.6 });
  const mDown = pass(`uniform sampler2D a; uniform vec2 px; vec3 g(float x, float y){ return texture2D(a, u + vec2(x, y) * px).rgb; } void main(){ gl_FragColor = vec4(g(0.,0.) * .25 + (g(-1.,-1.) + g(1.,-1.) + g(-1.,1.) + g(1.,1.)) * .125 + (g(-2.,0.) + g(2.,0.) + g(0.,-2.) + g(0.,2.)) * .0625, 1.); }`, { a: null, px: V2() });
  const mUp = pass(`uniform sampler2D a; uniform sampler2D b; uniform vec2 px; vec3 g(float x, float y){ return texture2D(a, u + vec2(x, y) * px).rgb; } void main(){ gl_FragColor = vec4(texture2D(b, u).rgb + (g(0.,0.) * 4. + (g(-1.,0.) + g(1.,0.) + g(0.,-1.) + g(0.,1.)) * 2. + g(-1.,-1.) + g(1.,-1.) + g(-1.,1.) + g(1.,1.)) / 16. * .9, 1.); }`, { a: null, b: null, px: V2() });
  // The tone curve leaves ordinary colours alone and rolls off only the brightest, so the pinks and reds stay as vivid as they were picked
  const mOut = pass(`uniform sampler2D a; uniform sampler2D ao; uniform sampler2D bl; uniform float aok; uniform float blk; uniform float ex; uniform float sat; uniform float con; uniform float vig; uniform vec3 lo; uniform vec3 hi; uniform float asp;
vec3 tone(vec3 c){ float x = min(c.r, min(c.g, c.b)), o = x < .08 ? x - 6.25 * x * x : .04; c -= o; float p = max(c.r, max(c.g, c.b)), s = .72; if (p < s) return c + o * .4; float d = 1. - s, np = 1. - d * d / (p + d - s); c *= np / p; float g = 1. - 1. / (.12 * (p - np) + 1.); return mix(c, vec3(np), g); }
void main(){ vec3 c = texture2D(a, u).rgb; float k = mix(1., texture2D(ao, u).x, aok), l = dot(c, vec3(.2126, .7152, .0722)); k = mix(k, 1., smoothstep(.9, 2., l)); c *= mix(vec3(.42, .2, .3) * (1. - k) + k, vec3(k), .35); c += texture2D(bl, u).rgb * blk; c = tone(c * ex);
  l = dot(c, vec3(.2126, .7152, .0722)); c = mix(vec3(l), c, sat); c *= mix(lo, hi, smoothstep(.0, .75, l)); c = max(c, 0.); c = pow(c, vec3(1. / 2.2)); c = mix(c, c * c * (3. - 2. * c), con); vec2 q = (u - .5) * vec2(min(asp, 1.6), 1.); c *= 1. - vig * smoothstep(.35, 1.15, length(q));
  c += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) - .5) / 255.; gl_FragColor = vec4(c, 1.); }`, { a: null, ao: null, bl: null, aok: 1, blk: .3, ex: 1, sat: 1.1, con: .3, vig: .25, lo: new THREE.Vector3(1, 1, 1), hi: new THREE.Vector3(1, 1, 1), asp: 1 });
  const LOOK = { // exposure, saturation, contrast, glow, contact shadow, vignette, shadow tint, highlight tint
    town: [1.04, 1.09, .27, .34, 1, .22, [.94, .97, 1.08], [1.03, 1, .96]], home: [1.04, 1.07, .27, .3, 1, .2, [.94, .98, 1.06], [1.03, 1, .95]], inside: [1.17, 1.07, .22, .36, .8, .24, [.97, .97, 1.06], [1, 1, .99]],
    stage: [1.06, 1.1, .3, .62, .9, .42, [1.02, .92, 1.1], [1.02, .99, 1]], studio: [1, 1.1, .24, .4, .9, .16, [1, .97, 1.04], [1.01, 1, .99]]
  };
  let R = null, main = null, half = [], bl = [], up = [], white = null, w = 0, h = 0, level = 0, base = 1, slow = 0, n = 0, auto = true, floaty = false;
  const rt = (a, b, o = {}) => new THREE.WebGLRenderTarget(Math.max(1, a | 0), Math.max(1, b | 0), Object.assign({ type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, stencilBuffer: false }, o));
  function free() { for (const t of [main, ...half, ...bl, ...up]) if (t) { if (t.depthTexture) t.depthTexture.dispose(); t.dispose(); } main = null; half = []; bl = []; up = []; }
  function build() {
    free(); if (!level) return; const d = new THREE.DepthTexture(w, h, THREE.UnsignedIntType), o = { depthBuffer: true, depthTexture: d }; main = new THREE.WebGLMultisampleRenderTarget(w, h, Object.assign({ type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, stencilBuffer: false }, o)); main.samples = Math.min(4, R.capabilities.maxSamples || 4);
    if (level > 2) half = [rt(w / 2, h / 2), rt(w / 2, h / 2)]; if (level > 1) for (let i = 1, a = w / 2, b = h / 2; i < 7 && Math.min(a, b) > 6; i++, a /= 2, b /= 2) { bl.push(rt(a, b)); up.push(rt(a, b)); }
  }
  const draw = (m, t) => { Q.material = m; R.setRenderTarget(t); R.render(S, cam0); };
  const F = {
    as, on: false, get level() { return level; },
    init(r, touch) { R = r; base = R.getPixelRatio(); floaty = R.capabilities.isWebGL2 && !!(R.extensions.get('EXT_color_buffer_float') || R.extensions.get('EXT_color_buffer_half_float')); white = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1, THREE.RGBAFormat); white.needsUpdate = true; F.touch = touch; F.set('auto'); },
    // 'auto' starts high and steps down if the game runs slowly; 'high' and 'fast' stay put
    set(q) { auto = q === 'auto'; F.go(!floaty ? 0 : q === 'fast' ? 1 : F.touch && auto ? 2 : 3); },
    go(l) { level = l; n = slow = 0; R.setPixelRatio(l > 2 ? base : l > 1 ? Math.min(base, F.touch ? 1.4 : 1.25) : Math.min(base, 1)); F.on = l > 0; w = 0; if (F.resize) F.resize(); },
    watch(dt) { if (!auto || !F.on || document.hidden || dt > .4) return; n++; if (dt > .03) slow++; if (n >= 150) { if (slow > 95 && level > 1) F.go(level - 1); else n = slow = 0; } },
    render(scene, cam, look) {
      if (!F.on) { R.setRenderTarget(null); R.render(scene, cam); return; } const s = R.getDrawingBufferSize(V2()); if (s.x !== w || s.y !== h) { w = s.x; h = s.y; build(); }
      const L = LOOK[look] || LOOK.town, clear = R.autoClear; R.shadowMap.autoUpdate = true; R.setRenderTarget(main); R.render(scene, cam); R.shadowMap.autoUpdate = false; const o = mOut.uniforms;
      if (half.length) { const a = mAO.uniforms; a.d.value = main.depthTexture; a.ip.value.copy(cam.projectionMatrixInverse); a.pj.value.copy(cam.projectionMatrix); a.px.value.set(1.5 / w, 1.5 / h); draw(mAO, half[0]); mBlur.uniforms.a.value = half[0].texture; mBlur.uniforms.px.value.set(2 / w, 2 / h); draw(mBlur, half[1]); }
      if (bl.length) { mBright.uniforms.a.value = main.texture; mBright.uniforms.px.value.set(1 / w, 1 / h); draw(mBright, bl[0]); for (let i = 1; i < bl.length; i++) { mDown.uniforms.a.value = bl[i - 1].texture; mDown.uniforms.px.value.set(1 / bl[i - 1].width, 1 / bl[i - 1].height); draw(mDown, bl[i]); } let a = bl[bl.length - 1]; for (let i = bl.length - 2; i >= 0; i--) { mUp.uniforms.a.value = a.texture; mUp.uniforms.b.value = bl[i].texture; mUp.uniforms.px.value.set(1 / a.width, 1 / a.height); draw(mUp, up[i]); a = up[i]; } o.bl.value = a.texture; }
      o.a.value = main.texture; o.ao.value = half.length ? half[1].texture : white; o.aok.value = half.length ? L[4] : 0; if (!bl.length) o.bl.value = white; o.blk.value = bl.length ? L[3] * .22 : 0; [o.ex.value, o.sat.value, o.con.value] = L; o.vig.value = L[5]; o.lo.value.set(...L[6]); o.hi.value.set(...L[7]); o.asp.value = w / h; draw(mOut, null); R.shadowMap.autoUpdate = true; R.autoClear = clear;
    }
  };
  return F;
})();
// Something that shines: brighter than white, so it glows
const shine = (c, k = 2.2, o = {}) => { const m = new THREE.MeshBasicMaterial(Object.assign({ color: C(c) }, o)); m.color.multiplyScalar(k); return m; };

/* ---------- sky, sun and grass ---------- */
function makeSky(size = 150) { // painted once: deep blue down to a peach horizon, soft clouds, and a sun that glows
  const t = canvasTex(2048, 1024, (x, w, h) => {
    const g = x.createLinearGradient(0, 0, 0, h * .56); g.addColorStop(0, '#1f7fd0'); g.addColorStop(.42, '#58b4ec'); g.addColorStop(.72, '#a9dcf3'); g.addColorStop(.88, '#ffe3c4'); g.addColorStop(1, '#ffbfa3'); x.fillStyle = g; x.fillRect(0, 0, w, h); const r = rnd(11);
    const puff = (px, py, s, a, c) => { const q = x.createRadialGradient(px, py, 0, px, py, s); q.addColorStop(0, c + a); q.addColorStop(.5, c + Math.round(parseInt(a, 16) * .55).toString(16).padStart(2, '0')); q.addColorStop(1, c + '00'); x.fillStyle = q; x.fillRect(px - s, py - s, s * 2, s * 2); };
    for (let i = 0; i < 17; i++) { const cx = (i + r() * .8) / 17 * w, cy = h * (.33 + r() * .1), k = .55 + r() * .9; for (const [c, dy, a] of [['#e9a9b8', 16, '58'], ['#ffd9cd', 6, '80'], ['#ffffff', -7, 'd0']]) for (let j = 0; j < 20; j++) { const u = (j / 19 - .5) * 2, s = (20 + r() * 26) * k * (1.15 - Math.abs(u) * .7); for (const o of [-w, 0, w]) puff(cx + u * 120 * k + o, cy + dy * k - (1 - u * u) * 24 * k * r(), s, a, c); } }
  }, false); t.anisotropy = 4;
  const g = new THREE.Group(), dome = new THREE.Mesh(new THREE.SphereGeometry(size, 48, 32), new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide, fog: false, depthWrite: false })); dome.renderOrder = -2; g.add(dome);
  const halo = canvasTex(256, 256, x => { const q = x.createRadialGradient(128, 128, 0, 128, 128, 128); q.addColorStop(0, '#fff'); q.addColorStop(.12, '#fff4d8'); q.addColorStop(.2, '#ffdf9a88'); q.addColorStop(1, '#ffcf9a00'); x.fillStyle = q; x.fillRect(0, 0, 256, 256); }, false), sun = new THREE.Sprite(new THREE.SpriteMaterial({ map: halo, fog: false, depthWrite: false, blending: THREE.AdditiveBlending, transparent: true })); sun.material.color.setScalar(1.7); sun.scale.setScalar(size * .42); sun.position.set(13, 16, 15).normalize().multiplyScalar(size * .93); sun.renderOrder = -1; g.add(sun); return g;
}
function grassPatch(s, n, spot, h = .2) { // little blades that sway. spot(i) gives [x, z] or nothing
  const g = new THREE.BufferGeometry(), v = [], c = []; for (const a of [0, 1.1, 2.3]) { const x = Math.cos(a), z = Math.sin(a), o = a * .035; v.push(-x * .012 + o, 0, -z * .012, x * .012 + o, 0, z * .012, o + x * .03, 1, z * .035); c.push(.7, .8, .62, .7, .8, .62, 1.7, 1.6, 1.15); } g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Array(9).fill([0, 1, 0]).flat(), 3));
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), T = { value: 0 }; m.onBeforeCompile = q => { q.fragmentShader = q.fragmentShader.split('gl_FrontFacing').join('true'); q.uniforms.tm = T; q.vertexShader = 'uniform float tm;\n' + q.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvec3 wp = instanceMatrix[3].xyz; transformed.xz += position.y * vec2(.045, .03) * sin(tm * 1.7 + wp.x * .7 + wp.z * .5);'); };
  const I = new THREE.InstancedMesh(g, m, n), M = new THREE.Matrix4(), E = new THREE.Euler(), q = new THREE.Quaternion(), r = rnd(77); let k = 0; for (let i = 0; i < n * 3 && k < n; i++) { const p = spot(r); if (!p) continue; const z = h * (.55 + r() * .8); M.compose(V(p[0], 0, p[1]), q.setFromEuler(E.set(0, r() * TAU, 0)), V(1.1, z, 1.1)); I.setMatrixAt(k, M); I.setColorAt(k++, C(['#6fae46', '#86c455', '#5c9c40', '#9ad066'][Math.floor(r() * 4)])); } I.count = k; I.receiveShadow = true; I.frustumCulled = false; s.add(I); const old = s.userData.sway || []; old.push(T); s.userData.sway = old; return I;
}
function makeOutdoorEnv(renderer) { // what shiny things reflect outside: blue above, a bright sun, warm paving below
  const s = new THREE.Scene(); s.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 24), new THREE.MeshBasicMaterial({ side: THREE.BackSide, map: canvasTex(16, 256, (x, w, h) => { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#4aa6e8'); g.addColorStop(.42, '#bfe6f7'); g.addColorStop(.5, '#ffe6cf'); g.addColorStop(.54, '#e9a594'); g.addColorStop(1, '#c98577'); x.fillStyle = g; x.fillRect(0, 0, w, h); }, false) })));
  for (const [x, y, z, r, k] of [[5, 6.5, 5.5, 1.1, 34], [-6, 5, -4, 2.2, 3]]) { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(k, k * .92, k * .8) })); m.position.set(x, y, z); s.add(m); } const p = new THREE.PMREMGenerator(renderer), t = p.fromScene(s, .02).texture; p.dispose(); return t;
}
