// ===== YIN · YANG GALLERY v2 — immersive podium + yin-yang pavilion =====
// Globals expected: THREE, OrbitControls, canvas, width, height
// Optional globals (shareable page): EffectComposer, RenderPass, UnrealBloomPass, OutputPass, EXRLoader, YY_ASSETS (base url)
const D2R = Math.PI / 180;
let seed = 11;
const rnd = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const rr = (a, b) => a + (b - a) * rnd();
const G = (n) => (typeof globalThis[n] !== 'undefined' ? globalThis[n] : undefined);

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(width, height);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(40, width / height, 0.3, 2000);
camera.position.set(39, 24, -37);   // opening view: three-quarter aerial, stair lower left, avenue and yin-yang garden beyond
const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(-2, 4, 4); controls.enableDamping = true; controls.maxPolarAngle = 1.54; controls.minDistance = 1.5; controls.maxDistance = 300;

// ---------- post (bloom) when available ----------
let composer = null, bloom = null;
if (G('EffectComposer') && G('OutputPass')) {
  const crt = new THREE.WebGLRenderTarget(width * renderer.getPixelRatio(), height * renderer.getPixelRatio(), { type: THREE.HalfFloatType, samples: renderer.capabilities.isWebGL2 ? 4 : 0 });
  composer = new EffectComposer(renderer, crt);
  composer.addPass(new RenderPass(scene, camera));
  bloom = new UnrealBloomPass(new THREE.Vector2(width, height), 0.5, 0.45, 0.9); composer.addPass(bloom);
  composer.addPass(new OutputPass());
}

// ---------- sky ----------
const skyU = { t: { value: 0 }, ca: { value: 0.5 }, hz: { value: new THREE.Color() }, cl: { value: new THREE.Color() }, cs: { value: new THREE.Color() }, stars: { value: 0 }, top: { value: new THREE.Color() }, mid: { value: new THREE.Color() }, bot: { value: new THREE.Color() }, sunDir: { value: new THREE.Vector3(0, 1, 0) }, sunCol: { value: new THREE.Color() } };
const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, uniforms: skyU,
  vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: `uniform float stars, t, ca; uniform vec3 top, mid, bot, hz, cl, cs, sunDir, sunCol; varying vec3 vP;
  float hsh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hsh(i), hsh(i + vec2(1, 0)), f.x), mix(hsh(i + vec2(0, 1)), hsh(i + vec2(1, 1)), f.x), f.y); }
  float fb(vec2 p){ float v = 0., a = .5; for (int i = 0; i < 6; i++) { v += a * vn(p); p = p * 2.03 + vec2(3.1, 1.7); a *= .5; } return v; }
  void main(){
    vec3 d = normalize(vP); float h = d.y; vec3 c;
    // horizon glow -> mid band -> zenith
    if (h > 0.0) { c = mix(hz, mid, smoothstep(0.0, 0.22, h)); c = mix(c, top, smoothstep(0.15, 0.9, h)); } else c = mix(hz, bot, clamp(-h * 5.0, 0.0, 1.0));
    float s = max(dot(d, normalize(sunDir)), 0.0);
    c += sunCol * (pow(s, 900.0) * 9.0 + pow(s, 40.0) * 0.45 + pow(s, 5.0) * 0.18 * (1.0 - smoothstep(0.0, 0.5, h)));
    // drifting clouds, lit by the sun on the sun side
    if (h > 0.0) { vec2 p = d.xz / (h + 0.1) * 0.75 + vec2(t * 0.0035, t * 0.0012);
      float n = fb(p * 1.4), n2 = fb(p * 3.1 + 7.3);
      float cov = smoothstep(1.0 - ca, 1.0 - ca + 0.32, n * 0.8 + n2 * 0.25);
      float fade = smoothstep(0.015, 0.14, h) * (1.0 - 0.4 * smoothstep(0.55, 1.0, h));
      vec3 cc = mix(cs, cl, clamp(n2 * 1.4 - 0.25 + pow(s, 4.0) * 0.8, 0.0, 1.0)) * (0.75 + 0.5 * pow(s, 3.0));
      c = mix(c, cc, cov * fade * 0.95); }
    if (stars > 0.0 && h > 0.0) { vec2 sp = vec2(atan(d.z, d.x) * 120.0, asin(d.y) * 120.0); vec2 id = floor(sp); vec2 f = fract(sp) - 0.5; float r = fract(sin(dot(id, vec2(12.9898, 78.233))) * 43758.5453); float st = step(0.985, r) * smoothstep(0.32, 0.0, length(f)) * (0.4 + 0.6 * fract(r * 91.7)); c += vec3(st) * stars * smoothstep(0.0, 0.25, h); }
    gl_FragColor = vec4(c, 1.0);
    #include <colorspace_fragment>
  }`
});
const skyDome = new THREE.Mesh(new THREE.SphereGeometry(1200, 64, 32), skyMat); scene.add(skyDome);
// real sky + landscape panoramas (Poly Haven, CC0): shown as the background, graded per mood
const photoU = { map: { value: null }, tint: { value: new THREE.Color(1, 1, 1) }, expo: { value: 1 }, stars: skyU.stars, lift: { value: 0 }, fogCol: { value: new THREE.Color() }, yaw: { value: 0 }, soft: { value: 2.6 } };
const photoMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: photoU,
  vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D map; uniform vec3 tint, fogCol; uniform float expo, stars, lift, yaw, soft; varying vec3 vP;
  void main(){ vec3 d = normalize(vP); float a = atan(d.z, d.x);
    // the photos were taken from a hilltop: drop them so the foot of the mountains sits on our horizon,
    // and below it show only the valley floor (squeezed into a thin band) fading into the ground haze
    const float OFF = -0.08;   // ~4.6 degrees
    float el = asin(clamp(d.y, -1.0, 1.0)), elS = el >= 0.0 ? el + OFF : OFF - 0.035 * smoothstep(0.0, -0.08, el);
    vec2 uv = vec2((a + yaw) / 6.28318 + 0.5, elS / 3.14159 + 0.5);
    float ax = dFdx(a), ay = dFdy(a); ax -= 6.28318 * floor(ax / 6.28318 + 0.5); ay -= 6.28318 * floor(ay / 6.28318 + 0.5);
    vec2 gx = vec2(ax / 6.28318, dFdx(uv.y)) * soft, gy = vec2(ay / 6.28318, dFdy(uv.y)) * soft;   // no seam at the wrap; 'soft' adds a gentle distance blur
    vec3 raw = textureGrad(map, uv, gx, gy).rgb, c = raw * expo * tint + lift;
    float skyMask = smoothstep(0.42, 0.6, dot(raw, vec3(0.3, 0.55, 0.15)));   // bright = open sky, darker = mountains
    c = mix(c, fogCol, smoothstep(0.0, -0.045, el));
    if (stars > 0.0 && d.y > 0.0) { vec2 sp = vec2(a * 120.0, asin(d.y) * 120.0); vec2 id = floor(sp); vec2 f = fract(sp) - 0.5; float r = fract(sin(dot(id, vec2(12.9898, 78.233))) * 43758.5453);
      float st = step(0.982, r) * smoothstep(0.32, 0.0, length(f)) * (0.4 + 0.6 * fract(r * 91.7)); c += vec3(0.85, 0.9, 1.0) * st * stars * skyMask; }
    gl_FragColor = vec4(c, 1.0);
    #include <colorspace_fragment>
  }` });
const skyPhotos = {};
function skyPhoto(name, cb) { if (skyPhotos[name]) { if (skyPhotos[name].image) cb(skyPhotos[name]); return; } const base = G('YY_ASSETS'); if (!base) return;
  skyPhotos[name] = new THREE.TextureLoader().load(base + 'sky/' + name + '.webp', (t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.wrapS = THREE.RepeatWrapping; t.mapping = THREE.EquirectangularReflectionMapping; cb(t); }); }
const pmrem = new THREE.PMREMGenerator(renderer);
const envScene = new THREE.Scene(); envScene.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), skyMat));
let envRT = null, hdrEnv = {};
function rebuildEnv() { if (hdrEnv['photo_' + mode]) { scene.environment = hdrEnv['photo_' + mode]; return; } if (hdrEnv[mode]) { scene.environment = hdrEnv[mode]; return; } if (envRT) envRT.dispose(); envRT = pmrem.fromScene(envScene, 0.04); scene.environment = envRT.texture; }

// ---------- procedural textures (fbm noise, tile-safe) ----------
function makeNoise(n) { const g = new Float32Array(n * n); for (let i = 0; i < g.length; i++) g[i] = rnd(); return (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi; const a = (i, j) => g[((j % n + n) % n) * n + ((i % n + n) % n)]; const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf); return (a(xi, yi) * (1 - u) + a(xi + 1, yi) * u) * (1 - v) + (a(xi, yi + 1) * (1 - u) + a(xi + 1, yi + 1) * u) * v; }; }
const nz = makeNoise(64);
function fbm(x, y, o = 5) { let v = 0, a = 0.5, f = 1; for (let i = 0; i < o; i++) { v += a * nz(x * f, y * f); f *= 2; a *= 0.5; } return v; }
function ctex(w, h, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function pixTex(S, fn) { return ctex(S, S, (g) => { const im = g.createImageData(S, S); const d = im.data; for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const [r, gg, b] = fn(x / S, y / S, x, y); const i = (y * S + x) * 4; d[i] = r; d[i + 1] = gg; d[i + 2] = b; d[i + 3] = 255; } g.putImageData(im, 0, 0); }); }
const rep = (t, rx, ry) => { const n = t.clone(); n.repeat.set(rx, ry ?? rx); n.needsUpdate = true; return n; };
const P = 16; // noise period in texture space -> tile-safe because makeNoise wraps at 64 and we sample 0..P with P | 64
const T = {};
T.granite = pixTex(512, (u, v) => { const n = fbm(u * P, v * P, 6), m = nz(u * 64, v * 64); let c = 26 + n * 26 + (m > 0.86 ? 70 * (m - 0.86) / 0.14 : 0); const fl = nz(u * 64 + 31, v * 64 + 17); if (fl > 0.93) c += 90 * (fl - 0.93) / 0.07; return [c, c, c * 1.05]; });
T.trav = pixTex(512, (u, v) => { const band = fbm(u * 2, v * P * 2, 5); const pit = nz(u * 64, v * 64 * 1.5) > 0.9 ? -22 : 0; const k = 0.82 + band * 0.22; const joint = (Math.abs((v * 4) % 1) < 0.006 || (Math.abs(((u * 2 + Math.floor(v * 4) * 0.5) % 1)) < 0.003)) ? -45 : 0; return [222 * k + pit + joint, 210 * k + pit + joint, 186 * k + pit + joint]; });
T.plaster = pixTex(256, (u, v) => { const n = fbm(u * P, v * P, 5); const c = 236 + n * 14; return [c, c - 2, c - 6]; });
T.concrete = pixTex(512, (u, v) => { const n = fbm(u * P, v * P, 6); const board = Math.abs((v * 8) % 1) < 0.012 ? -18 : 0; const c = 200 + n * 40 + board + (nz(u * 64, v * 64) > 0.92 ? -25 : 0); return [c, c - 2, c - 6]; });
T.lime = pixTex(512, (u, v) => { const n = fbm(u * P, v * P, 6); const s = Math.floor(u * 2) + Math.floor(v * 4) * 3; const tone = (s * 37 % 11) / 11 * 10; const joint = (Math.abs((v * 4) % 1) < 0.008 || Math.abs((u * 2) % 1) < 0.004) ? -40 : 0; const c = 196 + n * 26 + tone + joint; return [c, c - 5, c - 14]; });
T.paver = pixTex(512, (u, v) => { const row = Math.floor(v * 8); const uu = u * 4 + (row % 2) * 0.5; const n = fbm(u * P, v * P, 5); const tone = ((Math.floor(uu) * 13 + row * 7) % 9) * 2.4; const joint = (Math.abs((v * 8) % 1) < 0.03 || Math.abs(uu % 1) < 0.014) ? -55 : 0; const c = 168 + n * 30 + tone + joint; return [c, c - 2, c - 8]; });
T.oak = ctex(1024, 1024, (g, w, h) => {
  const ph = 48; for (let y = 0; y < h; y += ph) { let x = -rr(0, 500); while (x < w) { const L = rr(300, 700); const b = [rr(176, 198), rr(134, 152), rr(96, 112)]; g.fillStyle = `rgb(${b[0] | 0},${b[1] | 0},${b[2] | 0})`; g.fillRect(x, y, L, ph);
      for (let k = 0; k < 16; k++) { g.strokeStyle = `rgba(95,62,32,${rr(0.04, 0.16)})`; g.lineWidth = rr(0.4, 1.8); g.beginPath(); const yy = y + rr(1, ph - 1); g.moveTo(x, yy); g.bezierCurveTo(x + L * 0.3, yy + rr(-4, 4), x + L * 0.6, yy + rr(-4, 4), x + L, yy + rr(-3, 3)); g.stroke(); }
      if (rnd() < 0.3) { g.fillStyle = 'rgba(90,58,30,0.25)'; g.beginPath(); g.ellipse(x + rr(20, L - 20), y + ph / 2, rr(4, 9), rr(2, 5), 0, 0, 7); g.fill(); }
      g.fillStyle = 'rgba(55,38,22,0.45)'; g.fillRect(x, y, 1.5, ph); x += L; }
    g.fillStyle = 'rgba(55,38,22,0.4)'; g.fillRect(0, y, w, 1.2); }
});
T.resin = pixTex(256, (u, v) => { const n = fbm(u * P, v * P, 4); const c = 14 + n * 10; return [c, c, c + 3]; });
T.grass = pixTex(512, (u, v) => { const n = fbm(u * P, v * P, 6), m = nz(u * 64, v * 64); const k = 0.75 + n * 0.45 + (m - 0.5) * 0.15; return [70 * k, 98 * k, 46 * k]; });
T.gravW = pixTex(256, (u, v) => { const m = nz(u * 64, v * 64), n = fbm(u * P, v * P, 3); const rake = Math.sin(v * 64 * Math.PI) * 6; const c = 214 + (m - 0.5) * 50 + n * 10 + rake; return [c, c - 4, c - 12]; });
T.gravB = pixTex(256, (u, v) => { const m = nz(u * 64, v * 64); const c = 36 + (m - 0.5) * 40; return [c, c, c + 3]; });
T.mulch = pixTex(256, (u, v) => { const m = nz(u * 64, v * 64), n = fbm(u * P, v * P, 3); const k = 0.7 + m * 0.5 + n * 0.2; return [62 * k, 46 * k, 34 * k]; });
T.bark = pixTex(256, (u, v) => { const n = fbm(u * P * 2, v * 4, 5); const c = 70 + n * 50; return [c, c * 0.9, c * 0.8]; });

// ---------- materials ----------
const M = {};
const std = (o) => new THREE.MeshStandardMaterial(Object.assign({ side: THREE.DoubleSide }, o));
M.granite = std({ map: rep(T.granite, 12), roughness: 0.35, metalness: 0.0 });
M.graniteSide = std({ map: rep(T.granite, 1), color: 0x9a9a9a, roughness: 0.55 });
M.ceil = std({ color: 0x17171a, roughness: 0.85 });
M.glassDoor = new THREE.MeshPhysicalMaterial({ color: 0xa9c4c8, metalness: 0, roughness: 0.05, transparent: true, opacity: 0.22, envMapIntensity: 0.6, side: THREE.DoubleSide, depthWrite: false });
M.mat = std({ color: 0x232325, roughness: 0.95 });
M.graniteT = std({ map: rep(T.granite, 0.45), roughness: 0.35 });
M.moss = std({ color: 0x2f4a22, roughness: 1 });
M.podium = std({ map: rep(T.granite, 1), color: 0x7d7a76, roughness: 0.6 });
M.resin = std({ map: rep(T.resin, 6), roughness: 0.12, metalness: 0.0 });
M.oak = std({ map: rep(T.oak, 0.25), roughness: 0.55 });
M.oakRamp = std({ map: rep(T.oak, 1.5), roughness: 0.55 });
M.plaster = std({ map: rep(T.plaster, 1), roughness: 0.92 });
M.trav = std({ map: rep(T.trav, 1), color: 0xfbf1e2, roughness: 0.72 });
M.concrete = std({ map: rep(T.concrete, 1), roughness: 0.85 });
M.lime = std({ map: rep(T.lime, 0.25), roughness: 0.7 });
M.limeU = std({ map: rep(T.lime, 1), roughness: 0.7 });
M.roof = std({ map: rep(T.plaster, 0.3), color: 0xf2efe9, roughness: 0.85 });
M.glass = new THREE.MeshPhysicalMaterial({ color: 0xc8dde0, metalness: 0, roughness: 0.03, transparent: true, opacity: 0.12, envMapIntensity: 1.2, side: THREE.DoubleSide, depthWrite: false });
M.glassRail = new THREE.MeshPhysicalMaterial({ color: 0xd9ecef, metalness: 0, roughness: 0.03, transparent: true, opacity: 0.12, envMapIntensity: 2, side: THREE.DoubleSide, depthWrite: false });
M.bronze = std({ color: 0x6a5138, metalness: 0.9, roughness: 0.32 });
M.steel = std({ color: 0xcfd2d4, metalness: 0.95, roughness: 0.22 });
M.blackMetal = std({ color: 0x1b1c1e, metalness: 0.6, roughness: 0.42 });
M.marble = std({ map: rep(T.plaster, 0.5), color: 0xf8f6f2, roughness: 0.16 });
M.corian = std({ color: 0xf5f3ef, roughness: 0.25 });
M.blackGloss = std({ color: 0x0b0b0c, roughness: 0.07, metalness: 0.25 });
M.water = new THREE.MeshPhysicalMaterial({ color: 0x04080b, metalness: 0.2, roughness: 0.06, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 1.0, side: THREE.DoubleSide });
{ // tileable ripple normal map from the wrapped noise; scrolled slowly so the surface shimmers
  const S2 = 256, hgt = (x, y) => fbm(x / S2 * P, y / S2 * P, 4);
  const rip = ctex(S2, S2, (g) => { const im = g.createImageData(S2, S2), d = im.data; for (let y = 0; y < S2; y++) for (let x = 0; x < S2; x++) { const dx = hgt(x + 1, y) - hgt(x - 1, y), dy = hgt(x, y + 1) - hgt(x, y - 1); let nx = -dx * 6, ny = -dy * 6, nz = 1; const L = Math.hypot(nx, ny, nz); nx /= L; ny /= L; nz /= L; const i = (y * S2 + x) * 4; d[i] = (nx * 0.5 + 0.5) * 255; d[i + 1] = (ny * 0.5 + 0.5) * 255; d[i + 2] = (nz * 0.5 + 0.5) * 255; d[i + 3] = 255; } g.putImageData(im, 0, 0); }, false);
  rip.repeat.set(0.25, 0.25); M.water.normalMap = rip; M.water.normalScale.set(0.35, 0.35); M.waterRipple = rip; }
M.paver = std({ map: rep(T.paver, 0.25), roughness: 0.82 });
M.grass = std({ map: rep(T.grass, 0.08), roughness: 1.0 });
M.gravW = std({ map: rep(T.gravW, 0.5), roughness: 1 });
M.gravB = std({ map: rep(T.gravB, 0.5), roughness: 1 });
M.mulch = std({ map: rep(T.mulch, 0.4), roughness: 1 });
M.hedge = std({ color: 0x2e4626, roughness: 1 });
M.bark = std({ map: rep(T.bark, 1, 1), roughness: 1 });
M.figure = std({ color: 0xece9e2, roughness: 0.55 });
M.led = new THREE.MeshStandardMaterial({ color: 0xffe6c2, emissive: 0xffc27a, emissiveIntensity: 2, toneMapped: true, side: THREE.DoubleSide });
M.rampLed = new THREE.MeshStandardMaterial({ color: 0xffe6c2, emissive: 0xffc27a, emissiveIntensity: 2, side: THREE.DoubleSide });
M.stepLed = new THREE.MeshStandardMaterial({ color: 0xffe6c2, emissive: 0xffc27a, emissiveIntensity: 1 });
M.downlight = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff0d8, emissiveIntensity: 3, side: THREE.DoubleSide });
M.lampGlow = new THREE.MeshStandardMaterial({ color: 0xfff1d6, emissive: 0xffd9a0, emissiveIntensity: 3 });
const leafMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 });
const grassBladeMat = std({ color: 0xb8a46a, roughness: 1 });

// ---------- immersive projection shader (original swirling night-sky motif) ----------
const projU = { t: { value: 0 }, k: { value: 1 } };
const projMat = new THREE.ShaderMaterial({ uniforms: projU, side: THREE.DoubleSide, toneMapped: false,
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: `uniform float t; uniform float k; varying vec2 vUv;
  float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
  float n(vec2 p){ vec2 i=floor(p), f=fract(p); vec2 u=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),u.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),u.x), u.y); }
  float fb(vec2 p){ float v=0., a=.5; for(int i=0;i<5;i++){ v+=a*n(p); p=p*2.03+vec2(1.7,9.2); a*=.5; } return v; }
  void main(){
    vec2 p = vec2(vUv.x*1.1, vUv.y*1.6);
    vec2 q = vec2(fb(p + t*.03), fb(p + vec2(5.2,1.3) - t*.025));
    vec2 r = vec2(fb(p + 3.5*q + vec2(1.7,9.2) + t*.05), fb(p + 3.5*q + vec2(8.3,2.8)));
    float f = fb(p + 3.8*r);
    float sw = sin(f*16. + r.x*7. - t*.4)*.5+.5;
    vec3 deep=vec3(.02,.05,.20), mid=vec3(.07,.20,.58), lite=vec3(.42,.70,.96), gold=vec3(1.,.80,.32);
    vec3 col = mix(deep, mid, smoothstep(.25,.75,f));
    col = mix(col, lite, sw*smoothstep(.5,.95,f)*.75);
    col = mix(col, gold*.9, smoothstep(.80,1.,f)*sw*.6);
    vec2 sp = p*vec2(2.2,2.2); vec2 id=floor(sp), g=fract(sp)-.5; float hh=h(id);
    if (hh>.84){ vec2 o=(vec2(h(id+3.),h(id+7.))-.5)*.5; float d=length(g-o); float tw=.75+.25*sin(t*2.+hh*40.); col += gold*(smoothstep(.20,.0,d)*1.4 + smoothstep(.45,.0,d)*.35)*tw; }
    gl_FragColor = vec4(col*k, 1.);
    #include <colorspace_fragment>
  }` });

// ---------- instanced foliage (shared by trees, shrubs, green wall) ----------
// Each instance is a small cluster of leaves/petals: three crossed cards with an alpha-cut texture,
// normals bent outward so the cluster shades like a soft volume instead of flat sheets.
const leafTex = (() => {
  const S = 256, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d');
  for (let i = 0; i < 150; i++) {
    const a = rnd() * 6.283, r = Math.sqrt(rnd()) * S * 0.42, x = S / 2 + Math.cos(a) * r, y = S / 2 + Math.sin(a) * r;
    const L = rr(18, 32), W = L * rr(0.42, 0.6), rot = rnd() * 6.283, k = rr(0.78, 1);
    const grd = g.createLinearGradient(x - L, y, x + L, y); const v = (k * 255) | 0, v2 = (k * 205) | 0;
    grd.addColorStop(0, `rgb(${v2},${v2},${v2})`); grd.addColorStop(1, `rgb(${v},${v},${v})`);
    g.save(); g.translate(x, y); g.rotate(rot); g.fillStyle = grd; g.beginPath(); g.ellipse(0, 0, L / 2, W / 2, 0, 0, 6.283); g.fill();
    g.strokeStyle = 'rgba(0,0,0,0.18)'; g.lineWidth = 1; g.beginPath(); g.moveTo(-L / 2.2, 0); g.lineTo(L / 2.2, 0); g.stroke(); g.restore();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
})();
const leafGeo = (() => {
  const pos = [], nor = [], uv = [], R = 1.35;
  const quad = [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]];
  const axes = [new THREE.Euler(0, 0, 0), new THREE.Euler(0, Math.PI / 2, 0), new THREE.Euler(Math.PI / 2, 0, 0)];
  const v = new THREE.Vector3(), n = new THREE.Vector3();
  for (const e of axes) for (const [a, b] of quad) {
    v.set(a * R, b * R, 0).applyEuler(e); n.set(0, 0, 1).applyEuler(e);
    const bent = v.clone().normalize().multiplyScalar(0.85).addScaledVector(n, 0.15).add(new THREE.Vector3(0, 0.35, 0)).normalize();
    pos.push(v.x, v.y, v.z); nor.push(bent.x, bent.y, bent.z); uv.push((a + 1) / 2, (b + 1) / 2);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return geo;
})();
leafMat.map = leafTex; leafMat.alphaTest = 0.35; leafMat.side = THREE.DoubleSide; leafMat.needsUpdate = true;
const MAXLEAF = 160000; const leafIM = new THREE.InstancedMesh(leafGeo, leafMat, MAXLEAF);
leafIM.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: leafTex, alphaTest: 0.35, side: THREE.DoubleSide });
leafIM.castShadow = true; leafIM.receiveShadow = true; leafIM.count = 0; scene.add(leafIM);
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _c = new THREE.Color(), _v = new THREE.Vector3(), _s = new THREE.Vector3();
// sakura blossom: clusters of small five-petal flowers, white-to-pink, no veins; a touch of emissive so the pink survives warm dusk light
const blossomTex = (() => {
  const S = 256, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d');
  for (let i = 0; i < 46; i++) {
    const a = rnd() * 6.283, r = Math.sqrt(rnd()) * S * 0.4, x = S / 2 + Math.cos(a) * r, y = S / 2 + Math.sin(a) * r, fr = rr(9, 15), rot = rnd() * 6.283, k = rr(0.9, 1);
    for (let p = 0; p < 5; p++) { const pa = rot + p * 1.2566, px = x + Math.cos(pa) * fr * 0.55, py = y + Math.sin(pa) * fr * 0.55;
      const gr = g.createRadialGradient(x, y, 0, px, py, fr * 0.6); gr.addColorStop(0, `rgb(${235 * k | 0},${200 * k | 0},${212 * k | 0})`); gr.addColorStop(1, `rgb(${255 * k | 0},${246 * k | 0},${248 * k | 0})`);
      g.fillStyle = gr; g.beginPath(); g.ellipse(px, py, fr * 0.5, fr * 0.36, pa, 0, 6.283); g.fill(); }
    g.fillStyle = 'rgb(230,170,120)'; g.beginPath(); g.arc(x, y, 1.6, 0, 6.283); g.fill();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
})();
const blossomMat = new THREE.MeshStandardMaterial({ map: blossomTex, alphaTest: 0.35, side: THREE.DoubleSide, roughness: 0.9, emissive: 0xff9fbf, emissiveIntensity: 0.07 });
const MAXBLOSSOM = 110000, blossomIM = new THREE.InstancedMesh(leafGeo, blossomMat, MAXBLOSSOM);
blossomIM.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: blossomTex, alphaTest: 0.35, side: THREE.DoubleSide });
blossomIM.castShadow = true; blossomIM.receiveShadow = true; blossomIM.count = 0; scene.add(blossomIM);
function blossomC(x, y, z, sx, sy, h, sat, lig) { if (blossomIM.count >= MAXBLOSSOM) return; _e.set(rnd() * 3, rnd() * 3, rnd() * 3); _q.setFromEuler(_e); _m.compose(_v.set(x, y, z), _q, _s.set(sx, sy, sx * rr(0.8, 1.1))); blossomIM.setMatrixAt(blossomIM.count, _m); _c.setHSL(h, sat, lig); blossomIM.setColorAt(blossomIM.count, _c); blossomIM.count++; }
function leafC(x, y, z, sx, sy, h, sat, lig) { if (leafIM.count >= MAXLEAF) return; _e.set(rnd() * 3, rnd() * 3, rnd() * 3); _q.setFromEuler(_e); _m.compose(_v.set(x, y, z), _q, _s.set(sx, sy, sx * rr(0.8, 1.1))); leafIM.setMatrixAt(leafIM.count, _m); _c.setHSL(h, sat, lig); leafIM.setColorAt(leafIM.count, _c); leafIM.count++; }
// ---------- groups & helpers ----------
const ROT = G('YY_NOROT') ? 0 : 74 * D2R;                  // pavilion turned so the grand stair lands facing the courtyard + gallery entrance
const pav = new THREE.Group(); pav.rotation.y = ROT; scene.add(pav);
const rotP = (x, z) => [x * Math.cos(ROT) + z * Math.sin(ROT), -x * Math.sin(ROT) + z * Math.cos(ROT)];
const shell = new THREE.Group(); pav.add(shell);       // modelled in original plan units, scaled up below
const roofGroup = new THREE.Group(); shell.add(roofGroup);
const furnish = new THREE.Group(); scene.add(furnish);   // world metres (podium, landscape)
const pf = new THREE.Group(); pav.add(pf);               // pavilion furnishing (metres, rotates with the pavilion)
let CUR = furnish;
const land = new THREE.Group(); scene.add(land);
const S = 1.6, V = 6.3 / 5.3, Y0 = 5.0 - 0.3 * V;       // 1.6x footprint, 6.3 m storeys, sits on 5 m podium
shell.scale.set(S, V, S); shell.position.y = Y0;
const LV = { L0: 0.3, DECK: 5.0, L1: 5.0, C1: 5.3 * V + Y0, L2: 5.6 * V + Y0, C2: 10.6 * V + Y0 };
const Wx = (xo, zo) => [xo * S, zo * S];
function add(mesh, parent = shell, cast = true, recv = true) { mesh.castShadow = cast; mesh.receiveShadow = recv; parent.add(mesh); return mesh; }
const C = v => () => v;
const polar = (cx, cz, r, ad) => [cx + r * Math.cos(ad * D2R), cz + r * Math.sin(ad * D2R)];

// thick curved band around (cx,cz). bot/top(angleDeg). mats [outer, inner, caps]
function sweep(cx, cz, rIn, rOut, a0, a1, bot, top, mats, seg) {
  seg = seg || Math.max(8, Math.ceil(Math.abs(a1 - a0) / 1.5));
  const fI = typeof rIn === 'function' ? rIn : () => rIn, fO = typeof rOut === 'function' ? rOut : () => rOut, rI0 = fI(a0), rO0 = fO(a0);   // radii may vary with angle
  const pos = [], uv = [], idx = [], g = new THREE.BufferGeometry();
  const Pt = (r, a, y) => [cx + r * Math.cos(a), y, cz + r * Math.sin(a)];
  function strip(fa, fb, rU, mi) {
    const base = pos.length / 3, i0 = idx.length;
    for (let i = 0; i <= seg; i++) { const tt = i / seg, ad = a0 + (a1 - a0) * tt, a = ad * D2R; const A = fa(a, ad), B = fb(a, ad); pos.push(...A[0], ...B[0]); const u = tt * Math.abs(a1 - a0) * D2R * rU / 2.5; uv.push(u, A[1], u, B[1]); }
    for (let i = 0; i < seg; i++) { const a = base + 2 * i; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    g.addGroup(i0, idx.length - i0, mi);
  }
  strip((a, d) => [Pt(fO(d), a, bot(d)), bot(d) / 2.5], (a, d) => [Pt(fO(d), a, top(d)), top(d) / 2.5], rO0, 0);
  strip((a, d) => [Pt(fI(d), a, bot(d)), bot(d) / 2.5], (a, d) => [Pt(fI(d), a, top(d)), top(d) / 2.5], rI0, 1);
  strip((a, d) => [Pt(fI(d), a, top(d)), 0], (a, d) => [Pt(fO(d), a, top(d)), (fO(d) - fI(d)) / 2.5], rI0, 2);
  strip((a, d) => [Pt(fI(d), a, bot(d)), 0], (a, d) => [Pt(fO(d), a, bot(d)), (fO(d) - fI(d)) / 2.5], rI0, 2);
  for (const ad of [a0, a1]) { const a = ad * D2R, b = pos.length / 3, i0 = idx.length; pos.push(...Pt(fI(ad), a, bot(ad)), ...Pt(fO(ad), a, bot(ad)), ...Pt(fI(ad), a, top(ad)), ...Pt(fO(ad), a, top(ad))); uv.push(0, 0, 1, 0, 0, 1, 1, 1); idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); g.addGroup(i0, 6, 2); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  return new THREE.Mesh(g, Array.isArray(mats) ? mats : [mats, mats, mats]);
}
function arc(cx, cz, r, a0, a1, n) { n = n || Math.max(8, Math.ceil(Math.abs(a1 - a0) / 2.5)); const p = []; for (let i = 0; i <= n; i++) { const a = (a0 + (a1 - a0) * i / n) * D2R; p.push(new THREE.Vector2(cx + r * Math.cos(a), -(cz + r * Math.sin(a)))); } return p; }
const shapeOf = (pts) => new THREE.Shape(pts);
function rampUV(g, y0) { const pos = g.attributes.position, nor = g.attributes.normal, uv = g.attributes.uv;
  for (let i = 0; i < pos.count; i++) { const x = pos.getX(i), y = pos.getY(i) + y0, z = pos.getZ(i); const r = Math.hypot(x - 5, z), ad = Math.atan2(z, x - 5) / D2R;
    const along = (100 - ad) * D2R; if (Math.abs(nor.getY(i)) > 0.5) uv.setXY(i, along * 6.615 / 2.5, (r - 6.615) / 2.5); else uv.setXY(i, along * r / 2.5, y / 2.5); }
  uv.needsUpdate = true; }
function flat(shape, y, mat, parent = shell) { const g = new THREE.ShapeGeometry(shape, 64); g.rotateX(-Math.PI / 2); const m = new THREE.Mesh(g, mat); m.position.y = y; return add(m, parent, false, true); }
function slab(shape, y, depth, mats, parent = shell) { const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 64 }); g.rotateX(-Math.PI / 2); const m = new THREE.Mesh(g, mats); m.position.y = y; return add(m, parent); }
function box(w, h, d, mat, x, y, z, parent = CUR, cast = true) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); return add(m, parent, cast); }
const circ = (cx, cz, r) => new THREE.Path(arc(cx, cz, r, 0, 360, 72));

// yin-yang halves of the upper disc (orig units: centre -5,0, r 8)
const sCurve = () => [...arc(-5, -4, 4, 270, 90).slice(1), ...arc(-5, 4, 4, -90, 90).slice(1)];
const yangShape = () => shapeOf([...arc(-5, 0, 8, 90, 270, 90), ...sCurve()]);
const yinShape = () => shapeOf([...arc(-5, 0, 8, 90, -90, 90), ...sCurve()]);
// ramp inner edge (circle r 6.62 about 5,0) and terrace edge (circle r 3.1 about 5,-4) are joined by a 0.6 fillet: tangent at RI and BI
const RI = -70.475, BI = -49.293, FIL = { cx: 7.4131, cz: -6.8048, r: 0.6, a0: 109.525, a1: 130.707 };
const STAIR = { xo: -10.4, zo: -0.6, ro: 1.65 };       // spiral stair void (orig units)

// =============== PODIUM: immersive digital gallery (level 0) ===============
const PR = 24;  // podium radius (m)
{ // deck slab + granite top
  const deck = new THREE.Mesh(new THREE.CylinderGeometry(PR, PR, 0.45, 160), [M.blackMetal, M.granite, M.ceil]); deck.position.y = LV.DECK - 0.225; add(deck, furnish);
  // floor of the immersive level
  const fl = new THREE.Mesh(new THREE.CylinderGeometry(PR - 0.2, PR - 0.2, 0.3, 160), [M.podium, M.resin, M.podium]); fl.position.y = 0.15; add(fl, furnish, false);
  // base plinth band
  add(sweep(0, 0, PR - 0.3, PR + 0.15, 0, 360, C(0), C(0.35), M.podium, 240), furnish);
  // fascia band under deck
  add(sweep(0, 0, PR - 0.5, PR + 0.12, 0, 360, C(LV.DECK - 0.9), C(LV.DECK - 0.45), M.podium, 240), furnish);
  add(sweep(0, 0, PR + 0.12, PR + 0.16, 0, 360, C(LV.DECK - 0.5), C(LV.DECK - 0.44), M.led, 240), furnish, false);
  // glass ribbon + dark stone piers
  { const gw = 6.4, dA = 22.5; [[dA + gw / 2, 360 + dA - gw / 2]].forEach(([a0, a1]) => add(sweep(0, 0, PR - 0.22, PR - 0.2, a0, a1, C(0.35), C(LV.DECK - 0.9), M.glass, 200), furnish, false, false));
    [dA].forEach(a => { add(sweep(0, 0, PR - 0.22, PR - 0.2, a - gw / 2, a + gw / 2, C(0.35 + 3.17), C(LV.DECK - 0.9), M.glass, 8), furnish, false, false); door(0, 0, PR - 0.21, a, 0.35, furnish, 1); }); }
  for (let a = 0; a < 360; a += 15) { if (Math.abs(((a + 180) % 360) - 180) < 14) continue; if (a === 15 || a === 345) { } const [x, z] = polar(0, 0, PR - 0.02, a); const p = box(1.3, LV.DECK - 1.25, 0.3, M.podium, x, (LV.DECK - 0.9 + 0.35) / 2, z); p.rotation.y = -a * D2R + Math.PI / 2; }
  // ceiling track lights
  for (let r of [11, 16]) add(sweep(0, 0, r, r + 0.08, 0, 360, C(LV.DECK - 0.47), C(LV.DECK - 0.45), M.led, 200), furnish, false);
}
// grand stair from the avenue up onto the deck (east) — one continuous white stone: treads, risers, landing and both side walls
// honed pale limestone for the grand stair: warm base, soft veining, fine pores, slab joints (1 texture = 2 m via woodUV)
T.stairStone = pixTex(512, (u, v) => { const n = fbm(u * P, v * P, 6), w = fbm(u * 4 + 9, v * 4, 5);
  const vein = Math.pow(1 - Math.abs(Math.sin((u * 2.2 + v * 0.8 + w * 1.6) * 6.283)), 18) * 34;
  const pore = nz(u * 64, v * 64) > 0.9 ? -14 * (nz(u * 64, v * 64) - 0.9) / 0.1 : 0;
  const joint = (Math.abs(((u * 2) % 1)) < 0.004 || Math.abs(((v * 2 + Math.floor(u * 2) * 0.5) % 1)) < 0.004) ? -38 : 0;
  const c = 226 + n * 20 - vein + pore + joint; return [c + 4, c, c - 9]; });
M.stairWood = std({ map: rep(T.stairStone, 1, 1), color: 0xffffff, roughness: 0.55 });
M.nosing = std({ map: rep(T.granite, 6, 0.2), color: 0x3a3a3c, roughness: 0.4 });
function woodUV(g) {   // world-scale planar UVs per face so planks run along the stair and keep a constant size (1 texture = 2 m)
  g.computeVertexNormals(); const pos = g.attributes.position, nor = g.attributes.normal, uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) { const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), ax = Math.abs(nor.getX(i)), ay = Math.abs(nor.getY(i)), az = Math.abs(nor.getZ(i));
    let u, v; if (ay >= ax && ay >= az) { u = z; v = x; } else if (ax >= az) { u = z; v = y; } else { u = x; v = y; } uv[2 * i] = u / 2; uv[2 * i + 1] = v / 2; }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return g; }
function woodBox(w, h, d, x, y, z) { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); woodUV(g); const m = new THREE.Mesh(g, M.stairWood); return add(m, furnish); }
{ const N = 28, rise = LV.DECK / N, tread = 0.42, W = 14, x0 = PR - 0.2;   // top tread overhangs the deck edge and its trim band
  // top step becomes a landing that runs back over the deck's curved edge and sits 1 cm proud of it (no flicker, no dark sliver)
  { const back = 2.4, top = LV.DECK + 0.012, w = tread + 0.02 + back; woodBox(w, top, W, x0 + tread / 2 + 0.01 - back / 2, top / 2, 0); }
  for (let i = 0; i < N; i++) { const top = (N - i) * rise; const x = x0 + i * tread; if (i > 0) woodBox(tread + 0.02, top, W, x + tread / 2, top / 2, 0); box(0.05, 0.012, W - 0.1, M.nosing, x + tread - 0.02, top + 0.006, 0, furnish, false); if (i % 1 === 0) box(0.02, 0.02, W, M.rampLed, x + tread + 0.005, top - 0.03, 0, furnish, false); }
  const run = N * tread; const cheek = (z) => { const sh = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(run + 0.6, 0), new THREE.Vector2(0.6, LV.DECK + 1.1), new THREE.Vector2(-1.2, LV.DECK + 1.1), new THREE.Vector2(-1.2, 0)]); const g = new THREE.ExtrudeGeometry(sh, { depth: 0.5, bevelEnabled: false }); g.translate(x0, 0, z - 0.25); woodUV(g); const m = new THREE.Mesh(g, M.stairWood); add(m, furnish); };
  cheek(-W / 2 - 0.25); cheek(W / 2 + 0.25);
  woodBox(3, LV.DECK - 0.03, W, PR - 1.8, (LV.DECK - 0.03) / 2, 0); }

// =============== SHELL (yin-yang pavilion on the deck) ===============
// L1 curved feature wall (travertine outside, plaster inside)
add(sweep(5, 0, 7.75, 8.0, 151, 231.3, C(0.3), C(5.3), [M.oakRamp, M.plaster, M.oakRamp]));   // same oak as the ramp band, wrapping the whole curved wall
add(sweep(5, 0, 7.75, 8.0, 231.3, 284, C(0.3), C(5.26), [M.oakRamp, M.plaster, M.oakRamp]));   // same section, radius and oak as the ramp's support wall it continues
// upper slab with stair void; oak finish on top, plaster soffit
{ const sh = shapeOf(arc(-5, 0, 8, 0, 360, 160));
  slab(sh, 5.3, 0.29, [M.plaster, M.trav]);
  const top = yangShape(); flat(top, 5.607, M.oak);
  flat(yinShape(), 5.607, M.graniteT);
  add(sweep(-5, 0, 8.0, 8.03, 0, 360, C(5.31), C(5.36), M.led, 220), shell, false); }
// terrace bridge between ramp top and upper floor
// walkway band: the ramp's width (r 6.615-8.0) until FL0, then the inner edge eases smoothly inward so the top opens ~1 m (plan units) wider onto the upper floor
const FL0 = -80, FL1 = -131, FLW = 1.7;   // widening begins right after the ramp's top and opens ~2.7 m wider onto the upper floor
const rInB = (d) => { const t = Math.min(1, Math.max(0, (FL0 - d) / (FL0 - FL1))); return 6.615 - FLW * t * t * (3 - 2 * t); };
function meetUpper(rf, R) { let lo = -100, hi = -160; for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; const [x, z] = polar(5, 0, rf(m), m); if (Math.hypot(x + 5, z) > R) lo = m; else hi = m; } return (lo + hi) / 2; }
const angU = (rf, d) => { const [x, z] = polar(5, 0, rf(d), d); return Math.atan2(z, x + 5) / D2R; };
const E_SLAB = meetUpper(rInB, 8), E_RAIL = meetUpper(d => rInB(d) + 0.005, 7.92), U_RAIL = angU(d => rInB(d) + 0.005, E_RAIL);
{ const inner = []; for (let i = 0; i <= 50; i++) { const d = E_SLAB + (-76 - E_SLAB) * i / 50; const [x, z] = polar(5, 0, rInB(d), d); inner.push(new THREE.Vector2(x, -z)); }
  const pts = [...arc(5, 0, 8, -76, -128.682, 30), ...arc(-5, 0, 8, -51.318, angU(rInB, E_SLAB), 8).slice(1), ...inner.slice(1)];
  const m = slab(shapeOf(pts), 5.26, 0.34, [M.oakRamp, M.oakRamp]); rampUV(m.geometry, m.position.y); }
// upper gallery wall (west half)
add(sweep(-5, 0, 7.75, 8.0, 90, 270, C(5.6), C(10.6), [M.trav, M.plaster, M.trav]));
// roof — yin-yang teardrop with oculus
{ const sh = yangShape(); sh.holes.push(circ(-5, 4, 1.25));
  const g = new THREE.ExtrudeGeometry(sh, { depth: 0.5, bevelEnabled: false, curveSegments: 72 }); g.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(g, [M.roof, M.roof]); m.position.y = 10.6; add(m, roofGroup);
  const smoke = new THREE.MeshPhysicalMaterial({ color: 0x0b1115, metalness: 0.3, roughness: 0.06, transparent: true, opacity: 0.92, envMapIntensity: 1.3, side: THREE.DoubleSide });
  const oc = new THREE.Mesh(new THREE.CircleGeometry(1.25, 64), smoke); oc.rotation.x = -Math.PI / 2; oc.position.set(-5, 11.08, 4); roofGroup.add(oc);
  for (const a of [0, 60, 120]) { const mb = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.05, 0.035), M.blackMetal); mb.position.set(-5, 11.1, 4); mb.rotation.y = a * D2R; roofGroup.add(mb); }
  add(sweep(-5, 4, 0.3, 0.34, 0, 360, C(11.09), C(11.12), M.blackMetal, 36), roofGroup, false);
  add(sweep(-5, 4, 1.25, 1.35, 0, 360, C(10.6), C(11.25), M.roof, 72), roofGroup);
  add(sweep(-5, 4, 1.23, 1.25, 0, 360, C(10.55), C(10.6), M.led, 72), roofGroup, false);
  add(sweep(-5, 0, 7.98, 8.02, 90, 270, C(11.08), C(11.12), M.led, 120), roofGroup, false); }


// ---- ramp: floating spiral promenade with glass balustrades + LED ----
const RA0 = 100, RA1 = -76;
const rampH = (ad) => { const t = (RA0 - ad) / (RA0 - RA1); return 0.312 + 5.288 * Math.min(1, Math.max(0, (t - 0.03) / 0.93)); };   // level landing at the top before the terrace
add(sweep(5, 0, d => rInB(d), 8.0, RA0, RA1, d => rampH(d) - 0.34, d => rampH(d), [M.oakRamp, M.oakRamp, M.oakRamp], 180));
   // walking surface + both deck edges in oak
add(sweep(5, 0, 7.75, 8.0, RA0 - 1, RA1, C(0.3), d => rampH(d) - 0.34, [M.oakRamp, M.oakRamp, M.oakRamp], 180));   // support wall: oak on both faces     // sweeping support wall
// rails: inner rail runs to the exact intersection with the terrace edge; outer rail continues unbroken along the terrace to the upper floor
for (const [r, aEnd] of [[d => rInB(d) + 0.005, E_RAIL], [7.8, -128.971]]) { const yb = d => rampH(Math.max(d, RA1)); const rr2 = typeof r === 'function' ? r : () => r;
  add(sweep(5, 0, d => rr2(d) - 0.006, d => rr2(d) + 0.006, RA0, aEnd, d => yb(d) + 0.05, d => yb(d) + 1.05, M.glassRail, 160), shell, false, false);
  add(sweep(5, 0, d => rr2(d) - 0.03, d => rr2(d) + 0.03, RA0, aEnd, d => yb(d) + 1.03, d => yb(d) + 1.07, M.steel, 160), shell, false);
  add(sweep(5, 0, d => rr2(d) - 0.015, d => rr2(d) + 0.015, RA0, aEnd, d => yb(d), d => yb(d) + 0.02, M.rampLed, 160), shell, false); }

add(sweep(5, 0, d => rInB(d) - 0.05, rInB, RA0, E_SLAB, d => rampH(Math.max(d, RA1)) - 0.36, d => rampH(Math.max(d, RA1)) - 0.3, M.rampLed, 200), shell, false);

// ---- glazing ----
// gaps: [[centreDeg, widthDeg, doorHeightWorld]] — leaves a door opening with a glazed transom above
function glassArc(cx, cz, r, a0, a1, y0, y1, step = 1.6, mull = true, parent = shell, gaps = []) {
  const dir = Math.sign(a1 - a0); let segs = [[a0, a1]];
  for (const [gc, gw, gh] of gaps) { const g0 = gc - dir * gw / 2, g1 = gc + dir * gw / 2; segs = segs.flatMap(([s0, s1]) => ((gc - s0) * (s1 - gc) > 0 ? [[s0, g0], [g1, s1]] : [[s0, s1]]));
    const ty = y0 + (gh + 0.17) / V; add(sweep(cx, cz, r - 0.012, r + 0.012, g0, g1, C(ty), C(y1), M.glass), parent, false, false); add(sweep(cx, cz, r - 0.04, r + 0.04, g0, g1, C(ty - 0.05), C(ty), M.blackMetal), parent, false); }
  for (const [s0, s1] of segs) {
    add(sweep(cx, cz, r - 0.012, r + 0.012, s0, s1, C(y0), C(y1), M.glass), parent, false, false);
    if (!mull) continue; const L = Math.abs(s1 - s0) * D2R * r, n = Math.max(1, Math.round(L / step));
    for (let i = 0; i <= n; i++) { const ad = s0 + (s1 - s0) * i / n; const [x, z] = polar(cx, cz, r, ad); const b = box(0.05, y1 - y0, 0.05, M.blackMetal, x, (y0 + y1) / 2, z, parent, false); b.rotation.y = -ad * D2R; }
    add(sweep(cx, cz, r - 0.04, r + 0.04, s0, s1, C(y1 - 0.06), C(y1), M.blackMetal), parent, false);
    add(sweep(cx, cz, r - 0.04, r + 0.04, s0, s1, C(y0), C(y0 + 0.06), M.blackMetal), parent, false);
  }
}
// glass double door, tangent to a circle (world metres). outSign: +1 when outside is away from the circle centre
function door(cx, cz, r, ad, y, parent, outSign = 1, H = 3.0, Wd = 2.4, open = 78) {
  const g = new THREE.Group(); const [x, z] = polar(cx, cz, r, ad); g.position.set(x, y, z); g.rotation.y = -(ad + 90) * D2R; g.userData.door = true; parent.add(g);
  const bx = (w, h, d, m, px, py, pz, par = g, cast = true) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(px, py, pz); return add(b, par, cast); };
  [-1, 1].forEach(sd => { bx(0.12, H + 0.16, 0.2, M.blackMetal, sd * (Wd / 2 + 0.06), (H + 0.16) / 2, 0); });
  bx(Wd + 0.24, 0.16, 0.2, M.blackMetal, 0, H + 0.08, 0);
  [-1, 1].forEach(sd => {   // each leaf pivots on its jamb and swings outward
    const hinge = new THREE.Group(); hinge.position.set(sd * (Wd / 2 - 0.01), 0, 0); hinge.rotation.y = -sd * outSign * open * D2R; g.add(hinge);
    const lw = Wd / 2 - 0.04, cxl = -sd * (lw / 2 + 0.02);
    bx(lw, H - 0.04, 0.025, M.glassDoor, cxl, H / 2, 0, hinge, false);
    bx(0.05, H, 0.05, M.blackMetal, cxl + lw / 2 - 0.025, H / 2, 0, hinge); bx(0.05, H, 0.05, M.blackMetal, cxl - lw / 2 + 0.025, H / 2, 0, hinge);
    bx(lw, 0.12, 0.05, M.blackMetal, cxl, 0.06, 0, hinge); bx(lw, 0.05, 0.05, M.blackMetal, cxl, H - 0.025, 0, hinge);
    const hx = cxl - sd * (lw / 2 - 0.16);
    [-1, 1].forEach(f => { const hd = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1.2, 12), M.steel); hd.position.set(hx, 1.05, f * 0.075); add(hd, hinge, false); bx(0.02, 0.02, 0.06, M.steel, hx, 0.5, f * 0.045, hinge, false); bx(0.02, 0.02, 0.06, M.steel, hx, 1.6, f * 0.045, hinge, false); }); });
  bx(Wd + 0.3, 0.015, 0.36, M.steel, 0, 0.008, 0, g, false);
  bx(Wd + 0.6, 0.012, 1.4, M.mat, 0, 0.006, -outSign * 0.9, g, false);
  return g;
}
const DOOR_L1 = 12, DOOR_L2 = 23.6;
glassArc(-5, -4, 4, 270, 90, 5.6, 10.6, 1.3); glassArc(-5, 4, 4, -90, 90, 5.6, 10.6, 1.3, true, shell, [[-20, DOOR_L2, 3.0]]);
door(-5 * S, 4 * S, 4 * S, -20, LV.L2, pf, 1);          // the one upper-gallery door, onto the sculpture terrace
// main floor (L1) is left fully open: no glazing, a covered open-air cafe + performance lounge
function balustrade(cx, cz, r, a0, a1, y) { add(sweep(cx, cz, r - 0.006, r + 0.006, a0, a1, C(y + 0.05), C(y + 1.05), M.glassRail), shell, false, false); add(sweep(cx, cz, r - 0.03, r + 0.03, a0, a1, C(y + 1.03), C(y + 1.07), M.steel), shell, false); add(sweep(cx, cz, r - 0.015, r + 0.015, a0, a1, C(y), C(y + 0.02), M.led), shell, false); }
balustrade(-5, 0, 7.92, -90, -49.967, 5.6); balustrade(-5, 0, 7.92, U_RAIL, 90, 5.6);
// deck rim balustrade with LED, open to the grand stair
{ const gap = 17; add(sweep(0, 0, PR - 0.32, PR - 0.3, gap, 360 - gap, C(LV.DECK + 0.05), C(LV.DECK + 1.1), M.glassRail, 200), furnish, false, false);
  add(sweep(0, 0, PR - 0.34, PR - 0.28, gap, 360 - gap, C(LV.DECK + 1.08), C(LV.DECK + 1.12), M.steel, 200), furnish, false);
  add(sweep(0, 0, PR - 0.36, PR - 0.26, gap, 360 - gap, C(LV.DECK), C(LV.DECK + 0.035), M.led, 200), furnish, false); }

// ---- downlights ----
function downlights(pred, y, step = 1.5) { for (let x = -13; x <= 13; x += step) for (let z = -8; z <= 8; z += step) if (pred(x, z)) { const d = new THREE.Mesh(new THREE.CircleGeometry(0.06, 16), M.downlight); d.rotation.x = Math.PI / 2; d.position.set(x, y - 0.004, z); shell.add(d); } }
const inYang = (x, z) => (x < -5 && Math.hypot(x + 5, z) < 7.5 && Math.hypot(x + 5, z + 4) > 4.25) || Math.hypot(x + 5, z - 4) < 3.75;
downlights((x, z) => Math.hypot(x + 5, z) < 7.6, 5.3);
downlights((x, z) => inYang(x, z) && Math.hypot(x + 5, z - 4) > 1.5, 10.6);

// =============== FURNISHING (world metres) ===============
const interiorLights = [];
CUR = pf;
function plight(x, y, z, I, col = 0xffd9ad, dist = 28) { const l = new THREE.PointLight(col, I, dist, 2); l.position.set(x, y, z); l.userData.base = I; pav.add(l); interiorLights.push(l); }
plight(...[0, 0].map((_, i) => Wx(-0.5, 2.5)[i]).flatMap((v, i) => i === 0 ? [v, LV.C1 - 0.7] : [v]), 16);
plight(Wx(-0.5, -3)[0], LV.C1 - 0.7, Wx(-0.5, -3)[1], 16); plight(Wx(2.5, -6.2)[0], LV.C1 - 0.7, Wx(2.5, -6.2)[1], 12);
plight(Wx(-9.5, 2.5)[0], LV.C2 - 0.7, Wx(-9.5, 2.5)[1], 18); plight(Wx(-9.5, -3)[0], LV.C2 - 0.7, Wx(-9.5, -3)[1], 16); plight(Wx(-5, 4.5)[0], LV.C2 - 0.7, Wx(-5, 4.5)[1], 12);
plight(-10, 2.4, 8, 40, 0x6f8dff, 22); plight(10, 2.4, -8, 40, 0x6f8dff, 22); plight(0, 2.4, -14, 25, 0xffc27a, 20);
interiorLights.slice(-3).forEach(l => l.userData.keep = true);   // immersive-room projection glow keeps its own colour


// ---- statues: scans of real sculptures (Three D Scans project, free of copyright; decimated by keijiro/ThreeDScans) ----
const _statueGeo = {}, _statueTex = {}, _gltf = G('GLTFLoader') ? new GLTFLoader() : null;
if (_gltf && G('MeshoptDecoder')) _gltf.setMeshoptDecoder(MeshoptDecoder);
function statueGeo(name) {
  if (!_statueGeo[name]) _statueGeo[name] = new Promise((res, rej) => { const base = G('YY_ASSETS'); if (!_gltf || !base) return rej('no loader');
    _gltf.load(base + 'statues/' + name + '.glb', (g) => { let geo = null; g.scene.traverse(o => { if (o.isMesh && !geo) geo = o.geometry; }); geo.computeBoundingBox(); res(geo); }, undefined, rej); });
  return _statueGeo[name];
}
function statueTex(name) {
  if (!_statueTex[name]) { const base = G('YY_ASSETS'), tl = new THREE.TextureLoader(); const ld = (k) => { const t = tl.load(base + 'statues/' + name + '_' + k + '.webp'); t.flipY = true; t.anisotropy = 4; return t; }; _statueTex[name] = { n: ld('normals'), ao: ld('occlusion') }; }
  return _statueTex[name];
}
function statueMat(name, finish) {
  const tx = statueTex(name);
  if (finish === 'bronze') return new THREE.MeshPhysicalMaterial({ color: 0x5b4632, metalness: 0.85, roughness: 0.42, normalMap: tx.n, aoMap: tx.ao, aoMapIntensity: 1.0, clearcoat: 0.2 });
  return new THREE.MeshPhysicalMaterial({ color: 0xece8df, roughness: 0.55, normalMap: tx.n, aoMap: tx.ao, aoMapIntensity: 1.0, clearcoat: 0.04, clearcoatRoughness: 0.4, sheen: 0.3, sheenRoughness: 0.6, sheenColor: new THREE.Color(0xfff6ea) });
}
// a statue standing on its plinth; h = statue height (m), ph = plinth height, faces the point (fx, fz)
function statue(x, y, z, name, h, ph, finish, fx, fz, parent = CUR, stone = M.corian) {
  const pw = Math.max(0.55, h * 0.42);
  put(rbox(pw, ph - 0.04, pw, 0.012, stone), parent, x, y + 0.04 + (ph - 0.04) / 2, z); put(rbox(pw - 0.06, 0.04, pw - 0.06, 0.004, M.blackMetal), parent, x, y + 0.02, z);
  statueGeo(name).then((geo) => { const bb = geo.boundingBox, k = h / (bb.max.y - bb.min.y); const m = new THREE.Mesh(geo, statueMat(name, finish));
    m.scale.setScalar(k); m.position.set(x, y + ph - bb.min.y * k, z); m.rotation.y = Math.atan2(fx - x, fz - z); m.castShadow = m.receiveShadow = true; parent.add(m); }).catch(e => console.warn('statue', name, e));
}
const statueO = (xo, y, zo, name, h, ph, finish, fxo, fzo) => { const [x, z] = Wx(xo, zo), [fx, fz] = Wx(fxo, fzo); statue(x, y, z, name, h, ph, finish, fx, fz); };
M.slat = std({ map: rep(T.oak, 0.6), color: 0xa27a58, roughness: 0.6 });
function bench(x, y, z, rot, L = 2.4) { const g = new THREE.Group();   // park bench: two carved stone plinths carrying a top of spaced timber slats
  for (const sx of [-1, 1]) { const p0 = rbox(0.42, 0.4, 0.5, 0.03, M.trav); p0.position.set(sx * (L / 2 - 0.35), 0.2, 0); add(p0, g); }
  for (let k = 0; k < 5; k++) { const sl = rbox(L, 0.05, 0.085, 0.012, M.slat); sl.position.set(0, 0.425, -0.2 + k * 0.1); add(sl, g); }
  g.position.set(x, y, z); g.rotation.y = rot; CUR.add(g); }
const benchO = (xo, y, zo, rot, L) => { const [x, z] = Wx(xo, zo); bench(x, y, z, rot, L); };
// ---------- furniture kit: soft rounded upholstery, timber and stone (local units: metres, y = floor) ----------
T.boucle = pixTex(256, (u, v) => { const m = nz(u * 64, v * 64), n = fbm(u * P, v * P, 4); const loop = Math.sin(u * 64 * 6.283 * 2) * Math.sin(v * 64 * 6.283 * 2) * 10; const c = 214 + (m - 0.5) * 46 + n * 14 + loop; return [c, c, c]; });
T.weave = pixTex(256, (u, v) => { const w = (Math.sin(u * 128 * 6.283) * 0.5 + 0.5) * (Math.sin(v * 128 * 6.283) * 0.5 + 0.5); const n = fbm(u * P, v * P, 3); const c = 200 + w * 40 + n * 15; return [c, c, c]; });
M.boucle = std({ map: rep(T.boucle, 3), color: 0xf1ebe0, roughness: 1 });
M.leather = std({ map: rep(T.plaster, 2), color: 0x8a5130, roughness: 0.42 });
M.velvet = new THREE.MeshPhysicalMaterial({ map: rep(T.weave, 4), color: 0x56664f, roughness: 0.85, sheen: 1, sheenRoughness: 0.45, sheenColor: new THREE.Color(0xb9cdb0) });
M.velvetRust = new THREE.MeshPhysicalMaterial({ map: rep(T.weave, 4), color: 0x9a4f32, roughness: 0.85, sheen: 1, sheenRoughness: 0.45, sheenColor: new THREE.Color(0xf0b392) });
M.walnut = std({ map: rep(T.oak, 0.5), color: 0x7d5c45, roughness: 0.45 });
M.walnutDark = std({ color: 0x3b2a1f, roughness: 0.4 });
M.rug = std({ map: rep(T.boucle, 10), color: 0xcbc1b0, roughness: 1 });
M.brass = std({ color: 0xc9a46a, metalness: 1, roughness: 0.28 });
const _rrect = (w, d, c) => { const s = new THREE.Shape(), x = -w / 2, y = -d / 2; s.moveTo(x + c, y); s.lineTo(x + w - c, y); s.quadraticCurveTo(x + w, y, x + w, y + c); s.lineTo(x + w, y + d - c); s.quadraticCurveTo(x + w, y + d, x + w - c, y + d); s.lineTo(x + c, y + d); s.quadraticCurveTo(x, y + d, x, y + d - c); s.lineTo(x, y + c); s.quadraticCurveTo(x, y, x + c, y); return s; };
// rounded box (soft cushion): w along x, h up, d along z
function rbox(w, h, d, r, mat) {
  r = Math.max(0.004, Math.min(r, w / 2 - 0.006, d / 2 - 0.006, h / 2 - 0.004));
  const iw = w - 2 * r, id = d - 2 * r, g = new THREE.ExtrudeGeometry(_rrect(iw, id, Math.min(iw, id) * 0.12), { depth: Math.max(0.001, h - 2 * r), bevelEnabled: true, bevelThickness: r, bevelSize: r, bevelSegments: 4, curveSegments: 4 });
  g.rotateX(-Math.PI / 2); g.center(); const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; return m;
}
// annular sector (curved back / shell), centred on origin, wrapping the back (+z) and opening toward the front (-z)
function arcShell(rIn, rOut, deg, h, mat, bevel = 0.02) {
  const t = deg * D2R, a0 = Math.PI / 2 - t / 2, a1 = a0 + t, s = new THREE.Shape();
  s.absarc(0, 0, rOut - bevel, a0, a1, false); s.absarc(0, 0, rIn + bevel, a1, a0, true);
  const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(0.001, h - 2 * bevel), bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: 32 });
  g.rotateX(Math.PI / 2); g.translate(0, h - bevel, 0); const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; return m;
}
const put = (m, parent, x = 0, y = 0, z = 0, ry = 0) => { m.position.set(x, y, z); m.rotation.y = ry; parent.add(m); return m; };
const leg = (parent, x, z, h, r0, r1, mat, splay = 0) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, h, 10), mat); m.position.set(x, h / 2, z); m.rotation.set(-z * splay, 0, x * splay); m.castShadow = true; parent.add(m); return m; };
// facing helper: a piece at angle a on a circle, its front (-z) toward the centre
const faceIn = (a) => Math.PI / 2 - a;

// ---- luxury gallery lounge pieces ----
T.marbleV = pixTex(512, (u, v) => { const w = fbm(u * P * 0.5, v * P * 0.5, 5); const vein = Math.abs(Math.sin((u * 3 + v * 1.4 + w * 2.2) * 6.283)); const fine = Math.abs(Math.sin((u * 7 - v * 5 + w * 4) * 6.283));
  let c = 238 + w * 12 - Math.pow(1 - vein, 14) * 70 - Math.pow(1 - fine, 30) * 35; return [c, c - 1, c - 4]; });
M.marbleV = new THREE.MeshPhysicalMaterial({ map: rep(T.marbleV, 1), roughness: 0.18, clearcoat: 0.6, clearcoatRoughness: 0.15 });
M.leatherDark = new THREE.MeshPhysicalMaterial({ map: rep(T.plaster, 2), color: 0x2c1d17, roughness: 0.4, clearcoat: 0.25, clearcoatRoughness: 0.5 });
M.leatherCognac = new THREE.MeshPhysicalMaterial({ map: rep(T.plaster, 2), color: 0x8f5232, roughness: 0.38, clearcoat: 0.25, clearcoatRoughness: 0.5 });
M.rugDark = std({ map: rep(T.weave, 14), color: 0x3b3631, roughness: 1 });
M.rugBorder = std({ map: rep(T.weave, 14), color: 0x8a7a63, roughness: 1 });
M.shadeBlack = std({ color: 0x141414, roughness: 0.6, side: THREE.DoubleSide });
const brassFoot = (g, x, z, h = 0.06) => { const f = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.018, h, 12), M.brass); f.position.set(x, h / 2, z); f.castShadow = true; g.add(f); };
// continuous curved leather sofa on radius R about the parent origin, centred on angle ac (deg), spanning deg
function luxCurvedSofa(parent, R, ac, deg, mat) {
  const toAng = (m, centreDeg, y) => { m.position.y = y; m.rotation.y = (90 - centreDeg) * D2R; parent.add(m); return m; };
  toAng(arcShell(R - 0.46, R + 0.52, deg, 0.13, M.walnutDark, 0.015), ac, 0.04);                 // plinth
  toAng(arcShell(R - 0.465, R + 0.525, deg, 0.012, M.brass, 0.003), ac, 0.035);                    // brass inlay line
  const n = Math.max(3, Math.round(R * deg * D2R / 0.85)), step = deg / n;
  for (let i = 0; i < n; i++) toAng(arcShell(R - 0.42, R + 0.3, step - 0.8, 0.2, mat, 0.06), ac - deg / 2 + step * (i + 0.5), 0.17);   // seat cushions
  toAng(arcShell(R + 0.28, R + 0.5, deg, 0.56, mat, 0.06), ac, 0.17);                              // continuous back
  for (let i = 0; i < n; i++) { const a = (ac - deg / 2 + step * (i + 0.5)) * D2R; put(rbox(R * step * D2R * 0.78, 0.34, 0.14, 0.06, mat), parent, Math.cos(a) * (R + 0.2), 0.52, Math.sin(a) * (R + 0.2), faceIn(a)); }   // back pillows
  [-1, 1].forEach(sg => { const a = ac * D2R + sg * (deg / 2 * D2R + 0.1 / R); put(rbox(0.2, 0.6, 0.98, 0.06, mat), parent, Math.cos(a) * (R + 0.03), 0.34, Math.sin(a) * (R + 0.03), faceIn(a)); });   // tuxedo arms
  [-1, 1].forEach(sg => { const a = ac * D2R + sg * (deg / 2 * D2R - 0.15); [R - 0.38, R + 0.46].forEach(rf => brassFootAt(parent, Math.cos(a) * rf, Math.sin(a) * rf)); });
}
const brassFootAt = (parent, x, z) => { const f = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.018, 0.04, 12), M.brass); f.position.set(x, 0.02, z); parent.add(f); };
// leather club chair, front toward -z
function clubChair(parent, x, z, ry, mat) {
  const g = new THREE.Group(); put(g, parent, x, 0, z, ry); const W = 0.86, D = 0.86;
  [[-W / 2 + 0.07, -D / 2 + 0.07], [W / 2 - 0.07, -D / 2 + 0.07], [-W / 2 + 0.07, D / 2 - 0.07], [W / 2 - 0.07, D / 2 - 0.07]].forEach(([fx, fz]) => brassFoot(g, fx, fz, 0.1));
  put(rbox(W, 0.2, D, 0.05, mat), g, 0, 0.2, 0);                                              // body
  put(rbox(W - 0.3, 0.14, D - 0.2, 0.06, mat), g, 0, 0.36, -0.08);                            // seat cushion
  put(rbox(W, 0.42, 0.18, 0.07, mat), g, 0, 0.5, D / 2 - 0.09);                               // back
  [-1, 1].forEach(sg => put(rbox(0.15, 0.3, D, 0.06, mat), g, sg * (W / 2 - 0.075), 0.44, 0));  // arms
  return g;
}
// round marble coffee table on a brass drum base
function marbleTable(parent, x, z, r = 0.58) {
  const g = new THREE.Group(); put(g, parent, x, 0, z, 0); const h = 0.38;
  const top = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.05, 64), M.marbleV); top.position.y = h; top.castShadow = top.receiveShadow = true; g.add(top);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.55, r * 0.6, h - 0.025, 48), M.brass); base.position.y = (h - 0.025) / 2; base.castShadow = true; g.add(base);
  put(rbox(0.32, 0.04, 0.24, 0.004, std({ color: 0x1d1d1f, roughness: 0.7 })), g, -0.18, h + 0.045, 0.12, 0.15);
  put(rbox(0.28, 0.03, 0.21, 0.004, std({ color: 0xc9b48f, roughness: 0.7 })), g, -0.18, h + 0.08, 0.12, 0.3);
  const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.13, 32, 16, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), M.brass); bowl.scale.y = 0.55; bowl.position.set(0.2, h + 0.097, -0.12); g.add(bowl);
  return g;
}
function sideTable(parent, x, z) {
  const t = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.03, 40), M.marbleV); t.position.set(x, 0.55, z); t.castShadow = true; parent.add(t);
  const st = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.53, 10), M.brass); st.position.set(x, 0.27, z); parent.add(st);
  const b = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.02, 32), M.brass); b.position.set(x, 0.01, z); parent.add(b);
  const vase = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.07, 0.26, 24), M.blackGloss); vase.position.set(x + 0.05, 0.695, z); parent.add(vase);
}
// bentwood-style cafe chair
function cafeChair(parent, x, y, z, ry) {
  const g = new THREE.Group(); put(g, parent, x, y, z, ry);
  [[-0.17, -0.16], [0.17, -0.16], [-0.15, 0.15], [0.15, 0.15]].forEach(([lx, lz]) => leg(g, lx, lz, 0.45, 0.016, 0.013, M.walnutDark, 0.08));
  put(rbox(0.44, 0.05, 0.42, 0.02, M.walnutDark), g, 0, 0.47, 0);
  put(rbox(0.38, 0.03, 0.36, 0.015, M.leather), g, 0, 0.505, -0.01);
  [-0.15, 0.15].forEach(px => { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.34, 8), M.walnutDark); p.position.set(px, 0.66, 0.17); p.rotation.x = -0.12; p.castShadow = true; g.add(p); });
  const hoop = arcShell(0.19, 0.22, 150, 0.06, M.walnutDark, 0.008); hoop.position.set(0, 0.76, 0.02); hoop.rotation.x = 0.1; g.add(hoop);
  return g;
}
// grand piano: curved lacquered case, open lid on its prop, three legs, keyboard, music stand, pedal lyre, tufted bench
function grandPiano(parent, x, y, z, ry) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; parent.add(g);
  const lacquer = new THREE.MeshPhysicalMaterial({ color: 0x060606, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05 });
  const W = 1.5, Lg = 1.9, top = 0.98, H = 0.32;
  const outline = () => { const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(W, 0); sh.lineTo(W, 0.5); sh.bezierCurveTo(W, 0.95, 0.85, 1.05, 0.72, 1.4); sh.bezierCurveTo(0.6, 1.75, 0.45, Lg, 0.22, Lg); sh.lineTo(0, Lg); sh.lineTo(0, 0); return sh; };
  const body = new THREE.ExtrudeGeometry(outline(), { depth: H, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 3, curveSegments: 32 }); body.rotateX(Math.PI / 2); body.translate(-W / 2, top, -0.15);
  const bm = new THREE.Mesh(body, lacquer); bm.castShadow = bm.receiveShadow = true; g.add(bm);
  const inner = new THREE.Mesh(new THREE.ShapeGeometry(outline(), 32), std({ color: 0x8a6a3c, metalness: 0.6, roughness: 0.4 })); inner.rotation.x = Math.PI / 2; inner.position.set(-W / 2, top - 0.06, -0.15); inner.scale.set(0.96, 0.96, 1); inner.position.x += 0.03; g.add(inner);   // gold harp frame
  const lidG = new THREE.ExtrudeGeometry(outline(), { depth: 0.02, bevelEnabled: false, curveSegments: 32 }); lidG.rotateX(Math.PI / 2);
  const lid = new THREE.Mesh(lidG, lacquer); const hinge = new THREE.Group(); hinge.position.set(-W / 2, top + 0.02, -0.15); hinge.rotation.z = 0.62; hinge.add(lid); lid.castShadow = true; g.add(hinge);   // hinged on the straight side
  const prop = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.82, 8), lacquer); prop.position.set(W / 2 - 0.62, top + 0.36, 0.55); prop.rotation.z = -0.25; g.add(prop);
  for (const [lx, lz] of [[-W / 2 + 0.12, 0.05], [W / 2 - 0.12, 0.05], [-W / 2 + 0.3, Lg - 0.35]]) { const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.035, top - H, 16), lacquer); leg.position.set(lx, (top - H) / 2, lz); leg.castShadow = true; g.add(leg);
    const cast = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 8), M.brass); cast.position.set(lx, 0.035, lz); g.add(cast); }
  // keyboard: keybed, white keys, black keys, cheek blocks, fallboard
  put(rbox(W - 0.1, 0.06, 0.32, 0.01, lacquer), g, 0, top - H + 0.07, -0.3);
  const white = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.022, 0.15), std({ color: 0xf4f0e6, roughness: 0.25 })); white.position.set(0, top - H + 0.112, -0.33); g.add(white);
  for (let k = 0; k < 52; k++) { if ([2, 6].includes(k % 7)) continue; const bk = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.018, 0.09), std({ color: 0x0c0c0c, roughness: 0.3 })); bk.position.set(-0.61 + (k + 1) * (1.22 / 52), top - H + 0.13, -0.3); g.add(bk); }
  for (let k = 0; k <= 52; k++) { const ln = new THREE.Mesh(new THREE.BoxGeometry(0.0015, 0.023, 0.15), std({ color: 0xb8b2a6 })); ln.position.set(-0.61 + k * (1.22 / 52), top - H + 0.112, -0.33); g.add(ln); }
  for (const sx of [-1, 1]) put(rbox(0.12, 0.1, 0.32, 0.015, lacquer), g, sx * 0.67, top - H + 0.12, -0.3);
  put(rbox(1.22, 0.12, 0.04, 0.01, lacquer), g, 0, top - H + 0.18, -0.2);
  const stand = rbox(0.62, 0.3, 0.015, 0.006, lacquer); stand.position.set(0, top + 0.12, -0.08); stand.rotation.x = -0.25; g.add(stand);
  // pedal lyre with three brass pedals
  put(rbox(0.22, top - H - 0.08, 0.05, 0.01, lacquer), g, 0, (top - H) / 2 + 0.02, -0.05);
  for (const px of [-0.06, 0, 0.06]) put(rbox(0.03, 0.012, 0.09, 0.004, M.brass), g, px, 0.06, -0.12);
  // tufted bench
  const bench0 = new THREE.Group(); bench0.position.set(0, 0, -0.85); g.add(bench0);
  put(rbox(0.78, 0.08, 0.36, 0.03, M.leatherDark), bench0, 0, 0.5, 0);
  for (const bx of [-0.33, 0.33]) for (const bz of [-0.14, 0.14]) { const l0 = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.018, 0.46, 10), lacquer); l0.position.set(bx, 0.23, bz); bench0.add(l0); }
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
}
// pedestal cafe table with marble top and three chairs
function cafe(xo, y, zo) {
  const [x, z] = Wx(xo, zo);
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.03, 48), M.marble); top.position.set(x, y + 0.74, z); add(top, CUR);
  const edge = new THREE.Mesh(new THREE.CylinderGeometry(0.385, 0.385, 0.012, 48), M.brass); edge.position.set(x, y + 0.72, z); add(edge, CUR, false);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 0.68, 16), M.blackMetal); stem.position.set(x, y + 0.38, z); add(stem, CUR);
  const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.04, 32), M.blackMetal); foot.position.set(x, y + 0.02, z); add(foot, CUR);
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.032, 0.07, 16), M.corian); cup.position.set(x + 0.12, y + 0.79, z + 0.05); add(cup, CUR, false);
  for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.3 + rr(-0.15, 0.15), d = 0.66; cafeChair(CUR, x + Math.cos(a) * d, y, z + Math.sin(a) * d, faceIn(a) + rr(-0.2, 0.2)); }
}
// upholstered bar stool with brass foot ring
function barStool(parent, x, y, z, ry) {
  const g = new THREE.Group(); put(g, parent, x, y, z, ry);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.03, 32), M.blackMetal); base.position.y = 0.015; g.add(base);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.68, 12), M.blackMetal); stem.position.y = 0.36; g.add(stem);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.012, 8, 40), M.brass); ring.rotation.x = Math.PI / 2; ring.position.y = 0.3; g.add(ring);
  put(rbox(0.4, 0.09, 0.38, 0.04, M.leather), g, 0, 0.74, 0);
  put(arcShell(0.15, 0.19, 140, 0.16, M.leather, 0.02), g, 0, 0.78, 0.02);
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}
// ===== MAIN FLOOR: open-air cafe & performance lounge (no glass, no fragile art) =====
// living green wall on the inside of the travertine wall
{ const [cx, cz] = Wx(5, 0), r = 7.75 * S - 0.04, a0 = 156, a1 = 281, y0 = LV.L1 + 0.35, y1 = LV.L1 + 5.2;
  add(sweep(cx, cz, r - 0.05, r, a0, a1, C(y0), C(y1), [M.moss, M.moss, M.moss], 120), pf, false);
  add(sweep(cx, cz, r - 0.12, r, a0, a1, C(y0 - 0.05), C(y0), M.blackMetal, 120), pf, false);
  add(sweep(cx, cz, r - 0.12, r, a0, a1, C(y1), C(y1 + 0.05), M.blackMetal, 120), pf, false);
  for (let i = 0; i < 9000; i++) { const ad = rr(a0 + 0.4, a1 - 0.4), y = rr(y0 + 0.05, y1 - 0.05), rad = r - rr(0.06, 0.2); const [x, z] = polar(cx, cz, rad, ad); const [wx, wz] = rotP(x, z);
    const fern = rnd() < 0.55; leafC(wx, y, wz, rr(0.09, 0.17), rr(0.06, 0.12), fern ? rr(0.25, 0.32) : rr(0.18, 0.24), rr(0.35, 0.6), rr(0.16, 0.32)); }
  for (let a = a0 + 4; a < a1; a += 7) { const [x, z] = polar(cx, cz, r - 0.6, a); const u = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.03, 12), M.downlight); u.position.set(x, LV.L1 + 0.015, z); pf.add(u); } }
// performance stage in front of the green wall
{ const [cx, cz] = Wx(5, 0);
  add(sweep(cx, cz, 9.7, 12.2, 186, 226, C(LV.L1), C(LV.L1 + 0.45), [M.oak, M.oak, M.oak], 50), pf);
  add(sweep(cx, cz, 9.2, 9.7, 189, 223, C(LV.L1), C(LV.L1 + 0.22), [M.oak, M.oak, M.oak], 40), pf);
  add(sweep(cx, cz, 9.68, 9.72, 186, 226, C(LV.L1 + 0.25), C(LV.L1 + 0.28), M.led, 50), pf, false);
  { const [mx, mz] = polar(cx, cz, 10.6, 214); const lec = new THREE.Group(); lec.position.set(mx, LV.L1 + 0.45, mz); lec.rotation.y = faceIn(214 * D2R); pf.add(lec);
    put(rbox(0.62, 0.04, 0.48, 0.012, M.walnutDark), lec, 0, 0.02, 0);                                   // base plate
    put(rbox(0.5, 0.98, 0.34, 0.03, M.walnut), lec, 0, 0.53, 0.02);                                      // body
    put(rbox(0.505, 0.03, 0.345, 0.006, M.brass), lec, 0, 0.82, 0.02);                                  // brass band
    const top = rbox(0.62, 0.04, 0.46, 0.012, M.walnutDark); top.position.set(0, 1.06, 0.03); top.rotation.order = 'YXZ'; top.rotation.x = 0.26; lec.add(top);   // reading desk, sloping toward the speaker
    const lip = rbox(0.58, 0.035, 0.03, 0.008, M.brass); lip.position.set(0, 1.04, 0.24); lip.rotation.order = 'YXZ'; lip.rotation.x = 0.26; lec.add(lip);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.42, 8), M.blackMetal); neck.position.set(0.16, 1.27, -0.06); neck.rotation.x = 0.55; lec.add(neck);
    const head = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.014, 0.07, 12), M.blackMetal); head.position.set(0.16, 1.45, -0.17); head.rotation.x = 1.1; lec.add(head);
    lec.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); }
  // piano runs along the stage (not into the wall behind it), lid opening toward the audience
  { const pa = 199, [px, pz] = polar(cx, cz, 10.7, pa); grandPiano(pf, px, LV.L1 + 0.45, pz, -pa * D2R + Math.PI); } }
// lounge clusters: low oak table + sofas
let _lc = 0;
function lounge(xo, zo, rot) { const [x, z] = Wx(xo, zo); const g = new THREE.Group(); g.position.set(x, LV.L1, z); g.rotation.y = rot; CUR.add(g);
  const k = _lc++ % 2, sofaM = k ? M.leatherCognac : M.leatherDark, chairM = k ? M.leatherDark : M.leatherCognac;
  const rug = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.4, 0.012, 96), M.rugDark); rug.position.y = 0.006; rug.receiveShadow = true; g.add(rug);
  const bord = new THREE.Mesh(new THREE.CylinderGeometry(2.52, 2.52, 0.008, 96), M.rugBorder); bord.position.y = 0.004; bord.receiveShadow = true; g.add(bord);
  marbleTable(g, 0, 0);
  // turn the sofa so the people on it look at the stage: sofa centred at angle ac sits behind the table, its occupants face ac + 180
  const [scx, scz] = polar(...Wx(5, 0), 10.9, 206);                       // stage centre (pavilion plan coords)
  const toStage = Math.atan2(scz - z, scx - x) / D2R;                       // direction to the stage in plan coords
  const ac = toStage + rot / D2R - 180;                                      // same direction in this group's local frame, reversed
  luxCurvedSofa(g, 1.65, ac, 140, sofaM);
  [ac + 118, ac - 118].forEach(ad => { const a = ad * D2R; clubChair(g, Math.cos(a) * 1.5, Math.sin(a) * 1.5, faceIn(a), chairM); });   // flanking chairs, clear of the view
  const sa = (ac - 80) * D2R; sideTable(g, Math.cos(sa) * 2.3, Math.sin(sa) * 2.3);
  const la = (ac + 80) * D2R, lx = Math.cos(la) * 2.3, lz = Math.sin(la) * 2.3;     // brass floor lamp, black drum shade
  put(new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.17, 0.025, 32), M.brass), g, lx, 0.013, lz);
  put(new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 1.5, 8), M.brass), g, lx, 0.76, lz);
  put(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.24, 32, 1, true), M.shadeBlack), g, lx, 1.55, lz);
  put(new THREE.Mesh(new THREE.CircleGeometry(0.19, 32), std({ color: 0xfff1d6, emissive: 0xffd9a0, emissiveIntensity: 1.5 })), g, lx, 1.44, lz).rotation.x = Math.PI / 2;
}
lounge(2.0, -0.6, 0.3); lounge(2.2, -4.4, -0.4);
// big potted olive-style trees and planters soften the open floor
for (const [xo, zo] of [[2.6, 3.4], [-2.0, -4.4], [0.8, -5.6]]) { const [x, z] = Wx(xo, zo); add(sweep(x, z, 0.0, 0.7, 0, 360, C(LV.L1), C(LV.L1 + 0.8), [M.corian, M.corian, M.mulch], 36), CUR);
  const [rx, rz] = rotP(x, z); for (let i = 0; i < 220; i++) { const u = rnd() * 6.283, rad = 1.0 * Math.cbrt(rnd()); leafC(rx + Math.cos(u) * rad, LV.L1 + 2.4 + rr(-0.6, 0.7), rz + Math.sin(u) * rad, rr(0.06, 0.11), rr(0.04, 0.07), rr(0.2, 0.26), rr(0.2, 0.35), rr(0.3, 0.42)); }
  const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 1.7, 8), M.bark); tr.position.set(x, LV.L1 + 1.6, z); add(tr, CUR); }
// cafe bar (curved counter) with stools, back bar and pendant lights
{ const [x, z] = Wx(-0.6, 3.0); add(sweep(x, z, 1.9, 2.3, 200, 470, C(LV.L1 + 0.08), C(LV.L1 + 1.1), [M.corian, M.oak, M.corian], 80), CUR);
  add(sweep(x, z, 1.85, 2.38, 200, 470, C(LV.L1 + 1.1), C(LV.L1 + 1.14), M.marble, 80), CUR);
  add(sweep(x, z, 2.22, 2.26, 200, 470, C(LV.L1 + 0.02), C(LV.L1 + 0.08), M.led, 80), CUR, false);
  { const em = new THREE.Group(); put(em, CUR, x - 0.6, LV.L1 + 1.14, z - 1.95, 0); put(rbox(0.7, 0.42, 0.5, 0.04, M.steel), em, 0, 0.21, 0); put(rbox(0.72, 0.03, 0.52, 0.01, M.blackMetal), em, 0, 0.43, 0);
    [-0.18, 0.18].forEach(gx => { put(new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.06, 16), M.blackMetal), em, gx, 0.2, -0.28); put(new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.032, 0.07, 16), M.corian), em, gx, 0.035, -0.3); });
    for (let i = 0; i < 6; i++) put(new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.032, 0.07, 16), M.corian), em, -0.25 + i * 0.1, 0.48, 0.05);
    put(new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.1, 0.32, 24), M.blackGloss), CUR, x + 0.4, LV.L1 + 1.3, z - 1.95); }
  for (let a = 215; a <= 455; a += 26) { const [sx, sz] = polar(x, z, 2.8, a); barStool(CUR, sx, LV.L1, sz, faceIn(a * D2R)); }
  for (let a = 230; a <= 440; a += 35) { const [lx, lz] = polar(x, z, 2.05, a); const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 3.0, 4), M.blackMetal); cord.position.set(lx, LV.C1 - 1.5, lz); add(cord, CUR, false); const sh = new THREE.Mesh(new THREE.SphereGeometry(0.16, 20, 12), M.lampGlow); sh.position.set(lx, LV.C1 - 3.05, lz); add(sh, CUR, false); }
  add(sweep(x, z, 0.75, 1.3, 215, 325, C(LV.L1), C(LV.L1 + 0.95), [M.walnutDark, M.oak, M.walnutDark], 30), CUR);
  add(sweep(x, z, 0.72, 1.33, 215, 325, C(LV.L1 + 0.95), C(LV.L1 + 0.99), M.marble, 30), CUR);
  for (const hy of [1.45, 1.9]) { add(sweep(x, z, 0.95, 1.25, 218, 322, C(LV.L1 + hy), C(LV.L1 + hy + 0.035), M.walnutDark, 30), CUR); add(sweep(x, z, 1.235, 1.25, 218, 322, C(LV.L1 + hy - 0.02), C(LV.L1 + hy), M.led, 30), CUR, false); }
  for (const a of [218, 270, 322]) { const [px, pz] = polar(x, z, 1.1, a); const post = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.3, 8), M.brass); post.position.set(px, LV.L1 + 1.6, pz); add(post, CUR); }
  const glassC = [0x2f5a3a, 0x7a3b1c, 0xc8d6d0, 0x4a2a14, 0xb88a3a, 0x203040];
  for (const hy of [0.99, 1.485, 1.935]) for (let a = 224; a <= 316; a += rr(5, 9)) { const [bx, bz] = polar(x, z, rr(1.02, 1.16), a); const h = rr(0.22, 0.34), c = glassC[(rnd() * glassC.length) | 0];
    const bo = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, h, 12), new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.08, transmission: 0.0, metalness: 0.1, clearcoat: 1 })); bo.position.set(bx, LV.L1 + hy + h / 2, bz); add(bo, CUR, false);
    const nk = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.02, 0.08, 8), bo.material); nk.position.set(bx, LV.L1 + hy + h + 0.04, bz); add(nk, CUR, false); } }
// ---------- STARRY NIGHT immersive room: the painting projected all around (walls, drum, floor, ceiling) ----------
// Van Gogh, The Starry Night (1889), public domain (Wikimedia Commons). Sampled by world angle/height so it wraps seamlessly.
const starU = { map: { value: null }, ready: { value: 0 }, t: projU.t, k: projU.k };
(() => { const base = G('YY_ASSETS'); if (!base) return; new THREE.TextureLoader().load(base + 'art/starry_night.webp', (tx) => { tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8; tx.wrapS = tx.wrapT = THREE.MirroredRepeatWrapping; starU.map.value = tx; starU.ready.value = 1; }); })();
// mode 0: wall band  (u = angle * rep, v = height)   mode 1: floor ring (u = angle * rep, v = radius)   mode 2: floor disc rotating swirl
function starMat(o) {
  const u = Object.assign({}, starU, o.tex ? { map: o.tex.map, ready: o.tex.ready } : {}, { mode: { value: o.mode || 0 }, rep: { value: o.rep || 1 }, drift: { value: o.drift || 0 }, crop: { value: new THREE.Vector4(...(o.crop || [0, 0, 1, 1])) }, yr: { value: new THREE.Vector2(...(o.yr || [0, 4])) }, gain: { value: o.gain ?? 1 }, phase: { value: o.phase || 0 } });
  return new THREE.ShaderMaterial({ uniforms: u, side: o.side ?? THREE.DoubleSide, toneMapped: false,
    vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }',
    fragmentShader: `uniform sampler2D map; uniform float ready, t, k, mode, rep, drift, gain, phase; uniform vec4 crop; uniform vec2 yr; varying vec3 vW;
    float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
    float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
    vec2 spinUV(vec2 st, float ph){
      const vec2 CELL = vec2(0.11, 0.14);
      vec2 q = st / CELL, id = floor(q), f = fract(q) - 0.5, o = (vec2(h(id + 1.3), h(id + 7.1)) - 0.5) * 0.3;
      float d = length(f - o), fall = smoothstep(0.5, 0.0, d), dir = h(id + 4.2) > 0.5 ? 1.0 : -1.0;
      float a = (ph - 0.5) * 2.4 * fall * fall * dir, cs = cos(a), sn = sin(a);
      vec2 v = f - o; f = o + vec2(cs * v.x - sn * v.y, sn * v.x + cs * v.y);
      return (id + 0.5 + f) * CELL; }
    void main(){
      float ang = atan(vW.z, vW.x) / 6.28318 + 0.5, r = length(vW.xz);
      vec2 uv;
      if (mode < 0.5 || mode > 2.5) uv = vec2(ang * rep + t * drift + phase, clamp((vW.y - yr.x) / (yr.y - yr.x), 0.0, 1.0));
      else if (mode < 1.5) uv = vec2(ang * rep + t * drift + phase, clamp((r - yr.x) / (yr.y - yr.x), 0.0, 1.0));
      else { float a = atan(vW.z, vW.x) + t * 0.035; vec2 p = vec2(cos(a), sin(a)) * r / yr.y; uv = p * 0.5 + 0.5; }
      // endless painting: the wall is cut into cells along its length; each cell shows a different, randomly placed window
      // of the painting (WIN = window width as a fraction of the crop), and neighbouring cells crossfade, so the sky never repeats.
      const float WIN = 0.5, BL = 0.3;
      float cx = uv.x, ci = floor(cx), cf = fract(cx);
      float sA = BL * WIN + h(vec2(ci, 3.7)) * (1.0 - WIN - BL * WIN), sB = BL * WIN + h(vec2(ci + 1.0, 3.7)) * (1.0 - WIN - BL * WIN);
      float uA = sA + cf * WIN, uB = sB + (cf - 1.0) * WIN, bw = smoothstep(1.0 - BL, 1.0, cf);
      if (mode > 1.5) { uA = uv.x; uB = uv.x; bw = 0.0; }
      if (mode > 2.5) { uA = uv.x; }
      vec2 st = vec2(mix(crop.x, crop.z, uA), mix(crop.y, crop.w, uv.y)), st2 = vec2(mix(crop.x, crop.z, uB), st.y);
      // the paint flows: a slow two-octave warp of the sample position
      vec2 q = st * vec2(9.0, 7.0);
      vec2 warp = (vec2(n(q + t * 0.06), n(q + 4.7 - t * 0.05)) - 0.5) * 0.007 + (vec2(n(q * 2.3 - t * 0.09), n(q * 2.1 + 9.1 + t * 0.08)) - 0.5) * 0.003;
      st += warp; st2 += warp;
      // texture gradients from the continuous angle, so cell joins and the atan wrap don't pick a blurry mip (no seam lines)
      vec2 gx, gy;
      if (mode < 1.5 || mode > 2.5) { float ax = dFdx(ang), ay = dFdy(ang); ax -= floor(ax + 0.5); ay -= floor(ay + 0.5); float sc = rep * (mode > 2.5 ? 1.0 : WIN) * (crop.z - crop.x), vy = (crop.w - crop.y);
        gx = vec2(ax * sc, dFdx(uv.y) * vy); gy = vec2(ay * sc, dFdy(uv.y) * vy); }
      else { gx = dFdx(st); gy = dFdy(st); }
      vec3 c = vec3(0.05, 0.09, 0.22);
      // spinning swirls: a grid of small vortices, each turning about its own jittered centre (alternate directions);
      // flow-map crossfade between two half-period phases so the paint turns continuously without smearing
      float ph0 = fract(t * 0.07), ph1 = fract(t * 0.07 + 0.5), fw = abs(1.0 - 2.0 * ph0);
      if (ready > 0.5) {
        vec3 cA = textureGrad(map, spinUV(st, ph0), gx, gy).rgb, cB = textureGrad(map, spinUV(st, ph1), gx, gy).rgb; c = mix(cA, cB, fw);
        if (bw > 0.0) { vec3 dA = textureGrad(map, spinUV(st2, ph0), gx, gy).rgb, dB = textureGrad(map, spinUV(st2, ph1), gx, gy).rgb; c = mix(c, mix(dA, dB, fw), bw); } }
      // stars and moon breathe: bright warm areas pulse gently
      float lum = dot(c, vec3(0.3, 0.6, 0.1)), warm = smoothstep(0.55, 0.85, lum) * smoothstep(-0.05, 0.15, c.r - c.b);
      c += c * warm * (0.25 + 0.25 * sin(t * 1.6 + h(floor(st * 60.0)) * 6.28));
      gl_FragColor = vec4(c * k * gain, 1.0);
      #include <colorspace_fragment>
    }` });
}
{ // the room is a ring between the central drum (r 7) and the projection wall (r 20.4); floor y 0.3, ceiling ~ DECK-0.45
  const Y0 = 0.3, YT = LV.DECK - 0.47, RW = 20.4, RD = 7.0, OPEN = 22.5, HALF = 16;   // drum opening faces the entrance door
  // continuous outer wall: the swirling sky band, drifting slowly round the room
  // continuous outer wall: the swirling sky band, drifting slowly round the room; its outside face carries the painting too,
  // so the animation glows through the podium glass for people outside
  const SKY = [0.28, 0.5, 1, 1], SKY_O = SKY;   // sky only: no cypress, no village spire
  // outward-facing projection set just behind the podium glass, filling each window from sill to head (skips the entrance bay)
  const panoTex = { map: { value: null }, ready: { value: 0 } };
  (() => { const base = G('YY_ASSETS'); if (!base) return; new THREE.TextureLoader().load(base + 'art/starry_panorama.webp', (tx) => { tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8; tx.wrapS = THREE.RepeatWrapping; tx.wrapT = THREE.ClampToEdgeWrapping; panoTex.map.value = tx; panoTex.ready.value = 1; }); })();
  { // one continuous village-and-sky panorama all the way round (roofs-to-stars band at natural proportions, ~13 loops so each spans about two windows), drifting slowly
    const outer = starMat({ mode: 3, tex: panoTex, rep: 13, drift: -0.0015, crop: [0, 0.1, 1, 0.62], yr: [0.35, LV.DECK - 0.9], gain: 1.0 }), DA = 22.5, GW = 6.4;
    add(sweep(0, 0, PR - 0.5, PR - 0.44, DA + GW / 2, DA + 360 - GW / 2, C(0.35), C(LV.DECK - 0.9), [outer, M.blackMetal, M.blackMetal], 360), furnish, false, false); }
  // three entrances from the glass corridor: one in line with the main door, two more spaced round the room
  const ENTR = [OPEN, OPEN + 120, OPEN + 240], EW = 4.0 / RW / D2R / 2, LINTEL = 2.95;
  { const inner = starMat({ rep: 36, drift: 0.004, crop: SKY, yr: [Y0, YT], gain: 1.05 }), outer = starMat({ rep: 40, drift: -0.003, crop: SKY, yr: [Y0, YT], gain: 1.0, phase: 0.4 }), mats = [outer, inner, M.blackMetal];
    for (let k = 0; k < ENTR.length; k++) { const a0 = ENTR[k] + EW, a1 = ENTR[(k + 1) % ENTR.length] + (k + 1 === ENTR.length ? 360 : 0) - EW;
      add(sweep(0, 0, RW, RW + 0.2, a0, a1, C(Y0), C(YT), mats, Math.ceil((a1 - a0) * 1.5)), furnish, false, false); }
    for (const ad of ENTR) {   // black portal: lintel above, jambs either side
      add(sweep(0, 0, RW - 0.04, RW + 0.24, ad - EW, ad + EW, C(LINTEL), C(YT), M.blackMetal, 16), furnish, false, false);
      for (const sg of [-1, 1]) { const [x, z] = polar(0, 0, RW + 0.1, ad + sg * EW); const j = box(0.14, YT - Y0, 0.42, M.blackMetal, x, (Y0 + YT) / 2, z, furnish, false); j.rotation.y = -(ad + sg * EW) * D2R; } } }
  // central drum, outside: the village, hills and cypress beneath the sky, with an opening into the centre
  add(sweep(0, 0, RD - 0.2, RD, OPEN + HALF, OPEN + 360 - HALF, C(Y0), C(YT), [starMat({ rep: 16, drift: -0.003, crop: [0.28, 0, 1, 0.62], yr: [Y0, YT], gain: 1.0 }), starMat({ rep: 13, drift: 0.006, crop: SKY, yr: [Y0, YT], gain: 1.1, phase: 0.3 }), M.blackMetal], 200), furnish, false, false);
  [OPEN + HALF, OPEN - HALF].forEach(ad => { const [x, z] = polar(0, 0, RD - 0.1, ad); const j = box(0.12, YT - Y0, 0.36, M.blackMetal, x, (Y0 + YT) / 2, z, furnish, false); j.rotation.y = -ad * D2R; });
  // floors: the ring floor carries the sky faintly (radius = height in the painting) so you stand inside it; the centre turns the great spiral
  const ringF = new THREE.Mesh(new THREE.RingGeometry(RD, RW, 180, 1), starMat({ mode: 1, rep: 36, drift: 0.004, crop: SKY, yr: [RW, RD], gain: 0.26, side: THREE.FrontSide }));
  ringF.rotation.x = -Math.PI / 2; ringF.position.y = Y0 + 0.012; furnish.add(ringF);
  const coreF = new THREE.Mesh(new THREE.CircleGeometry(RD - 0.2, 120), starMat({ mode: 2, crop: [0.24, 0.45, 0.7, 1.0], yr: [0, RD - 0.2], gain: 0.85, side: THREE.FrontSide }));
  coreF.rotation.x = -Math.PI / 2; coreF.position.y = Y0 + 0.012; furnish.add(coreF);
  // ceiling: a deep field of twinkling stars over both rooms
  const N = 2600, pos = new Float32Array(N * 3), sd = new Float32Array(N);
  for (let i = 0; i < N; i++) { const r = Math.sqrt(rr(0.0, 1)) * (RW - 0.3), a = rr(0, 6.283); pos[i * 3] = Math.cos(a) * r; pos[i * 3 + 1] = YT - rr(0.0, 0.08); pos[i * 3 + 2] = Math.sin(a) * r; sd[i] = rnd(); }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); sg.setAttribute('seed', new THREE.BufferAttribute(sd, 1));
  const starPts = new THREE.Points(sg, new THREE.ShaderMaterial({ uniforms: { t: projU.t, k: projU.k }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
    vertexShader: 'attribute float seed; uniform float t; varying float vA; varying vec3 vC; void main(){ vec4 mv = modelViewMatrix*vec4(position,1.0); float tw = 0.55 + 0.45*sin(t*(0.8+seed*2.0) + seed*40.0); vA = tw; vC = mix(vec3(1.0,0.86,0.45), vec3(0.75,0.85,1.0), step(0.6, seed)); gl_PointSize = clamp((0.8 + seed*1.8) * (40.0 / -mv.z), 1.0, 4.5); gl_Position = projectionMatrix*mv; }',
    fragmentShader: 'uniform float k; varying float vA; varying vec3 vC; void main(){ vec2 d = gl_PointCoord - 0.5; float a = smoothstep(0.5, 0.0, length(d)); gl_FragColor = vec4(vC * a * vA * k, a * vA); }' }));
  starPts.frustumCulled = false; furnish.add(starPts);
  const ceil = new THREE.Mesh(new THREE.CircleGeometry(RW + 0.2, 120), std({ color: 0x05070f, roughness: 1 })); ceil.rotation.x = Math.PI / 2; ceil.position.y = YT + 0.01; furnish.add(ceil);
  // seating: round leather poufs and a few long benches facing the walls
  for (let i = 0; i < 16; i++) { const a = rr(0, 360), r = rr(9.5, 18); if (ENTR.some(e => Math.abs(((a - e + 540) % 360) - 180) < 14)) continue; const [x, z] = polar(0, 0, r, a);
    const pf0 = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.44, 0.38, 40), M.leatherDark); pf0.position.set(x, Y0 + 0.19, z); add(pf0, furnish);
    const top = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.06, 12, 40), M.leatherDark); top.rotation.x = Math.PI / 2; top.position.set(x, Y0 + 0.38, z); add(top, furnish, false); }
  for (const a of [70, 160, 250, 330]) { const [x, z] = polar(0, 0, 13.5, a); const b = rbox(3.0, 0.42, 0.6, 0.06, M.leatherDark); b.position.set(x, Y0 + 0.21, z); b.rotation.y = -a * D2R + Math.PI / 2; add(b, furnish); }
  // inside the drum: a ring bench around the turning spiral
  const rb = arcShell(4.6, 5.2, 300, 0.42, M.leatherDark, 0.06); rb.position.y = Y0; rb.rotation.y = (90 - (OPEN + 180)) * D2R; add(rb, furnish);
}
// ---- artworks: public-domain paintings (Wikimedia Commons) in moulded frames, with picture lights and wall labels ----
const ART = {
  grande_jatte: ['A Sunday on La Grande Jatte', 'Georges Seurat', '1884', 1.7, 'gilt'],
  birth_of_venus: ['The Birth of Venus', 'Sandro Botticelli', 'c. 1485', 1.55, 'gilt'],
  water_lilies: ['Water Lilies', 'Claude Monet', '1906', 1.3, 'gilt'],
  temeraire: ['The Fighting Temeraire', 'J. M. W. Turner', '1839', 1.1, 'gilt'],
  impression_sunrise: ['Impression, Sunrise', 'Claude Monet', '1872', 1.0, 'gilt'],
  great_wave: ['The Great Wave off Kanagawa', 'Katsushika Hokusai', 'c. 1831', 0.85, 'black'],
  starry_night: ['The Starry Night', 'Vincent van Gogh', '1889', 1.15, 'gilt'],
  cafe_terrace: ['Café Terrace at Night', 'Vincent van Gogh', '1888', 1.3, 'gilt'],
  the_kiss: ['The Kiss', 'Gustav Klimt', '1908', 1.55, 'gilt'],
  pearl_earring: ['Girl with a Pearl Earring', 'Johannes Vermeer', 'c. 1665', 0.95, 'black'],
  wanderer: ['Wanderer above the Sea of Fog', 'Caspar David Friedrich', 'c. 1818', 1.4, 'gilt'],
  sunflowers: ['Sunflowers', 'Vincent van Gogh', '1889', 1.15, 'gilt'],
};
const ART_ASPECT = { grande_jatte: 1024 / 682, birth_of_venus: 1024 / 643, water_lilies: 1024 / 984, temeraire: 1024 / 761, impression_sunrise: 1024 / 794, great_wave: 1024 / 688, starry_night: 2560 / 2027, cafe_terrace: 817 / 1024, the_kiss: 1021 / 1024, pearl_earring: 865 / 1024, wanderer: 800 / 1024, sunflowers: 812 / 1024 };
M.gilt = std({ color: 0xb08a3e, metalness: 1, roughness: 0.32 });
M.giltDark = std({ color: 0x6e5222, metalness: 1, roughness: 0.45 });
M.frameBlack = std({ color: 0x141414, roughness: 0.35, metalness: 0.2 });
M.linen = std({ map: rep(T.weave, 3), color: 0xe9e2d2, roughness: 0.95 });
const _artLoader = new THREE.TextureLoader();
function artMat(key) {
  const m = new THREE.MeshStandardMaterial({ color: 0x8a8a8a, roughness: 0.72 });
  const base = G('YY_ASSETS'); if (!base) return m;
  _artLoader.load(base + 'art/' + (key === 'starry_night' ? 'starry_night_sm' : key) + '.webp', (t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; m.map = t; m.color.set(0xffffff); m.needsUpdate = true; });
  return m;
}
// soft warm pool of light on the wall around a lit painting (cheap stand-in for a spotlight)
const washTex = ctex(256, 256, (g, W, H) => { const gr = g.createRadialGradient(W / 2, H * 0.42, 4, W / 2, H * 0.5, W / 2); gr.addColorStop(0, 'rgba(255,226,180,0.9)'); gr.addColorStop(0.45, 'rgba(255,214,160,0.35)'); gr.addColorStop(1, 'rgba(255,200,140,0)'); g.fillStyle = gr; g.fillRect(0, 0, W, H); });
const washMat = new THREE.MeshBasicMaterial({ map: washTex, transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
function labelTex(key) { const [t, a, y] = ART[key]; return ctex(512, 256, (g, W, H) => { g.fillStyle = '#f4f1ea'; g.fillRect(0, 0, W, H); g.fillStyle = '#1b1b1b'; g.font = '600 38px Georgia, serif'; g.fillText(a, 28, 72); g.font = 'italic 34px Georgia, serif';
  const words = (t + ', ' + y).split(' '); let line = '', yy = 128; for (const w of words) { if (g.measureText(line + w).width > W - 56) { g.fillText(line, 28, yy); line = ''; yy += 42; } line += w + ' '; } g.fillText(line, 28, yy);
  g.font = '26px Georgia, serif'; g.fillStyle = '#6a655c'; g.fillText('Oil on canvas · Public domain', 28, H - 26); }); }
// a framed painting, its face toward local -z... built facing +z (viewer in front, +z), centred on its own origin
function framedPainting(key) {
  const [, , , h, style] = ART[key], w = h * ART_ASPECT[key], g = new THREE.Group();
  const fw = style === 'black' ? 0.06 : 0.11, fd = 0.07, mat = style === 'black' ? M.frameBlack : M.gilt, inner = style === 'black' ? M.frameBlack : M.giltDark;
  const canvas = new THREE.Mesh(new THREE.PlaneGeometry(w, h), artMat(key)); canvas.position.z = 0.025; g.add(canvas);
  const back = rbox(w + 0.02, h + 0.02, 0.03, 0.004, M.frameBlack); back.position.z = -0.005; g.add(back);
  // moulded frame: outer bars + a stepped inner lip
  const bar = (bw, bh, x, y, m, z, d) => { const b = rbox(bw, bh, d, Math.min(bw, bh) * 0.25, m); b.position.set(x, y, z); g.add(b); };
  [[w + 2 * fw, fw, 0, (h + fw) / 2], [w + 2 * fw, fw, 0, -(h + fw) / 2], [fw, h, -(w + fw) / 2, 0], [fw, h, (w + fw) / 2, 0]].forEach(([bw, bh, x, y]) => bar(bw, bh, x, y, mat, fd / 2, fd));
  const l = 0.018; [[w + 2 * l, l, 0, (h + l) / 2], [w + 2 * l, l, 0, -(h + l) / 2], [l, h, -(w + l) / 2, 0], [l, h, (w + l) / 2, 0]].forEach(([bw, bh, x, y]) => bar(bw, bh, x, y, inner, 0.035, 0.03));
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  g.userData.size = [w + 2 * fw, h + 2 * fw];
  return g;
}
// hang a painting on a wall: (x, z) on the wall face, n = facing angle (radians, direction the painting faces), y = centre height
function hangPainting(parent, key, x, y, z, ry, label = true, light = true) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; parent.add(g);
  const p = framedPainting(key); g.add(p); const [W, H] = p.userData.size;
  if (light) { const wash = new THREE.Mesh(new THREE.PlaneGeometry(W * 1.9, H * 1.9), washMat); wash.position.set(0, H * 0.08, 0.004); wash.renderOrder = 2; g.add(wash); }
  if (label) { const lb = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.13), new THREE.MeshStandardMaterial({ map: labelTex(key), roughness: 0.8 })); lb.position.set(W / 2 + 0.32, -0.25, 0.006); g.add(lb); }
  return g;
}
// picture light on the ceiling track: a black spot head aimed at the painting
function trackSpot(parent, x, y, z, tx, ty, tz) {
  const h = new THREE.Group(); h.position.set(x, y, z); parent.add(h); h.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(tx - x, ty - y, tz - z).normalize());
  const can = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.045, 0.16, 20), M.blackMetal); can.rotation.x = Math.PI / 2; can.position.z = 0.08; h.add(can);
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.04, 20), M.downlight); lens.position.z = 0.161; h.add(lens);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.12, 6), M.blackMetal); stem.position.set(0, 0.06, 0); h.add(stem);
}
// paintings along the curved gallery wall, spaced by arc length, centred at eye level
const GAL = { cxo: -5, czo: 0, a0: 96, a1: 250 };
{ const [cx, cz] = Wx(GAL.cxo, GAL.czo), r = 7.75 * S - 0.05, rr0 = r - 0.06;
  const wallKeys = ['impression_sunrise', 'water_lilies', 'starry_night', 'grande_jatte', 'cafe_terrace', 'birth_of_venus', 'great_wave', 'the_kiss'];
  const widths = wallKeys.map(k => ART[k][3] * ART_ASPECT[k] + 0.22 + 0.6), total = widths.reduce((a, b) => a + b, 0), span = (GAL.a1 - GAL.a0) * D2R * rr0;
  const gap = (span - total) / (wallKeys.length + 1); let s = gap;
  const yC = LV.L2 + 1.6, trackY = LV.C2 - 0.32, trackR = rr0 - 1.7;
  add(sweep(cx, cz, trackR - 0.02, trackR + 0.02, GAL.a0, GAL.a1, C(LV.C2 - 0.06), C(LV.C2 - 0.02), M.blackMetal, 120), CUR, false);
  wallKeys.forEach((k, i) => {
    const c = s + widths[i] / 2 - 0.3, ad = GAL.a0 + c / rr0 / D2R; s += widths[i] + gap;
    const [x, z] = polar(cx, cz, rr0, ad); const ry = Math.atan2(cx - x, cz - z);
    hangPainting(CUR, k, x, yC, z, ry);
    const [tx, tz] = polar(cx, cz, trackR, ad); trackSpot(CUR, tx, trackY, tz, x, yC + 0.15, z);
  });
}
// freestanding partition walls: plaster with a shadow-gap plinth, a painting on each face
function partition(xo, zo, y, rot, L, keys) { const [x, z] = Wx(xo, zo); const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = rot; CUR.add(g); const H = 3.4;
  const wm = rbox(L, H - 0.06, 0.32, 0.01, M.plaster); wm.position.y = H / 2 + 0.03; g.add(wm);
  const sg = rbox(L - 0.06, 0.06, 0.26, 0.005, M.blackMetal); sg.position.y = 0.03; g.add(sg);
  [1, -1].forEach((sd, i) => hangPainting(g, keys[i], 0, 1.6, sd * 0.165, sd > 0 ? 0 : Math.PI));
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); }
partition(-9.4, 4.8, LV.L2, -0.7, 3.6, ['wanderer', 'temeraire']); partition(-10.6, 2.6, LV.L2, 1.3, 3.2, ['pearl_earring', 'sunflowers']);
// gallery bench: walnut frame, leather top, brushed-steel legs
function galleryBench(xo, y, zo, rot, L = 2.2) { const [x, z] = Wx(xo, zo); const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = rot; CUR.add(g);
  put(rbox(L, 0.08, 0.52, 0.02, M.walnutDark), g, 0, 0.4, 0); put(rbox(L - 0.06, 0.07, 0.46, 0.03, M.leatherDark), g, 0, 0.47, 0);
  [-1, 1].forEach(sx => { put(rbox(0.04, 0.38, 0.46, 0.008, M.steel), g, sx * (L / 2 - 0.12), 0.19, 0); });
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); }
statueO(-9.4, LV.L2, 1.6, 'Hermes', 1.9, 0.45, 'marble', -6, 0.5); statueO(-4.3, LV.L2, 4.4, 'Athena', 1.85, 0.45, 'marble', -6, 0.5); statueO(-7.0, LV.L2, 2.2, 'Plato', 0.72, 1.15, 'marble', -4, -1); statueO(-11.0, LV.L2, -2.8, 'Nymph', 1.2, 0.7, 'marble', -6, 0.5);
galleryBench(-7.4, LV.L2, 0.6, 0.4, 2.4); galleryBench(-6.0, LV.L2, 5.6, -0.9, 2.2); galleryBench(-12.2, LV.L2, 0.4, 1.57, 2.2);
// open terrace (upper yin half): sculpture ring + cafe + planters
{ // bonsai specimen on a black granite plinth (replaces the bronze ring); dark, low, keeps the top-view yin-yang clean
  const [x, z] = Wx(-0.8, -1.8), y0 = LV.L2;
  const blackGranite = std({ map: rep(T.granite, 1), color: 0x2b2b2d, roughness: 0.28 });
  put(rbox(1.3, 0.45, 1.3, 0.02, blackGranite), CUR, x, y0 + 0.225, z);
  put(rbox(1.0, 0.16, 0.72, 0.03, std({ color: 0x3a281f, roughness: 0.22, metalness: 0.05 })), CUR, x, y0 + 0.53, z, 0.4);
  put(rbox(0.94, 0.02, 0.66, 0.008, std({ color: 0x3e5a2c, roughness: 1 })), CUR, x, y0 + 0.61, z, 0.4);
  const top = y0 + 0.62, V3 = (dx, dy, dz) => new THREE.Vector3(x + dx, top + dy, z + dz);
  const barkB = std({ color: 0x4a3a30, roughness: 1 }), upY = new THREE.Vector3(0, 1, 0);
  const limb = (p0, p1, r0, r1, parent) => { const d = new THREE.Vector3().subVectors(p1, p0), L = d.length(); const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, L, 8), barkB); m.position.copy(p0).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(upY, d.normalize()); m.castShadow = true; parent.add(m); return m; };
  const pts = [V3(0, 0, 0), V3(0.16, 0.32, 0.05), V3(-0.14, 0.62, 0.08), V3(0.08, 0.9, -0.04), V3(-0.05, 1.08, 0.02)];
  for (let k = 0; k < pts.length - 1; k++) limb(pts[k], pts[k + 1], 0.1 - k * 0.018, 0.085 - k * 0.018, CUR);
  const pads = [[pts[1], 0.62, -0.05, 0.42], [pts[2], -0.55, 0.12, 0.38], [pts[3], 0.45, 0.1, 0.32], [pts[2], 0.1, 0.25, 0.3], [pts[4], 0.0, 0.18, 0.3]];
  for (const [o, ax, ay, pr] of pads) {
    const c = new THREE.Vector3(o.x + ax, o.y + ay, o.z + (ax > 0 ? 0.12 : -0.1)); limb(o, c, 0.035, 0.018, CUR);
    for (let k = 0; k < 46; k++) { const a = rnd() * 6.283, rad = pr * Math.sqrt(rnd()), [wx, wz] = rotP(c.x + Math.cos(a) * rad, c.z + Math.sin(a) * rad);
      leafC(wx, c.y + rr(-0.04, 0.07), wz, rr(0.09, 0.15), rr(0.04, 0.07), rr(0.28, 0.33), rr(0.3, 0.45), rr(0.13, 0.21)); } } }
{ const [x, z] = Wx(-5, -4); const d = new THREE.Mesh(new THREE.CylinderGeometry(1.2 * S, 1.2 * S, 0.45, 72), [M.marble, M.marble, M.marble]); d.position.set(x, LV.L2 + 0.225, z); add(d, CUR);
  { // white marble bust on the disc: model is Z-up, front +z; scaled so its footprint fills the disc
    const parent = CUR, pr = 1.2 * S;
    if (_gltf) _gltf.load(G('YY_ASSETS') + 'statues/bust_1.glb', (gl) => { let src = null; gl.scene.traverse(o => { if (o.isMesh && !src) src = o; }); if (!src) return;
      // bake everything into the geometry: Z-up -> Y-up, then centre on the base the bust stands on and put that base at y = 0
      gl.scene.updateMatrixWorld(true); const geo = new THREE.BufferGeometry(), qp = src.geometry.attributes.position, fp = new Float32Array(qp.count * 3);
      for (let i = 0; i < qp.count; i++) { fp[i * 3] = qp.getX(i); fp[i * 3 + 1] = qp.getY(i); fp[i * 3 + 2] = qp.getZ(i); }   // de-quantize to floats before transforming
      geo.setAttribute('position', new THREE.BufferAttribute(fp, 3)); if (src.geometry.index) geo.setIndex(src.geometry.index); geo.applyMatrix4(src.matrixWorld); geo.rotateX(-Math.PI / 2); geo.computeBoundingBox();
      const bb = geo.boundingBox, sz = bb.getSize(new THREE.Vector3()), pa = geo.attributes.position, v = new THREE.Vector3(), base = new THREE.Box3();
      for (let i = 0; i < pa.count; i++) { v.fromBufferAttribute(pa, i); if (v.y < bb.min.y + sz.y * 0.08) base.expandByPoint(v); }
      const c = base.getCenter(new THREE.Vector3()); geo.translate(-c.x, -bb.min.y, -c.z); geo.computeBoundingBox(); geo.computeVertexNormals();
      // scale so the whole footprint fits inside the disc, measured from the disc centre
      let reach = 0; { const pp = geo.attributes.position; for (let i = 0; i < pp.count; i++) reach = Math.max(reach, Math.hypot(pp.getX(i), pp.getZ(i))); }   // widest point of the actual sculpture
      const k = (pr * 0.94) / reach;
      const m = new THREE.Mesh(geo, new THREE.MeshPhysicalMaterial({ color: 0xf6f4f0, roughness: 0.5, clearcoat: 0.05, sheen: 0.25, sheenColor: new THREE.Color(0xffffff) }));
      m.castShadow = m.receiveShadow = true; m.scale.setScalar(k);
      const [fx, fz] = polar(...Wx(5, 0), 7.3 * S, -76);   // face the top of the ramp, where visitors step onto this floor
      m.position.set(x, LV.L2 + 0.45, z); m.rotation.y = Math.atan2(fx - x, fz - z); parent.add(m); window.__bust = { g: m, m, parent, disc: [x, z] }; }, undefined, (e) => console.warn('bust', e)); } add(sweep(x, z, 1.2 * S, 1.2 * S + 0.03, 0, 360, C(LV.L2 + 0.02), C(LV.L2 + 0.06), M.led, 72), CUR, false); }
cafe(0.9, LV.L2, 1.2); cafe(0.2, LV.L2, 4.4); cafe(1.2, LV.L2, -2.4);
// deck: courtyard cafe + seating around atrium tree
cafe(9.6, LV.L1, -3.4); cafe(8.6, LV.L1, 3.8); cafe(10.4, LV.L1, 0.4);
{ const [tx, tz] = Wx(5.7, -2.63);   // three curved benches around the atrium tree: walnut base, boucle cushion, brass feet
  for (let i = 0; i < 3; i++) { const ac = i * 120 + 30;
    const base = arcShell(2.35, 2.95, 82, 0.36, M.walnutDark, 0.03); base.position.set(tx, LV.L1, tz); base.rotation.y = (90 - ac) * D2R; add(base, CUR);
    const cush = arcShell(2.38, 2.92, 80, 0.1, M.boucle, 0.04); cush.position.set(tx, LV.L1 + 0.36, tz); cush.rotation.y = (90 - ac) * D2R; add(cush, CUR, false);
    for (const da of [-36, 36]) for (const rf of [2.45, 2.85]) { const [fx, fz] = polar(tx, tz, rf, ac + da); const f = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.02, 0.04, 10), M.brass); f.position.set(fx, LV.L1 + 0.02, fz); CUR.add(f); } } }
// deck-edge planters
// deck-edge planters: dark stone trough holding a dense clipped-boxwood mound, with a scatter of small white flowers
{ const trough = std({ map: rep(T.granite, 1), color: 0x3a3a3c, roughness: 0.45 }), soil = std({ color: 0x2a2018, roughness: 1 });
  for (let a = 0; a < 360; a += 20) { if (Math.abs(((a + 180) % 360) - 180) < 22) continue; const [x, z] = polar(0, 0, PR - 1.3, a), ry = -a * D2R + Math.PI / 2;
    const t = rbox(1.8, 0.5, 1.0, 0.04, trough); t.position.set(x, LV.DECK + 0.25, z); t.rotation.y = ry; add(t, furnish);
    const sl = rbox(1.68, 0.03, 0.88, 0.01, soil); sl.position.set(x, LV.DECK + 0.49, z); sl.rotation.y = ry; add(sl, furnish, false);
    const ca = Math.cos(ry), sa = Math.sin(ry);
    for (let k = 0; k < 150; k++) {   // rounded mound: points inside a squashed ellipsoid over the trough
      const u = rr(-1, 1), v = rr(-1, 1), w = rr(0, 1); if (u * u + v * v + w * w > 1) { k--; continue; }
      const lx = u * 0.8, lz = v * 0.42, ly = 0.5 + w * 0.42 + (1 - u * u - v * v) * 0.08;
      leafC(x + lx * ca + lz * sa, LV.DECK + ly, z - lx * sa + lz * ca, rr(0.07, 0.11), rr(0.05, 0.08), rr(0.26, 0.31), rr(0.38, 0.55), rr(0.2, 0.3)); }
    for (let k = 0; k < 14; k++) { const u = rr(-0.75, 0.75), v = rr(-0.38, 0.38), lx = u, lz = v; blossomC(x + lx * ca + lz * sa, LV.DECK + 0.86 + rr(-0.06, 0.06), z - lx * sa + lz * ca, rr(0.04, 0.06), rr(0.03, 0.05), 0.12, 0.08, 0.95); }
    const l = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.6, 12), M.lampGlow); const [lx, lz] = polar(0, 0, PR - 1.3, a + 10); l.position.set(lx, LV.DECK + 0.3, lz); add(l, furnish, false); } }

// ---- trees: Japanese cherry blossom (sakura) + cloud-pruned black pine (instanced foliage) ----
M.barkDark = std({ map: rep(T.bark, 1, 1), color: 0x5a4a44, roughness: 1 });
M.petals = new THREE.MeshStandardMaterial({ color: 0xf7d3dc, roughness: 1, transparent: true, opacity: 0.22, depthWrite: false });
const _Y = new THREE.Vector3(0, 1, 0);
function limb(p0, p1, r0, r1, parent = land) { const d = new THREE.Vector3().subVectors(p1, p0), L = d.length(); const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, L, 7), M.barkDark); m.position.copy(p0).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(_Y, d.normalize()); return add(m, parent, true, false); }
function blossom(c, R, n, ry = 0.55) { const white = rnd() < 0.18; for (let i = 0; i < n; i++) { const u = rnd() * 6.283, v = Math.acos(rr(-0.35, 1)), rad = R * Math.cbrt(rr(0.25, 1));
    blossomC(c.x + rad * Math.sin(v) * Math.cos(u), c.y + R * ry * Math.cos(v), c.z + rad * Math.sin(v) * Math.sin(u), rr(0.13, 0.26), rr(0.1, 0.2), rr(0.935, 0.975), white ? rr(0.2, 0.35) : rr(0.62, 0.88), white ? rr(0.88, 0.93) : rr(0.76, 0.88)); } }
function tree(x, y, z, s = 1) {            // sakura: short leaning trunk, wide spreading limbs, umbrella of blossom
  const lean = rr(-0.3, 0.3), la = rr(0, 6.283), H = rr(1.5, 2.1) * s;
  const base = new THREE.Vector3(x, y, z), top = new THREE.Vector3(x + Math.cos(la) * lean * H, y + H, z + Math.sin(la) * lean * H);
  limb(base, top, 0.3 * s, 0.22 * s);
  const nb = 5 + ((rnd() * 3) | 0);
  for (let b = 0; b < nb; b++) {
    const a = b / nb * 6.283 + rr(-0.35, 0.35), el = rr(0.35, 0.8), L = rr(2.0, 3.2) * s;
    const mid = new THREE.Vector3(top.x + Math.cos(a) * Math.cos(el) * L * 0.55, top.y + Math.sin(el) * L * 0.55, top.z + Math.sin(a) * Math.cos(el) * L * 0.55);
    const a2 = a + rr(-0.4, 0.4), el2 = el * rr(0.3, 0.8);
    const end = new THREE.Vector3(mid.x + Math.cos(a2) * Math.cos(el2) * L * 0.55, mid.y + Math.sin(el2) * L * 0.55, mid.z + Math.sin(a2) * Math.cos(el2) * L * 0.55);
    limb(top, mid, 0.16 * s, 0.1 * s); limb(mid, end, 0.1 * s, 0.04 * s);
    blossom(end, 1.25 * s, 95); blossom(mid.clone().lerp(end, 0.4).add(new THREE.Vector3(0, 0.35 * s, 0)), 0.95 * s, 45);
  }
  blossom(new THREE.Vector3(top.x, top.y + 1.4 * s, top.z), 1.6 * s, 110, 0.45);
}
function conifer(x, z, s) {                 // niwaki black pine: curving trunk with flat cloud pads
  let p = new THREE.Vector3(x, 0, z); const pts = [p]; const lean = rr(0, 6.283);
  for (let i = 1; i <= 4; i++) { const q = new THREE.Vector3(x + Math.cos(lean + i * 0.7) * 0.45 * s * i * 0.5, i * 1.25 * s, z + Math.sin(lean + i * 0.7) * 0.45 * s * i * 0.5); limb(pts[i - 1], q, (0.26 - i * 0.04) * s, (0.22 - i * 0.04) * s); pts.push(q); }
  const pads = 6 + ((rnd() * 3) | 0);
  for (let i = 0; i < pads; i++) { const k = i / pads, a = rr(0, 6.283), r = (1 - k) * 1.8 * s + 0.3, t = pts[Math.min(4, 1 + Math.floor(k * 4))];
    const c = new THREE.Vector3(t.x + Math.cos(a) * r, (1.6 + k * 4.4) * s, t.z + Math.sin(a) * r); limb(t, c, 0.06 * s, 0.04 * s);
    const pr = (1.1 - k * 0.5) * s; for (let j = 0; j < 26; j++) { const u = rnd() * 6.283, rad = pr * Math.sqrt(rnd()); leafC(c.x + Math.cos(u) * rad, c.y + rr(-0.12, 0.18) * s, c.z + Math.sin(u) * rad, rr(0.3, 0.5) * s, rr(0.16, 0.26) * s, rr(0.28, 0.33), rr(0.25, 0.4), rr(0.14, 0.22)); } }
}
// atrium sakura in a round planter on the deck (the "dot") — rotates with the pavilion
{ const [x, z] = Wx(5.7, -2.63); add(sweep(x, z, 1.6, 1.95, 0, 360, C(LV.L1), C(LV.L1 + 0.55), M.corian, 72), pf);
  const soil = new THREE.Mesh(new THREE.CircleGeometry(1.6, 48), M.mulch); soil.rotation.x = -Math.PI / 2; soil.position.set(x, LV.L1 + 0.5, z); add(soil, pf, false);
  add(sweep(x, z, 1.95, 1.99, 0, 360, C(LV.L1 + 0.02), C(LV.L1 + 0.07), M.led, 72), pf, false);
  const [rx, rz] = rotP(x, z); tree(rx, LV.L1 + 0.5, rz, 1.05); }

// ---- WATER GARDEN under the floating upper gallery (pavilion space, world metres) ----
// A shallow black mirror pool fills the covered crescent between the travertine wall and the deck edge.
// Stepping stones lead from the north door to a stone island with a sunken fire lounge; a long timber bench
// runs along the travertine wall. The cantilever rests on three slim mirror-polished rods rising from the water.
M.mirror = std({ color: 0xffffff, metalness: 1.0, roughness: 0.04 });
M.flame = new THREE.MeshBasicMaterial({ color: 0xffa040, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false });
M.ember = new THREE.MeshStandardMaterial({ color: 0x2a1408, emissive: 0xff5a1a, emissiveIntensity: 2.5 });
const animFns = [];
{ const UC = [-5 * S, 0], LC = [5 * S, 0], ro = 7.0 * S, ri = 9.6 * S, top = LV.L1 + 0.26, wy = LV.L1 + 0.2;
  // pool outline: outer arc about the upper disc, inner arc about the travertine wall
  const pool = shapeOf([...arc(UC[0], UC[1], ro, 66.1, 293.9, 120), ...arc(LC[0], LC[1], ri, 221.8, 138.2, 60).slice(1)]);
  flat(pool, wy, M.water, pf);
  { // one continuous stone coping that follows the whole pool outline (offset outward, mitred and clamped at the two points)
    const P = pool.getPoints(1).slice(); if (P[0].distanceTo(P[P.length - 1]) < 1e-4) P.pop();
    let A = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; A += a.x * b.y - b.x * a.y; } const sg = A > 0 ? 1 : -1;
    const W = 0.38, O = [];
    for (let i = 0; i < P.length; i++) { const a = P[(i - 1 + P.length) % P.length], b = P[i], c = P[(i + 1) % P.length];
      const n1 = new THREE.Vector2(b.y - a.y, -(b.x - a.x)).normalize().multiplyScalar(sg), n2 = new THREE.Vector2(c.y - b.y, -(c.x - b.x)).normalize().multiplyScalar(sg);
      const n = n1.clone().add(n2); const L = n.length(); if (L < 1e-6) n.copy(n1); else n.divideScalar(L);
      const d = Math.min(W / Math.max(0.35, n.dot(n1)), W * 1.6); O.push(b.clone().addScaledVector(n, d)); }
    const ring = new THREE.Shape(O); ring.holes.push(new THREE.Path(P.slice().reverse()));
    const H = top - LV.L1 - 0.02, g = new THREE.ExtrudeGeometry(ring, { depth: H, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 2, curveSegments: 4 });
    g.rotateX(-Math.PI / 2); const m = new THREE.Mesh(g, M.limeU); m.position.y = LV.L1; add(m, pf); }
  add(sweep(UC[0], UC[1], ro - 0.02, ro, 66.1, 293.9, C(wy - 0.06), C(wy - 0.02), M.led, 140), pf, false);
  // island with sunken fire lounge
  const IC = Wx(-8.3, 0), IR = 3.1;
  const isl = new THREE.Mesh(new THREE.CylinderGeometry(IR, IR, 0.3, 72), [M.limeU, std({ map: rep(T.oak, 1.4), color: 0xb08868, roughness: 0.62 }), M.limeU]); isl.position.set(IC[0], LV.L1 + 0.15 + 0.12, IC[1]); add(isl, pf);
  add(sweep(IC[0], IC[1], IR - 0.02, IR + 0.02, 0, 360, C(LV.L1 + 0.2), C(LV.L1 + 0.24), M.led, 72), pf, false);
  const D = LV.L1 + 0.42;   // island deck top
  add(sweep(IC[0], IC[1], 1.45, 2.0, 0, 360, C(D), C(D + 0.28), [M.walnutDark, M.walnutDark, M.walnutDark], 72), pf);   // ring bench base
  { const ring = (rIn, rOut, deg, h, mat, ad, y) => { const m = arcShell(rIn, rOut, deg, h, mat, 0.05); m.position.set(IC[0], y, IC[1]); m.rotation.y = (90 - ad) * D2R; add(m, pf); return m; };
    // the entry gaps line up with the stepping-stone paths; cushions run between them
    const gaps = [Math.atan2(2.3, 2.2) / D2R, Math.atan2(-2.3, 2.2) / D2R, Math.atan2(0.6, -2.9) / D2R].map(a => (a + 360) % 360).sort((a, b) => a - b);
    for (let i = 0; i < gaps.length; i++) { const a0 = gaps[i] + 16, a1 = (i + 1 < gaps.length ? gaps[i + 1] : gaps[0] + 360) - 16, n = Math.max(1, Math.round((a1 - a0) / 34)), st = (a1 - a0) / n;
      for (let j = 0; j < n; j++) { const ac = a0 + st * (j + 0.5); ring(1.47, 1.98, st - 1.2, 0.16, M.boucle, ac, D + 0.28); ring(1.83, 2.02, st - 1.2, 0.42, M.leatherCognac, ac, D + 0.34); } }
    // throw pillows and knit blankets
    const pillowM = [M.velvetRust, M.velvet, M.boucle, M.leatherCognac];
    for (let i = 0; i < 9; i++) { const a = rr(0, 360); if (gaps.some(g => Math.abs(((a - g + 540) % 360) - 180) < 22)) continue; const [x, z] = polar(IC[0], IC[1], 1.78, a); const p0 = rbox(0.42, 0.4, 0.14, 0.07, pillowM[i % 4]); p0.position.set(x, D + 0.6, z); p0.rotation.order = 'YXZ'; p0.rotation.y = faceIn(a * D2R) + rr(-0.3, 0.3); p0.rotation.x = 0.25; add(p0, pf, false); }
    const knit = std({ map: rep(T.weave, 6), color: 0xd8cbb4, roughness: 1 });
    for (const a of [gaps[0] + 50, gaps[1] + 70]) { const [x, z] = polar(IC[0], IC[1], 1.62, a); const b = rbox(0.62, 0.035, 0.5, 0.012, knit); b.position.set(x, D + 0.46, z); b.rotation.y = faceIn(a * D2R) + 0.3; add(b, pf, false); }
    // glass hurricane lanterns with candles on the bench
    for (const a of [gaps[0] + 30, gaps[1] + 30, gaps[2] + 30]) { const [x, z] = polar(IC[0], IC[1], 2.35, a + 14);
      const gl = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.08, 0.32, 24, 1, true), M.glass); gl.position.set(x, D + 0.16, z); pf.add(gl);
      const cd = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.12, 16), M.corian); cd.position.set(x, D + 0.06, z); pf.add(cd);
      const fl0 = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 6), M.flame); fl0.scale.y = 2; fl0.position.set(x, D + 0.15, z); pf.add(fl0); } }
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.42, 0.42, 48), std({ map: rep(T.concrete, 1), color: 0x7a3a1d, roughness: 0.85, metalness: 0.35 })); bowl.position.set(IC[0], D + 0.21, IC[1]); add(bowl, pf);
  const emb = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.04, 32), M.ember); emb.position.set(IC[0], D + 0.42, IC[1]); add(emb, pf, false);
  for (let i = 0; i < 5; i++) { const a = i * 0.63 + rr(-0.1, 0.1); const lg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.75, 10), M.barkDark); lg.rotation.set(Math.PI / 2 - 0.25, a, 0, 'YXZ'); lg.position.set(IC[0], D + 0.5, IC[1]); add(lg, pf); }
  const flameTex = ctex(128, 256, (g, W, H) => { const gr = g.createRadialGradient(W / 2, H * 0.72, 2, W / 2, H * 0.62, H * 0.5); gr.addColorStop(0, 'rgba(255,250,220,1)'); gr.addColorStop(0.25, 'rgba(255,190,90,0.9)'); gr.addColorStop(0.6, 'rgba(255,90,20,0.35)'); gr.addColorStop(1, 'rgba(255,40,0,0)');
    g.fillStyle = gr; g.beginPath(); g.moveTo(W / 2, 0); g.bezierCurveTo(W * 0.95, H * 0.45, W * 0.95, H * 0.95, W / 2, H); g.bezierCurveTo(W * 0.05, H * 0.95, W * 0.05, H * 0.45, W / 2, 0); g.fill(); });
  const flames = []; for (let i = 0; i < 9; i++) { const f = new THREE.Sprite(new THREE.SpriteMaterial({ map: flameTex, color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, opacity: rr(0.55, 0.9) }));
    const [x, z] = polar(IC[0], IC[1], rr(0, 0.28), rr(0, 360)); f.position.set(x, D + 0.75, z); f.userData.b = rr(0, 6); f.userData.s = rr(0.3, 0.5); pf.add(f); flames.push(f); }
  const fl = new THREE.PointLight(0xff8a3a, 11, 15, 2); fl.position.set(IC[0], D + 1.1, IC[1]); pf.add(fl); fl.userData.base = 11;
  animFns.push((t) => { flames.forEach((f, i) => { const k = 0.8 + 0.3 * Math.sin(t * 9 + f.userData.b) + 0.15 * Math.sin(t * 23 + i), w = f.userData.s; f.scale.set(w, w * 2.1 * k, 1); f.position.y = D + 0.45 + w * 1.05 * k; }); fl.intensity = fl.userData.base * (0.85 + 0.2 * Math.sin(t * 13) + 0.1 * Math.sin(t * 31)) * (mode === 'day' ? 0.4 : 1); });
  // stepping stones: north door -> island, south walk -> island, west deck -> island
  const stoneM = std({ map: rep(T.concrete, 0.6), color: 0xd9d3c7, roughness: 0.85 });
  const stone = (x, z, r) => {   // pale, irregular natural stepping stone, rounded edges, sitting just proud of the water
    const pts = []; const n = 11, ph = rr(0, 6.283); for (let k = 0; k < n; k++) { const a = k / n * 6.283; const rk = r * (0.82 + 0.18 * Math.sin(a * 2 + ph) + rr(-0.06, 0.06)); pts.push(new THREE.Vector2(Math.cos(a) * rk, Math.sin(a) * rk * rr(0.78, 0.9))); }
    const g = new THREE.ExtrudeGeometry(new THREE.Shape(new THREE.SplineCurve([...pts, pts[0]]).getPoints(40)), { depth: 0.12, bevelEnabled: true, bevelThickness: 0.035, bevelSize: 0.04, bevelSegments: 3 });
    g.rotateX(-Math.PI / 2); const m = new THREE.Mesh(g, stoneM); m.position.set(x, wy - 0.06, z); m.rotation.y = rr(0, 6.283); add(m, pf); };
  const path = (from, to, n) => { for (let i = 1; i < n; i++) { const t = i / n; const nx = -(to[1] - from[1]), nz = to[0] - from[0], L = Math.hypot(nx, nz); const off = (i % 2 ? 0.28 : -0.28); stone(from[0] + (to[0] - from[0]) * t + nx / L * off, from[1] + (to[1] - from[1]) * t + nz / L * off, rr(0.34, 0.44)); } };
  path(Wx(-2.9, 5.2), [IC[0] + 2.2, IC[1] + 2.3], 9); path(Wx(-3.4, -5.6), [IC[0] + 2.2, IC[1] - 2.3], 9); path(Wx(-12.2, 0.9), [IC[0] - 2.9, IC[1] + 0.6], 4);
  // long timber bench against the outside of the travertine wall, with wall-washer uplights
  add(sweep(LC[0], LC[1], 8.0 * S + 0.05, 8.0 * S + 0.6, 168, 262, C(LV.L1 + 0.0), C(LV.L1 + 0.44), [M.oak, M.oak, M.oak], 90), pf);
  add(sweep(LC[0], LC[1], 8.0 * S + 0.05, 8.0 * S + 0.6, 168, 262, C(LV.L1 + 0.02), C(LV.L1 + 0.06), M.led, 90), pf, false);
  for (let a = 160; a <= 272; a += 8) { const [x, z] = polar(LC[0], LC[1], 8.0 * S + 0.8, a); const u = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.03, 12), M.downlight); u.position.set(x, LV.L1 + 0.015, z); pf.add(u); }
  // moss + Japanese maple islands in the water
  const maple = (x, z, s) => { const base = new THREE.Vector3(x, top, z); const t1 = new THREE.Vector3(x + rr(-0.3, 0.3), top + 1.1 * s, z + rr(-0.3, 0.3)); limb(base, t1, 0.09 * s, 0.07 * s, pf);
    for (let b = 0; b < 5; b++) { const a = b * 1.26 + rr(-0.3, 0.3); const e = new THREE.Vector3(t1.x + Math.cos(a) * 1.2 * s, t1.y + rr(0.3, 0.9) * s, t1.z + Math.sin(a) * 1.2 * s); limb(t1, e, 0.05 * s, 0.02 * s, pf);
      const [wx, wz] = rotP(e.x, e.z); for (let i = 0; i < 60; i++) leafC(wx + rr(-0.7, 0.7) * s, e.y + rr(-0.2, 0.35) * s, wz + rr(-0.7, 0.7) * s, rr(0.07, 0.13) * s, rr(0.04, 0.08) * s, rr(0.0, 0.03), rr(0.7, 0.85), rr(0.32, 0.45)); } };
  // two small maple islands in open water: round moss mound, a tight stone kerb, a few boulders and low planting
  const ISLES = [[-15.5, 6.0, 1.05], [-15.5, -6.0, 1.05]];   // pavilion metres, clear of the pool edges, paths, rods and fire island
  const mossM = std({ map: rep(T.grass, 0.6), color: 0x5d7a3a, roughness: 1 });
  for (const [x, z, r] of ISLES) {
    add(sweep(x, z, r, r + 0.12, 0, 360, C(LV.L1), C(top + 0.03), [M.graniteT, M.graniteT, M.graniteT], 48), pf);          // stone kerb
    const mound = new THREE.Mesh(new THREE.SphereGeometry(r + 0.02, 40, 12, 0, Math.PI * 2, 0, Math.PI / 2), mossM); mound.scale.y = 0.16; mound.position.set(x, top - 0.02, z); add(mound, pf, false, true);
    for (let k = 0; k < 4; k++) { const a = rr(0, 6.283), rk = rr(0.45, 0.8) * r, b = new THREE.Mesh(new THREE.DodecahedronGeometry(rr(0.12, 0.22), 0), M.graniteT); b.scale.y = rr(0.5, 0.75); b.rotation.set(rr(0, 3), rr(0, 3), 0); b.position.set(x + Math.cos(a) * rk, top + 0.05, z + Math.sin(a) * rk); add(b, pf); }
    const [wx, wz] = rotP(x, z); for (let k = 0; k < 70; k++) { const a = rr(0, 6.283), rk = Math.sqrt(rnd()) * r * 0.9; leafC(wx + Math.cos(a) * rk, top + 0.1 + rr(0, 0.12), wz + Math.sin(a) * rk, rr(0.05, 0.09), rr(0.04, 0.07), rr(0.22, 0.3), rr(0.35, 0.55), rr(0.22, 0.32)); }   // low ferns and moss tufts
    maple(x, z, 1.0); }
  animFns.push((t) => { if (M.waterRipple) M.waterRipple.offset.set(t * 0.004, t * 0.0027); });
  // floating paper lanterns, bobbing gently on the pool
  { const lantM = new THREE.MeshStandardMaterial({ color: 0xfff0d8, emissive: 0xffb866, emissiveIntensity: 1.6, roughness: 0.9 }), lanterns = [];
    for (let i = 0, tries = 0; i < 22 && tries < 400; tries++) { const a = rr(75, 285) * D2R, r = rr(2.5, ro - 0.7), x = UC[0] + Math.cos(a) * r, z = UC[1] + Math.sin(a) * r;
      if (Math.hypot(x - LC[0], z - LC[1]) < ri + 0.7 || Math.hypot(x - IC[0], z - IC[1]) < IR + 0.7 || ISLES.some(([ix, iz, ir]) => Math.hypot(x - ix, z - iz) < ir + 0.6)) continue;
      const l = new THREE.Mesh(new THREE.SphereGeometry(rr(0.09, 0.14), 16, 10), lantM); l.scale.y = 0.75; l.position.set(x, wy + 0.06, z); l.userData.b = rr(0, 6); pf.add(l); lanterns.push(l); i++; }
    animFns.push((t) => lanterns.forEach(l => { l.position.y = wy + 0.06 + 0.012 * Math.sin(t * 1.3 + l.userData.b); })); }
  // supports: three 180 mm mirror-polished steel rods (reflect water + sky, read as almost nothing)
  for (const a of [118, 180, 242]) { const [x, z] = polar(UC[0], UC[1], 6.3 * S, a); const h = LV.C1 - wy;
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, h, 32), M.mirror); rod.position.set(x, wy + h / 2, z); add(rod, pf);
    add(sweep(x, z, 0.09, 0.26, 0, 360, C(wy - 0.05), C(wy + 0.01), M.mirror, 32), pf, false);     // flush stainless collar at water line
    add(sweep(x, z, 0.26, 0.3, 0, 360, C(wy - 0.03), C(wy - 0.01), M.led, 32), pf, false);           // underwater glow ring
    add(sweep(x, z, 0.09, 0.2, 0, 360, C(LV.C1 - 0.02), C(LV.C1), M.mirror, 32), pf, false); }        // recessed soffit collar
}

// ---- people: static, well-dressed visitors (Microsoft Rocketbox avatars, MIT licence), posed and baked offline ----
const NPCS = [];
const _npcGeo = {};
function npcLoad(name) {
  if (!_npcGeo[name]) _npcGeo[name] = new Promise((res, rej) => { const base = G('YY_ASSETS'); if (!_gltf || !base) return rej('no loader'); _gltf.load(base + 'people/' + name + '.glb', (g) => res(g.scene), undefined, rej); });
  return _npcGeo[name];
}
const _npcTL = new THREE.TextureLoader(), _npcTex = {};
const npcTex = (file, srgb) => { if (!_npcTex[file]) { const t = _npcTL.load(G('YY_ASSETS') + 'people/' + file + '.webp'); t.flipY = true; t.anisotropy = 4; if (srgb) t.colorSpace = THREE.SRGBColorSpace; _npcTex[file] = t; } return _npcTex[file]; };
function npcMaterial(matName) {
  if (/_opacity$/.test(matName)) return new THREE.MeshStandardMaterial({ map: npcTex(matName + '_color', true), alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.8 });
  if (/_glasses$/.test(matName)) return new THREE.MeshPhysicalMaterial({ map: npcTex(matName + '_opacity_color', true), transparent: true, depthWrite: false, roughness: 0.1, metalness: 0.3 });
  return new THREE.MeshStandardMaterial({ map: npcTex(matName + '_color', true), normalMap: npcTex(matName + '_normal', false), roughness: /_head$/.test(matName) ? 0.55 : 0.75 });
}
// place a person at (x, y, z) looking toward (fx, fz); parent is the pavilion group or the world
function npc(name, x, y, z, fx, fz, parent) {
  const turn = rr(-0.08, 0.08);
  npcLoad(name).then((src) => {
    const m = src.clone(true);   // body, head and hair/lashes are separate primitives sharing the source geometry
    m.traverse(o => { if (o.isMesh) { o.material = npcMaterial(o.material.name); o.castShadow = true; o.receiveShadow = true; } });
    m.position.set(x, y, z); m.rotation.y = Math.atan2(fx - x, fz - z) + turn; m.userData.npc = name;
    m.visible = NPCS.visible !== false; parent.add(m); NPCS.push(m);
  }).catch(e => console.warn('npc', name, e));
}
const npcO = (name, xo, y, zo, fxo, fzo) => { const [x, z] = Wx(xo, zo), [fx, fz] = Wx(fxo, fzo); npc(name, x, y, z, fx, fz, pf); };
// atrium: at the coffee bar, a pair chatting by the lounges, one by the cafe tables
{ const [bx, bz] = Wx(-0.6, 3.0), [sx, sz] = polar(bx, bz, 3.35, 300 * 1); npc('Business_Male_02', sx, LV.L1, sz, bx, bz, pf); }
npcO('Business_Female_02', 4.1, LV.L1, -6.4, 4.5, -5.9); npcO('Business_Male_05', 4.6, LV.L1, -5.8, 4.1, -6.4);
npcO('Business_Female_03', 9.0, LV.L1, -1.2, 9.6, -3.4);
// upper gallery: looking at the paintings on the curved wall
{ const [cx, cz] = Wx(-5, 0); for (const [name, ad, r] of [['Business_Female_01', 150, 9.6], ['Business_Male_01', 205, 9.8], ['Business_Female_02', 120, 10.0]]) { const [x, z] = polar(cx, cz, r, ad), [fx, fz] = polar(cx, cz, 13, ad); npc(name, x, LV.L2, z, fx, fz, pf); } }
// fire lounge: someone standing by the fire on the island deck
{ const [ix, iz] = Wx(-8.3, 0), [x, z] = polar(ix, iz, 2.5, 150); npc('Business_Male_01', x, LV.L1 + 0.42, z, ix, iz, pf); }
// Starry Night room: two visitors taking it in
for (const [name, ad, r] of [['Business_Female_03', 300, 15.5], ['Business_Male_02', 140, 14.5]]) { const [x, z] = polar(0, 0, r, ad), [fx, fz] = polar(0, 0, 20.4, ad + 6); npc(name, x, LV.L0, z, fx, fz, furnish); }
// plaza: a couple by the grand stair
npc('Business_Female_01', 29.5, 0, 10.2, 30.3, 9.6, furnish); npc('Business_Male_05', 30.3, 0, 9.6, 29.5, 10.2, furnish);
CUR = furnish;

// =============== LANDSCAPE: plaza, avenue, gardens ===============
const PL = 40;
// lawn without visible tiling: the grass texture is sampled at two unrelated scales (one rotated) and blended,
// then modulated by two layers of large, slow noise for lighter / darker / drier patches
T.macro = ctex(256, 256, (g, W, H) => { const im = g.createImageData(W, H), d = im.data; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const v = fbm(x / W * P, y / H * P, 5) * 255, i = (y * W + x) * 4; d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255; } g.putImageData(im, 0, 0); }, false);
M.lawn = std({ map: rep(T.grass, 1), roughness: 1.0 });
M.lawn.onBeforeCompile = (sh) => {
  sh.uniforms.macroMap = { value: T.macro };
  sh.fragmentShader = 'uniform sampler2D macroMap;\n' + sh.fragmentShader.replace('#include <map_fragment>', `
  #ifdef USE_MAP
    vec2 wuv = vMapUv * 2000.0;                                   // metres across the lawn
    vec2 r = vec2(0.866 * wuv.x - 0.5 * wuv.y, 0.5 * wuv.x + 0.866 * wuv.y);
    vec4 tex = mix(texture2D(map, wuv / 4.7), texture2D(map, r / 11.3 + 0.37), 0.5);
    float m1 = texture2D(macroMap, wuv / 170.0).r, m2 = texture2D(macroMap, wuv / 41.0 + 0.5).r;
    float v = (m1 - 0.5) * 0.9 + (m2 - 0.5) * 0.45;
    tex.rgb *= 1.0 + v * 0.6;
    tex.rgb = mix(tex.rgb, tex.rgb * vec3(1.2, 1.06, 0.7), smoothstep(0.08, 0.32, v));   // drier, straw-coloured patches
    diffuseColor *= tex;
  #endif`);
};
{ const g = new THREE.PlaneGeometry(2000, 2000); g.rotateX(-Math.PI / 2); const m = new THREE.Mesh(g, M.lawn); m.position.y = -0.1; add(m, land, false, true); }
{ const g = new THREE.CircleGeometry(PL, 180); g.rotateX(-Math.PI / 2); const m = new THREE.Mesh(g, M.paver.clone()); m.material.map = rep(T.paver, PL / 3); m.position.y = 0.0; add(m, land, false, true);
  add(sweep(0, 0, PL, PL + 0.45, 0, 360, C(-0.03), C(0.1), M.limeU, 240), land, false); }
const AZ = 0;
{ const L = 160, x0 = PL - 2 + L / 2; const g = new THREE.PlaneGeometry(L, 18); g.rotateX(-Math.PI / 2); const m = new THREE.Mesh(g, M.paver.clone()); m.material.map = rep(T.paver, L / 6, 3); m.position.set(x0, 0.035, AZ); add(m, land, false, true);
  // tree beds: bark-chip mulch at true scale (texture per 1.2 m, not stretched over 160 m), granite edging, low ground cover
  T.chips = pixTex(256, (u, v) => { let c = 0, best = 9; for (let k = 0; k < 3; k++) { const q = nz(u * 48 + k * 17, v * 48 + k * 31); if (q > 0.62) { c = k + 1; best = q; } }
    const n = fbm(u * P, v * P, 4), tone = c === 1 ? [118, 82, 52] : c === 2 ? [92, 62, 40] : c === 3 ? [140, 100, 64] : [62, 44, 32]; const k2 = 0.8 + n * 0.4; return [tone[0] * k2, tone[1] * k2, tone[2] * k2]; });
  const bedM = std({ map: rep(T.chips, L / 1.2, 3.2 / 1.2), roughness: 1 }), edgeM = std({ map: rep(T.granite, 30, 1), color: 0x77767a, roughness: 0.5 });
  // each bed starts exactly at the plaza's outer kerb, its end curved to follow the circle
  const RK = PL + 0.5, xEnd = x0 + L / 2, xs = (zz) => Math.sqrt(RK * RK - zz * zz);
  bedM.map = rep(T.chips, 1 / 1.2, 1 / 1.2);
  [AZ - 10.6, AZ + 10.6].forEach(z => { const zA = z - 1.6, zB = z + 1.6, pts = [];
    for (let q = 0; q <= 16; q++) { const zz = zA + (zB - zA) * q / 16; pts.push(new THREE.Vector2(xs(zz), -zz)); }
    pts.push(new THREE.Vector2(xEnd, -zB), new THREE.Vector2(xEnd, -zA));
    const bg = new THREE.ShapeGeometry(new THREE.Shape(pts)); bg.rotateX(-Math.PI / 2); const b0 = new THREE.Mesh(bg, bedM); b0.position.y = 0.04; b0.receiveShadow = true; land.add(b0);
    for (const ez of [zA - 0.02, zB + 0.02]) { const x1 = xs(ez), e = rbox(xEnd - x1, 0.1, 0.08, 0.01, edgeM); e.position.set((x1 + xEnd) / 2, 0.05, ez); e.receiveShadow = true; land.add(e); }
    add(sweep(0, 0, RK - 0.04, RK + 0.04, Math.asin((zA - 0.06) / RK) / D2R, Math.asin((zB + 0.06) / RK) / D2R, C(0), C(0.1), edgeM, 24), land, false);   // curved edging along the plaza kerb
    for (let k = 0; k < L * 9; k++) { const zz = z + rr(-1.45, 1.45), xx = rr(xs(zz) + 0.2, xEnd - 0.1); if (rnd() < 0.82) leafC(xx, 0.07 + rr(0, 0.06), zz, rr(0.06, 0.1), rr(0.03, 0.05), rr(0.25, 0.32), rr(0.35, 0.55), rr(0.18, 0.28));
      else blossomC(xx, 0.1, zz, rr(0.03, 0.05), rr(0.02, 0.04), rr(0.93, 0.97), 0.5, 0.86); } });
  // canal: mirror water (real reflections of trees, pavilion and sky) under a faint ripple sheen, stone coping, arcing jets
  const CL = L - 16, cxm = x0 + 8;
  const copeM = std({ map: rep(T.stairStone, 50, 0.4), color: 0xf1ece3, roughness: 0.55 });   // pale honed stone close to the paving
  for (const ex of [cxm - CL / 2 - 0.15, cxm + CL / 2 + 0.15]) { const ce = rbox(0.3, 0.16, 2.9, 0.02, copeM); ce.position.set(ex, 0.08, AZ); ce.receiveShadow = ce.castShadow = true; land.add(ce); }   // end copings close the canal
  [AZ - 1.3, AZ + 1.3].forEach(z => { const c0 = rbox(CL, 0.16, 0.3, 0.02, copeM); c0.position.set(cxm, 0.08, z); c0.receiveShadow = c0.castShadow = true; land.add(c0);
    box(CL, 0.006, 0.02, M.brass, cxm, 0.163, z, land, false);
  });
  if (G('Water')) { const wn = M.water.normalMap.clone(); wn.wrapS = wn.wrapT = THREE.RepeatWrapping; wn.repeat.set(1, 1); wn.needsUpdate = true;
    const canal = new Water(new THREE.PlaneGeometry(CL, 2.38), { textureWidth: 1024, textureHeight: 512, waterNormals: wn, sunDirection: new THREE.Vector3(0.5, 0.7, 0.3).normalize(), sunColor: 0xfff2dc, waterColor: 0x0d2a2f, distortionScale: 0.9, fog: true });
    canal.material.uniforms.size.value = 3.5; canal.rotation.x = -Math.PI / 2; canal.position.set(cxm, 0.045, AZ); land.add(canal);
    animFns.push((t) => { canal.material.uniforms.time.value = t * 0.45; canal.material.uniforms.sunDirection.value.copy(sun.position).normalize(); canal.material.uniforms.sunColor.value.copy(sun.color).multiplyScalar(Math.min(1, sun.intensity / 3)); }); }
  { const sheen = new THREE.Mesh(new THREE.PlaneGeometry(CL, 2.38), new THREE.MeshPhysicalMaterial({ color: 0x0a1418, transparent: true, opacity: 0.28, roughness: 0.08, clearcoat: 1, normalMap: M.water.normalMap, normalScale: new THREE.Vector2(0.5, 0.5), depthWrite: false }));
    sheen.rotation.x = -Math.PI / 2; sheen.position.set(cxm, 0.05, AZ); if (!G('Water')) land.add(sheen); }
  { // floating lily-pad clusters with a few white blooms along the canal
    const padM = std({ color: 0x3d6a2e, roughness: 0.6, side: THREE.DoubleSide }), bloomM = std({ color: 0xfbf3f0, emissive: 0xffe6ee, emissiveIntensity: 0.15, roughness: 0.6 });
    for (let xx = cxm - CL / 2 + 10; xx <= cxm + CL / 2 - 10; xx += rr(11, 17)) { const zc = AZ + rr(-0.7, 0.7);
      for (let k = 0; k < 5; k++) { const r0 = rr(0.14, 0.26), pad = new THREE.Mesh(new THREE.CircleGeometry(r0, 20, 0.35, 5.9), padM); pad.rotation.set(-Math.PI / 2, 0, rr(0, 6.283)); pad.position.set(xx + rr(-0.6, 0.6), 0.056, Math.max(AZ - 1.0, Math.min(AZ + 1.0, zc + rr(-0.35, 0.35)))); land.add(pad); }
      if (rnd() < 0.7) { const bl = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 6, 0, 6.283, 0, 1.3), bloomM); bl.position.set(xx, 0.065, zc); land.add(bl); } } }
  { // fountain jets as streams of droplets: each particle rides its jet's parabola (with a little spread), then a short splash at landing
    const jets = [];
    for (let xx = cxm - CL / 2 + 6; xx <= cxm + CL / 2 - 6; xx += 9) for (const sg of [-1, 1]) jets.push([xx, sg]);
    const PER = 260, SPL = 24, N = jets.length * (PER + SPL), pos = new Float32Array(N * 3), seed = new Float32Array(N * 4);
    let k = 0;
    for (let j = 0; j < jets.length; j++) { const [xx, sg] = jets[j];
      for (let q = 0; q < PER + SPL; q++, k++) { seed[k * 4] = xx; seed[k * 4 + 1] = sg; seed[k * 4 + 2] = q < PER ? q / PER : -(q - PER + 1) / SPL; seed[k * 4 + 3] = rnd(); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('seed', new THREE.BufferAttribute(seed, 4));
    const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, toneMapped: false, uniforms: { t: projU.t, az: { value: AZ } },
      vertexShader: `attribute vec4 seed; uniform float t, az; varying float vA;
        void main(){ float xx = seed.x, sg = seed.y, ph = seed.z, rn = seed.w; vec3 p;
          if (ph >= 0.0) { float s = fract(ph + t * 0.95);                       // position along the arc, 0 = nozzle, 1 = landing
            vec3 a = vec3(xx, 0.16, az + sg * 1.17), b = vec3(xx + 0.8, 0.06, az + sg * 0.12);
            float hj = 0.9 + 0.3 * fract(sin(xx * 12.9 + sg) * 43758.5); p = mix(a, b, s); p.y = mix(a.y, b.y, s) + 4.0 * hj * s * (1.0 - s);
            p += (vec3(fract(rn * 13.7), fract(rn * 7.3), fract(rn * 3.1)) - 0.5) * (0.008 + 0.06 * s * s);
            vA = 0.28 + 0.22 * (1.0 - s);
            gl_PointSize = (1.3 + 0.9 * (1.0 - s)); }
          else { float s = fract(-ph + t * 1.3 + rn), ang = rn * 6.283;          // splash droplets hopping up from the landing point
            p = vec3(xx + 0.8 + cos(ang) * 0.18 * s, 0.06 + 0.22 * s * (1.0 - s) * 4.0 * (0.4 + rn * 0.6), az + sg * 0.12 + sin(ang) * 0.18 * s);
            vA = 0.6 * (1.0 - s); gl_PointSize = 1.8; }
          vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_PointSize *= clamp(14.0 / -mv.z, 0.6, 6.0); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `varying float vA; void main(){ vec2 d = gl_PointCoord - 0.5; float a = smoothstep(0.5, 0.15, length(d)); gl_FragColor = vec4(vec3(0.86, 0.94, 1.0), a * vA); }` });
    const pts = new THREE.Points(g, mat); pts.frustumCulled = false; land.add(pts);
    const coreM = new THREE.MeshPhysicalMaterial({ color: 0xeaf6ff, transparent: true, opacity: 0.22, roughness: 0.05, depthWrite: false });
    for (const [xx, sg] of jets) { const hj = 0.9 + 0.3 * ((Math.sin(xx * 12.9 + sg) * 43758.5) % 1 + 1) % 1, a = new THREE.Vector3(xx, 0.16, AZ + sg * 1.17), b = new THREE.Vector3(xx + 0.8, 0.06, AZ + sg * 0.12);
      const pts3 = []; for (let q = 0; q <= 24; q++) { const t0 = q / 24; const v = a.clone().lerp(b, t0); v.y += 4 * hj * t0 * (1 - t0); pts3.push(v); }
      land.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts3), 40, 0.007, 6), coreM)); }
    // a soft ring of ripples where each jet lands
    const ringM = new THREE.MeshBasicMaterial({ color: 0xdfefff, transparent: true, opacity: 0.25, depthWrite: false }), rings = [];
    for (const [xx, sg] of jets) { const r0 = new THREE.Mesh(new THREE.RingGeometry(0.06, 0.075, 32), ringM.clone()); r0.rotation.x = -Math.PI / 2; r0.position.set(xx + 0.8, 0.057, AZ + sg * 0.12); r0.userData.ph = rnd(); land.add(r0); rings.push(r0); }
    animFns.push((t) => rings.forEach(r => { const k2 = (t * 0.9 + r.userData.ph) % 1; r.scale.setScalar(1 + k2 * 3.5); r.material.opacity = 0.25 * (1 - k2); })); } }
{ const g = new THREE.PlaneGeometry(6, 120); g.rotateX(-Math.PI / 2); const m = new THREE.Mesh(g, M.paver.clone()); m.material.map = rep(T.paver, 2, 40); m.position.set(0, 0.035, PL - 1 + 60); add(m, land, false, true); }
[[18.5, 84], [96, 170], [190, 341.5]].forEach(([a0, a1]) => { add(sweep(0, 0, PL + 1.35, PL + 2.35, a0, a1, C(0), C(0.8), std({ color: 0x1e2e18, roughness: 1 })), land);
  const n = Math.round((a1 - a0) * D2R * (PL + 1.85) * 55);
  for (let k = 0; k < n; k++) { const ad = rr(a0, a1), side = rnd(), r = side < 0.34 ? PL + 1.3 + rr(-0.04, 0.04) : side < 0.68 ? PL + 2.4 + rr(-0.04, 0.04) : rr(PL + 1.35, PL + 2.35), y = side < 0.68 ? rr(0.05, 0.86) : 0.85 + rr(-0.03, 0.04);
    const [x, z] = polar(0, 0, r, ad); leafC(x, y, z, rr(0.07, 0.11), rr(0.05, 0.08), rr(0.25, 0.31), rr(0.35, 0.52), rr(0.18, 0.27)); } });
// yin-yang zen garden (west)
{ const cx = -64, cz = 0, R = 14;
  const yang = shapeOf([...arc(cx, cz, R, 90, 270, 90), ...arc(cx, cz - R / 2, R / 2, 270, 90).slice(1), ...arc(cx, cz + R / 2, R / 2, -90, 90).slice(1)]);
  const yin = shapeOf([...arc(cx, cz, R, 90, -90, 90), ...arc(cx, cz - R / 2, R / 2, 270, 90).slice(1), ...arc(cx, cz + R / 2, R / 2, -90, 90).slice(1)]);
  flat(yang, 0.03, M.gravW, land); flat(yin, 0.03, M.gravB, land);
  add(sweep(cx, cz, R, R + 0.4, 0, 360, C(0), C(0.3), M.limeU, 200), land);
  // the two dots are statues holding umbrellas; seen from above, each canopy reads as the dot:
  // black half -> bronze boy under a pure-white umbrella; white half -> white-marble girl under a pure-black umbrella
  const umbrellaStatue = (name, hand, x, z, finish, canopy) => {
    const H = 2.3, k = H / 1.43, [hx, hy, hz] = hand.map(v => v * k), top = hy + 0.95, CR = 1.3;
    const g = new THREE.Group(); g.position.set(x, 0.03, z); g.rotation.y = Math.PI / 2; land.add(g);   // facing the pavilion
    const body = (nm) => finish === 'bronze'
      ? new THREE.MeshPhysicalMaterial({ color: 0x5e4630, metalness: 0.85, roughness: 0.38, clearcoat: 0.2, normalMap: npcTex(nm, false) })
      : new THREE.MeshPhysicalMaterial({ color: 0xece8df, roughness: 0.5, clearcoat: 0.05, sheen: 0.3, sheenColor: new THREE.Color(0xfff6ea), normalMap: npcTex(nm, false) });
    npcLoad(name).then((src) => { const m = src.clone(true); m.traverse(o => { if (o.isMesh) { o.material = body(o.material.name + '_normal'); o.castShadow = o.receiveShadow = true; } }); m.scale.setScalar(k); g.add(m); }).catch(e => console.warn('statue', name, e));
    const shaftM = new THREE.MeshPhysicalMaterial({ color: finish === 'bronze' ? 0x4a3626 : 0x2a2a2c, metalness: 0.9, roughness: 0.35 });
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, top - hy + 0.25, 12), shaftM); shaft.position.set(hx, (top + hy - 0.25) / 2, hz); g.add(shaft);
    const hook = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.016, 8, 24, Math.PI), shaftM); hook.position.set(hx + 0.07 * Math.sign(-hx || 1), hy - 0.25, hz); hook.rotation.z = Math.PI; g.add(hook);
    // eight-panel canopy whose panels sag slightly between the ribs, like real umbrella fabric
    const domeG = new THREE.SphereGeometry(CR, 8, 10, Math.PI / 8, Math.PI * 2, 0, Math.PI * 0.46);
    { const pa = domeG.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < pa.count; i++) { v.fromBufferAttribute(pa, i); const a = Math.atan2(v.z, v.x), r0 = Math.hypot(v.x, v.z), sag = 1 - 0.06 * Math.pow(Math.abs(Math.cos(a * 4)), 0.5) * (r0 / CR); pa.setXYZ(i, v.x * sag, v.y, v.z * sag); } domeG.computeVertexNormals(); }
    const topM = canopy === 'white'
      ? new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.55, roughness: 0.55, flatShading: true })
      : new THREE.MeshStandardMaterial({ color: 0x050505, roughness: 0.9, metalness: 0, envMapIntensity: 0.2, flatShading: true });
    const underM = new THREE.MeshPhysicalMaterial({ color: canopy === 'white' ? 0x5e4630 : 0x141414, metalness: canopy === 'white' ? 0.85 : 0.2, roughness: 0.45, side: THREE.BackSide });
    for (const mt of [topM, underM]) { const c = new THREE.Mesh(domeG, mt); c.scale.y = 0.62; c.position.set(hx, top - CR * 0.62 + 0.02, hz); c.castShadow = true; g.add(c); }
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.03, 12, 8), topM); tip.position.set(hx, top + 0.04, hz); g.add(tip);
  };
  umbrellaStatue('Male_Child_01', [-0.201, 1.274, 0.112], cx, cz - R / 2, 'bronze', 'white');
  umbrellaStatue('Female_Child_01', [0.167, 1.283, 0.138], cx, cz + R / 2, 'marble', 'black');
  const pg = new THREE.PlaneGeometry(12, 3.5); pg.rotateX(-Math.PI / 2); const pm = new THREE.Mesh(pg, M.paver); pm.position.set(-45, 0.035, 0); add(pm, land, false, true); }
// plaza sculptures
[[45, 'Penelope', 2.3, 0.9], [135, 'ShepherdBoy', 1.6, 1.1], [225, 'Gutenberg', 2.1, 1.1], [315, 'Hermes', 2.4, 0.9]].forEach(([a, n, h, ph]) => { const [x, z] = polar(0, 0, 32, a); statue(x, 0, z, n, h, ph, 'bronze', x * 2, z * 2, CUR, M.graniteT); });
// planting
for (let x = PL + 6; x <= PL + 150; x += 10) { tree(x, 0, AZ - 10.6, rr(1.0, 1.15)); tree(x, 0, AZ + 10.6, rr(1.0, 1.15)); }
for (let z = PL + 6; z <= PL + 110; z += 9) { tree(-6, 0, z, rr(0.9, 1.05)); tree(6, 0, z, rr(0.9, 1.05)); }
for (let i = 0; i < 120; i++) { const a = rnd() * 6.283, r = rr(PL + 8, 170); const x = r * Math.cos(a), z = r * Math.sin(a);
  if (Math.abs(z - AZ) < 16 && x > 30) continue; if (Math.abs(x) < 11 && z > 30) continue; if (Math.hypot(x + 64, z) < 19) continue; if (Math.abs(z) < 5 && x < -38 && x > -52) continue;
  if (rnd() < 0.35) conifer(x, z, rr(0.9, 1.3)); else tree(x, 0, z, rr(0.9, 1.35)); }
for (let a = 0; a < 360; a += 3.4) { if (a < 21 || a > 339 || (a > 84 && a < 96) || (a > 172 && a < 188)) continue; /* keep the avenue + stair approach clear */ const [x, z] = polar(0, 0, PL + 4.0 + rr(-0.4, 0.4), a + rr(-0.8, 0.8)); const az = ((a / 3.4) | 0) % 3 !== 0; const R0 = rr(0.55, 0.8);
  for (let j = 0; j < 14; j++) { const u = rnd() * 6.283, rad = R0 * Math.sqrt(rnd()); if (az) leafC(x + Math.cos(u) * rad, rr(0.25, 0.6), z + Math.sin(u) * rad, rr(0.22, 0.32), rr(0.18, 0.26), rr(0.9, 0.97), rr(0.55, 0.75), rr(0.55, 0.7)); else leafC(x + Math.cos(u) * rad * 0.7, rr(0.3, 0.65), z + Math.sin(u) * rad * 0.7, rr(0.25, 0.35), rr(0.22, 0.3), 0.3, 0.38, rr(0.16, 0.22)); } }
leafIM.instanceMatrix.needsUpdate = true; if (leafIM.instanceColor) leafIM.instanceColor.needsUpdate = true; blossomIM.instanceMatrix.needsUpdate = true; if (blossomIM.instanceColor) blossomIM.instanceColor.needsUpdate = true;
const lampLights = [];
function lamp(x, z) {   // slim tapered pole, thin disc luminaire glowing underneath, brass base plate
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.05, 4.4, 16), M.blackMetal); pole.position.set(x, 2.2, z); pole.castShadow = true; land.add(pole);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.04, 24), M.brass); base.position.set(x, 0.02, z); land.add(base);
  const head = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.27, 0.05, 40), M.blackMetal); head.position.set(x, 4.43, z); head.castShadow = true; land.add(head);
  const glow = new THREE.Mesh(new THREE.CircleGeometry(0.22, 40), M.lampGlow); glow.rotation.x = Math.PI / 2; glow.position.set(x, 4.403, z); land.add(glow);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.03, 16), M.brass); cap.position.set(x, 4.47, z); land.add(cap); }
for (let x = PL + 6; x <= PL + 150; x += 18) { lamp(x, AZ - 6.5); lamp(x, AZ + 6.5); }
for (let a = 0; a < 360; a += 22.5) { if (a === 0 || a === 90 || a === 180) continue; const [x, z] = polar(0, 0, PL - 2.5, a); lamp(x, z); }
[[-9, 33, 0], [9, 33, 0], [-32, 15, 1.1], [-31, -15, 2.0], [14, -33, 3.1], [-14, -33, 3.1], [33, -13, 1.9], [33, 13, 1.2]].forEach(([x, z, r]) => bench(x, 0, z, r, 3));
for (let x = PL + 14; x <= PL + 140; x += 18) { bench(x, 0, AZ - 5.0, 0, 2.6); bench(x + 9, 0, AZ + 5.0, 0, 2.6); }
{ const av = [['MarblePlayer', 1.0, 0.95], ['BootlegEve', 1.7, 0.6], ['Athena', 1.9, 0.6], ['ShepherdBoy', 1.4, 0.9], ['Nymph', 1.25, 0.8], ['Hermes', 1.9, 0.6], ['Plato', 0.75, 1.2], ['Penelope', 1.9, 0.7]]; let i = 0;
  for (let x = PL + 23; x <= PL + 140; x += 36) { for (const [sx, sz] of [[x, AZ - 3.2], [x + 18, AZ + 3.2]]) { const [n, h, ph] = av[i++ % av.length]; statue(sx, 0, sz, n, h, ph, 'marble', sx, AZ, CUR, M.trav); } } }
{ const sg = ctex(1024, 256, (g, w, h) => { g.fillStyle = '#18191b'; g.fillRect(0, 0, w, h); g.fillStyle = '#efebe3'; g.font = '300 92px Helvetica, Arial, sans-serif'; g.textBaseline = 'middle'; g.fillText('YIN  YANG', 60, 110); g.font = '400 38px Helvetica, Arial, sans-serif'; g.fillStyle = '#b9b2a4'; g.fillText('GALLERY  ·  AVENUE OF ART', 64, 190); const cx = 900, cy = 128; g.fillStyle = '#efebe3'; g.beginPath(); g.arc(cx, cy, 70, 0, 7); g.fill(); g.fillStyle = '#18191b'; g.beginPath(); g.arc(cx, cy, 70, -Math.PI / 2, Math.PI / 2); g.fill(); g.beginPath(); g.arc(cx, cy - 35, 35, 0, 7); g.fill(); g.fillStyle = '#efebe3'; g.beginPath(); g.arc(cx, cy + 35, 35, 0, 7); g.fill(); g.fillStyle = '#18191b'; g.beginPath(); g.arc(cx, cy + 35, 10, 0, 7); g.fill(); g.fillStyle = '#efebe3'; g.beginPath(); g.arc(cx, cy - 35, 10, 0, 7); g.fill(); });
  const mx = PL + 6, mz = AZ + 13.5; box(0.4, 1.8, 6.4, M.blackGloss, mx, 0.9, mz, land); const face = new THREE.Mesh(new THREE.PlaneGeometry(6.0, 1.5), new THREE.MeshStandardMaterial({ map: sg, roughness: 0.4 })); face.position.set(mx + 0.21, 0.9, mz); face.rotation.y = Math.PI / 2; land.add(face); }

// =============== LIGHT & MOOD ===============
const sun = new THREE.DirectionalLight(0xffffff, 3);
sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096);
Object.assign(sun.shadow.camera, { left: -60, right: 60, top: 60, bottom: -60, near: 1, far: 400 });
sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.04;
scene.add(sun); scene.add(sun.target);
const hemi = new THREE.HemisphereLight(0xdfe8f2, 0x6b6450, 0.5); scene.add(hemi);
scene.fog = new THREE.Fog(0xdde5ea, 180, 980);

let mode = 'day';
const MOODS = {
  day: { photo: 'kiara_5_noon', yaw: 105, tint: [1, 1, 1], expo: 1.0, top: 0x2f74d0, mid: 0x9cc6ec, hz: 0xeef4f6, bot: 0xc9ccc4, cl: 0xffffff, cs: 0xaebccc, ca: 0.42, sunC: 0xfff3e2, sunI: 3.4, sunP: [42, 117, -84], hemi: 0.55, fog: 0xdfe9f0, exp: 1.0, envI: 0.9, inter: 0.25, led: 0.4, lamp: 0.2, proj: 0.9, bloom: 0.15 },
  dusk: { photo: 'kiara_8_sunset', yaw: 180, tint: [1, 1, 1], expo: 1.0, top: 0x2a3f8a, mid: 0xee8f78, hz: 0xffc47e, bot: 0x5a4048, cl: 0xffc58e, cs: 0x8f5c80, ca: 0.5, sunC: 0xffb36b, sunI: 2.6, sunP: [-110, 31, -98], hemi: 0.42, fog: 0xeab08e, exp: 1.08, envI: 0.75, inter: 0.8, led: 3.0, lamp: 3.0, proj: 1.25, bloom: 0.45 },
  night: { photo: 'kiara_9_dusk', yaw: 180, tint: [0.13, 0.17, 0.32], expo: 1.0, lift: 0.004, top: 0x050a1a, mid: 0x18275a, hz: 0x3a4a80, bot: 0x0c0d12, cl: 0x4a5788, cs: 0x10162e, ca: 0.32, sunC: 0x8fa6ff, sunI: 0.45, sunP: [-60, 90, 50], hemi: 0.12, fog: 0x1a2244, exp: 1.08, envI: 0.3, inter: 0.85, led: 3.2, lamp: 4.0, proj: 1.4, bloom: 0.42 },
};
function setMood(m) {
  mode = m; const o = MOODS[m]; skyU.stars.value = m === 'night' ? 1.4 : 0;
  skyU.top.value.set(o.top); skyU.mid.value.set(o.mid); skyU.bot.value.set(o.bot); skyU.hz.value.set(o.hz); skyU.cl.value.set(o.cl); skyU.cs.value.set(o.cs); skyU.ca.value = o.ca;  skyU.sunCol.value.set(o.sunC).multiplyScalar(m === 'night' ? 0.15 : 1); skyU.sunDir.value.set(...o.sunP).normalize();
  sun.color.set(o.sunC); sun.intensity = o.sunI; sun.position.set(...o.sunP); hemi.intensity = o.hemi; scene.fog.color.set(o.fog);
  renderer.toneMappingExposure = o.exp; scene.environmentIntensity = o.envI;
  interiorLights.forEach(l => l.intensity = l.userData.base * o.inter);
  projU.k.value = o.proj; applyLights();
  if (bloom) bloom.strength = o.bloom;
  rebuildEnv();
  skyDome.material = skyMat;   // drawn sky with clouds (no mountain panorama)
}
// ---------- light colour control (accent LEDs, ramp & stair 'runway', interior, lamps) ----------
const LIGHTS = { accent: { c: '#ffc27a', k: 0.6 }, runway: { c: '#ffc27a', k: 0.6 }, interior: { c: '#ffd9ad', k: 2.0 }, lamps: { c: '#ffd9a0', k: 0.7 }, cycle: false };   // defaults (from the owner's chosen settings): accent 0.6, ramp 0.6, interior 2.0 (max), lamps 0.7
const PRESETS = { Warm: ['#ffc27a', '#ffc27a', '#ffd9ad', '#ffd9a0'], White: ['#f4f6ff', '#f4f6ff', '#fff6ea', '#fff1dc'], Sakura: ['#ff8fb8', '#ff6fa8', '#ffd3e2', '#ffc0d6'], Ice: ['#7fc8ff', '#4da6ff', '#dcecff', '#bfe0ff'], Emerald: ['#4dffb0', '#2ee6a0', '#e6fff3', '#bfffe2'], Gold: ['#ffb02e', '#ff9a1f', '#ffe0a3', '#ffcf7a'] };
function applyLights() { const o = MOODS[mode];
  const set = (m, key, base) => { m.emissive.set(LIGHTS[key].c); m.color.set(LIGHTS[key].c).lerp(new THREE.Color(0xffffff), 0.6); m.emissiveIntensity = base * LIGHTS[key].k; };
  set(M.led, 'accent', o.led); set(M.rampLed, 'runway', o.led); set(M.stepLed, 'runway', o.led * 0.35);
  set(M.downlight, 'interior', Math.min(3, o.led * 0.7)); set(M.lampGlow, 'lamps', o.lamp);
  interiorLights.forEach(l => { if (!l.userData.keep) l.color.set(LIGHTS.interior.c); l.intensity = l.userData.base * o.inter * (l.userData.keep ? 1 : LIGHTS.interior.k); }); }
setMood('day');

// optional real assets (HDRI environment + normal maps) when served alongside the page
const BASE = G('YY_ASSETS');
if (BASE) {
  if (G('EXRLoader')) { const L = new EXRLoader(); const load = (name, key) => import(BASE + name + '.exr.js').then((m) => { const bin = atob(m.default); const buf = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
    const d = L.parse(buf.buffer); const t = new THREE.DataTexture(d.data, d.width, d.height, d.format, d.type); t.colorSpace = THREE.LinearSRGBColorSpace; t.minFilter = t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; t.flipY = false; t.needsUpdate = true;
    t.mapping = THREE.EquirectangularReflectionMapping; hdrEnv[key] = pmrem.fromEquirectangular(t).texture; if (mode === key) rebuildEnv(); }).catch((e) => console.warn('hdr', e)); load('park', 'day'); load('sunset', 'dusk'); load('night', 'night'); }
  const tl = new THREE.TextureLoader();
  const nrm = (file, mats, rpt, sc = 0.6) => tl.load(BASE + file, (t) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; mats.forEach(([m, r]) => { const n = t.clone(); n.repeat.set(r, r); n.needsUpdate = true; m.normalMap = n; m.normalScale.set(sc, sc); m.needsUpdate = true; }); });
  nrm('n_0021.webp', [[M.plaster, 1], [M.roof, 0.3], [M.corian, 1]], 1, 0.25);
  nrm('n_0000.webp', [[M.trav, 6], [M.limeU, 6], [M.lime, 1.5]], 1, 0.16);   // fine pores, not stretched craters
  nrm('n_0015.webp', [[M.granite, 4], [M.podium, 1], [M.concrete, 1]], 1, 0.12);
  nrm('n_0019.webp', [[M.oak, 0.5], [M.oakRamp, 3]], 1, 0.35);
  nrm('n_0000.webp', [[M.stairWood, 2]], 1, 0.22);
  nrm('n_0025.webp', [[M.paver, 0.25]], 1, 0.4);
  nrm('n_0001.webp', [[M.bark, 1]], 1, 1.0);
  nrm('n_0020.webp', [[M.gravW, 0.5], [M.gravB, 0.5]], 1, 0.8);
}

// =============== UI & LOOP ===============
const wp = (xo, y, zo) => [xo * S, y, zo * S];
const views = {
  'Exterior': [[39, 24, -37], [-2, 4, 4]],
  'Avenue': [[118, 2.2, 0], [10, 9, 0]],
  'Immersive': [[17.5, 1.8, 8.0], [-6, 2.2, -12]],
  'Atrium': [[...wp(10.8, 0, 6.6)].map((v, i) => i === 1 ? LV.L1 + 1.7 : v), [...wp(-2, 0, -4)].map((v, i) => i === 1 ? LV.L1 + 2.6 : v)],
  'Cafe lounge': [[...wp(2.6, 0, 6.2)].map((v, i) => i === 1 ? LV.L1 + 1.7 : v), [...wp(-2.4, 0, -5)].map((v, i) => i === 1 ? LV.L1 + 2.4 : v)],
  'Upper gallery': [[...wp(-3.4, 0, 6.2)].map((v, i) => i === 1 ? LV.L2 + 1.7 : v), [...wp(-11, 0, -3.5)].map((v, i) => i === 1 ? LV.L2 + 2.6 : v)],
  'Ramp': [[...wp(11.7, 0, 3.4)].map((v, i) => i === 1 ? rampH(25) * V + Y0 + 1.7 : v), [...wp(9.6, 0, -5.4)].map((v, i) => i === 1 ? rampH(-30) * V + Y0 + 1.2 : v)],
  'Plan': [[0.01, 190, 0], [0, 0, 0]],
};
for (const k of ['Atrium', 'Cafe lounge', 'Upper gallery', 'Ramp']) views[k] = views[k].map(([x, y, z]) => { const [rx, rz] = rotP(x, z); return [rx, y, rz]; });
views['Arrival'] = [[36, 6.9, 0], [4, 6.4, 0]];
views['Sakura avenue'] = [[70, 1.7, -3.5], [120, 3.2, 1]];
views['Water garden'] = [[...rotP(-3.2, 9.6), 6.9].filter(() => true), [...rotP(-14.5, -1.5), 6.6]].map(([x, z, y]) => [x, y, z]);
let tween = null, autoRot = false;   // hold the opening angle
function goView(name) { const [p, t] = views[name]; tween = { p0: camera.position.clone(), t0: controls.target.clone(), p1: new THREE.Vector3(...p), t1: new THREE.Vector3(...t), s: performance.now() }; autoRot = false; }
controls.addEventListener('start', () => { autoRot = false; tween = null; });
// ---------- UI: minimal — icon toolbar, view chips, lighting panel ----------
let uiOnMood = () => {};
const setMoodBase = setMood;
setMood = function (m) { setMoodBase(m); uiOnMood(m); };
const goViewBase = goView; let uiOnView = () => {};
goView = function (name) { goViewBase(name); uiOnView(name); };
try {
  const host = canvas.parentElement || document.body;
  if (getComputedStyle(host).position === 'static') host.style.position = 'relative';
  const css = document.createElement('style');
  css.textContent = `
  .yy{--ink:rgba(14,14,18,.58);--line:rgba(255,255,255,.14);--fg:#f3efe8;--acc:#ffc27a;font:500 12.5px/1 system-ui,-apple-system,"Segoe UI",sans-serif;color:var(--fg)}
  .yy *{box-sizing:border-box}
  .yy button{font:inherit;color:inherit;cursor:pointer;border:0;background:none;border-radius:999px;display:inline-grid;place-items:center;transition:background .2s,color .2s,opacity .2s}
  .yy button:focus-visible{outline:2px solid var(--acc);outline-offset:2px}
  .yy-bar{display:flex;align-items:center;gap:2px;padding:4px;border-radius:999px;background:var(--ink);border:1px solid var(--line);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px)}
  .yy-ico{width:36px;height:36px;opacity:.72}
  .yy-ico:hover{opacity:1;background:rgba(255,255,255,.08)}
  .yy-ico[aria-pressed="true"]{opacity:1;background:rgba(255,194,122,.22);color:#ffd7a8}
  .yy-ico svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}
  .yy-sep{width:1px;height:20px;background:var(--line);margin:0 4px}
  .yy-top{position:absolute;left:16px;right:16px;top:16px;display:flex;justify-content:space-between;align-items:center;z-index:5;pointer-events:none}
  .yy-top>*{pointer-events:auto}
  .yy-mark{font:600 11px/1 system-ui,sans-serif;letter-spacing:.32em;text-transform:uppercase;opacity:.85;text-shadow:0 1px 4px rgba(0,0,0,.5);pointer-events:none}
  .yy-views{position:absolute;left:0;right:0;bottom:16px;display:flex;justify-content:center;z-index:5;pointer-events:none;padding:0 12px}
  .yy-views .yy-bar{pointer-events:auto;max-width:100%;overflow-x:auto;scrollbar-width:none}
  .yy-views .yy-bar::-webkit-scrollbar{display:none}
  .yy-chip{padding:9px 13px;white-space:nowrap;opacity:.72}
  .yy-chip:hover{opacity:1;background:rgba(255,255,255,.08)}
  .yy-chip[aria-pressed="true"]{opacity:1;background:rgba(255,255,255,.16)}
  .yy-panel{position:absolute;right:16px;top:64px;width:min(260px,calc(100% - 32px));display:none;padding:12px 14px;border-radius:16px;background:rgba(14,14,18,.86);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);border:1px solid var(--line);z-index:6}
  .yy-panel.on{display:block}
  .yy-row{display:grid;grid-template-columns:22px 1fr 28px;gap:10px;align-items:center;margin:8px 0}
  .yy-row svg{width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round;opacity:.8}
  .yy-row input[type=range]{width:100%;accent-color:var(--acc)}
  .yy-row input[type=color]{width:28px;height:28px;border:0;padding:0;background:none;cursor:pointer;border-radius:50%}
  .yy-sw{display:flex;gap:8px;justify-content:space-between;margin-top:10px}
  .yy-sw button{width:24px;height:24px;border:1px solid var(--line)}
  .yy-sw button[data-cyc]{background:conic-gradient(#ff6b6b,#ffd166,#6bff95,#6bc6ff,#c06bff,#ff6b6b)}
  @media (max-width:640px){.yy-mark{display:none}.yy-top{justify-content:flex-end}.yy-ico{width:34px;height:34px}}`;
  document.head.appendChild(css);
  const root = document.createElement('div'); root.className = 'yy'; host.appendChild(root);
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  const svg = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
  const ICON = {
    day: svg('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>'),
    dusk: svg('<path d="M17 18a5 5 0 0 0-10 0"/><path d="M12 9v-6M4.2 10.2l1.4 1.4M2 18h2M20 18h2M18.4 11.6l1.4-1.4M23 22H1M16 5l-4 4-4-4"/>'),
    night: svg('<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>'),
    roof: svg('<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/>'),
    lights: svg('<path d="M9 18h6M10 22h4"/><path d="M12 2a7 7 0 0 0-4 12.7c.6.5 1 1.2 1 2.3h6c0-1.1.4-1.8 1-2.3A7 7 0 0 0 12 2z"/>'),
    people: svg('<circle cx="9" cy="7" r="3.2"/><path d="M3 21v-1.5A5.5 5.5 0 0 1 8.5 14h1A5.5 5.5 0 0 1 15 19.5V21"/><circle cx="17.5" cy="8" r="2.5"/><path d="M17 14h.5a4.5 4.5 0 0 1 4.5 4.5V21"/>'),
    accent: svg('<path d="M3 12h18"/><path d="M6 8h12M6 16h12" opacity=".5"/>'),
    runway: svg('<path d="M4 20h4v-4h4v-4h4V8h4"/>'),
    interior: svg('<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3"/>'),
    lamps: svg('<path d="M12 21V9"/><path d="M8 9h8l-2-6h-4z"/>'),
  };
  const ibtn = (key, label, fn, parent) => { const b = el('button', 'yy-ico', ICON[key]); b.type = 'button'; b.title = label; b.setAttribute('aria-label', label); b.onclick = fn; parent.appendChild(b); return b; };

  // top: wordmark + one icon bar
  const top = el('div', 'yy-top'); root.appendChild(top);
  top.appendChild(el('div', 'yy-mark', 'Yin · Yang'));
  const bar = el('div', 'yy-bar'); top.appendChild(bar);
  const moodB = {}; [['day', 'Day'], ['dusk', 'Golden hour'], ['night', 'Night']].forEach(([k, l]) => { moodB[k] = ibtn(k, l, () => setMood(k), bar); });
  bar.appendChild(el('span', 'yy-sep'));
  const roofB = ibtn('roof', 'Roof', () => { roofGroup.visible = !roofGroup.visible; roofB.setAttribute('aria-pressed', String(roofGroup.visible)); }, bar); roofB.setAttribute('aria-pressed', 'true');
  const pplB = ibtn('people', 'People', () => { NPCS.visible = NPCS.visible === false; NPCS.forEach(m => m.visible = NPCS.visible); pplB.setAttribute('aria-pressed', String(NPCS.visible !== false)); }, bar); pplB.setAttribute('aria-pressed', 'true');
  const lightB = ibtn('lights', 'Lights', () => { const on = !panel.classList.contains('on'); panel.classList.toggle('on', on); lightB.setAttribute('aria-pressed', String(on)); }, bar);

  // lighting panel: one row per group (icon, brightness, colour), presets as swatches
  const panel = el('div', 'yy-panel'); root.appendChild(panel);
  const rows = [['accent', 'Accent'], ['runway', 'Ramp & stair'], ['interior', 'Ceiling & interior'], ['lamps', 'Lamps']];
  panel.innerHTML = rows.map(([k, l]) => `<label class="yy-row" title="${l}">${ICON[k]}<input type="range" min="0" max="2" step="0.05" value="${LIGHTS[k].k}" data-b="${k}" aria-label="${l} brightness"><input type="color" data-k="${k}" value="${LIGHTS[k].c}" aria-label="${l} colour"></label>`).join('') + '<div class="yy-sw" data-presets></div>';
  const sw = panel.querySelector('[data-presets]');
  function sync() { panel.querySelectorAll('[data-k]').forEach(e => e.value = LIGHTS[e.dataset.k].c); panel.querySelectorAll('[data-b]').forEach(e => e.value = LIGHTS[e.dataset.b].k); }
  Object.entries(PRESETS).forEach(([n, cs]) => { const b = el('button'); b.type = 'button'; b.title = n; b.setAttribute('aria-label', n); b.style.background = cs[0]; b.onclick = () => { ['accent', 'runway', 'interior', 'lamps'].forEach((k, i) => LIGHTS[k].c = cs[i]); LIGHTS.cycle = false; sync(); applyLights(); }; sw.appendChild(b); });
  { const b = el('button'); b.type = 'button'; b.dataset.cyc = ''; b.title = 'Colour cycle'; b.setAttribute('aria-label', 'Colour cycle'); b.onclick = () => { LIGHTS.cycle = !LIGHTS.cycle; b.setAttribute('aria-pressed', String(LIGHTS.cycle)); if (!LIGHTS.cycle) applyLights(); }; sw.appendChild(b); }
  window.__yyLightsSync = () => panel.querySelectorAll('[data-k]').forEach(e => e.value = LIGHTS[e.dataset.k].c);
  panel.addEventListener('input', (e) => { const t = e.target; if (t.dataset.k) { LIGHTS[t.dataset.k].c = t.value; LIGHTS.cycle = false; } if (t.dataset.b) LIGHTS[t.dataset.b].k = +t.value; applyLights(); });
  ['pointerdown', 'wheel', 'touchstart'].forEach(ev => root.addEventListener(ev, e => { if (e.target !== root) e.stopPropagation(); }, { passive: true }));

  // bottom: view chips, outside | inside
  const vw = el('div', 'yy-views'); root.appendChild(vw); const vbar = el('div', 'yy-bar'); vw.appendChild(vbar);
  const INSIDE = new Set(['Immersive', 'Atrium', 'Cafe lounge', 'Water garden', 'Ramp', 'Upper gallery']);
  const names = Object.keys(views), order = [...names.filter(n => !INSIDE.has(n)), null, ...names.filter(n => INSIDE.has(n))];
  const viewB = {};
  order.forEach(n => { if (n === null) { vbar.appendChild(el('span', 'yy-sep')); return; } const b = el('button', 'yy-chip', n === 'Cafe lounge' ? 'Café' : n === 'Upper gallery' ? 'Gallery' : n === 'Sakura avenue' ? 'Sakura' : n === 'Water garden' ? 'Water' : n); b.type = 'button'; b.onclick = () => goView(n); vbar.appendChild(b); viewB[n] = b; });

  uiOnView = (name) => { Object.entries(viewB).forEach(([v, b]) => b.setAttribute('aria-pressed', String(v === name))); viewB[name] && viewB[name].scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' }); };
  uiOnMood = (m) => Object.entries(moodB).forEach(([k, b]) => b.setAttribute('aria-pressed', String(k === m)));
  uiOnMood(mode);

  addEventListener('keydown', (e) => {
    if (e.target.closest && e.target.closest('input,textarea')) return;
    const ns = Object.keys(views);
    if (/^[1-9]$/.test(e.key) && ns[+e.key - 1]) goView(ns[+e.key - 1]);
    else if (e.key === 'n' || e.key === 'N') { const o = ['day', 'dusk', 'night']; setMood(o[(o.indexOf(mode) + 1) % 3]); }
  });
} catch (e) { console.warn('ui', e); }
function resize() { const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); if (composer) composer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); }
window.addEventListener('resize', resize);
const clock = new THREE.Clock();
const REDUCED_MOTION = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
function animate() {
  requestAnimationFrame(animate);
  projU.t.value = clock.getElapsedTime() * (REDUCED_MOTION ? 0.33 : 1); skyU.t.value = projU.t.value; for (const f of animFns) f(projU.t.value);
  if (LIGHTS.cycle) { const t = projU.t.value; const c = new THREE.Color(); c.setHSL((t * 0.05) % 1, 0.9, 0.6); LIGHTS.accent.c = '#' + c.getHexString(); c.setHSL((t * 0.05 + 0.33) % 1, 0.9, 0.6); LIGHTS.runway.c = '#' + c.getHexString(); applyLights(); if (window.__yyLightsSync) window.__yyLightsSync(); }
  if (tween) { const k = Math.min(1, (performance.now() - tween.s) / 1600), e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; camera.position.lerpVectors(tween.p0, tween.p1, e); controls.target.lerpVectors(tween.t0, tween.t1, e); if (k >= 1) tween = null; }
  else if (autoRot) { const p = camera.position.clone().sub(controls.target); p.applyAxisAngle(new THREE.Vector3(0, 1, 0), 0.0009); camera.position.copy(controls.target).add(p); }
  controls.update();
  if (composer) composer.render(); else renderer.render(scene, camera);
}
animate();
window.__yy = { NPCS, scene, camera, controls, goView, setMood, roofGroup, renderer, THREE, views, pf, furnish, pav, LIGHTS, applyLights };
