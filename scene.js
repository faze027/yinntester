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
camera.position.set(78, 42, 66);
const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 8, 0); controls.enableDamping = true; controls.maxPolarAngle = 1.54; controls.minDistance = 1.5; controls.maxDistance = 300;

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
const skyU = { stars: { value: 0 }, top: { value: new THREE.Color() }, mid: { value: new THREE.Color() }, bot: { value: new THREE.Color() }, sunDir: { value: new THREE.Vector3(0, 1, 0) }, sunCol: { value: new THREE.Color() } };
const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, uniforms: skyU,
  vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: 'uniform float stars; uniform vec3 top; uniform vec3 mid; uniform vec3 bot; uniform vec3 sunDir; uniform vec3 sunCol; varying vec3 vP; void main(){ float h = vP.y; vec3 c = h > 0.0 ? mix(mid, top, pow(clamp(h,0.0,1.0), 0.5)) : mix(mid, bot, clamp(-h*8.0,0.0,1.0)); float s = max(dot(normalize(vP), normalize(sunDir)), 0.0); c += sunCol * (pow(s, 600.0)*6.0 + pow(s, 12.0)*0.35); if (stars > 0.0 && h > 0.0) { vec3 d = normalize(vP); vec2 sp = vec2(atan(d.z, d.x) * 120.0, asin(d.y) * 120.0); vec2 id = floor(sp); vec2 f = fract(sp) - 0.5; float r = fract(sin(dot(id, vec2(12.9898, 78.233))) * 43758.5453); float st = step(0.985, r) * smoothstep(0.32, 0.0, length(f)) * (0.4 + 0.6 * fract(r * 91.7)); c += vec3(st) * stars * smoothstep(0.0, 0.25, h); } gl_FragColor = vec4(c,1.0); \n#include <colorspace_fragment>\n }'
});
scene.add(new THREE.Mesh(new THREE.SphereGeometry(1200, 48, 24), skyMat));
const pmrem = new THREE.PMREMGenerator(renderer);
const envScene = new THREE.Scene(); envScene.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), skyMat));
let envRT = null, hdrEnv = {};
function rebuildEnv() { if (hdrEnv[mode]) { scene.environment = hdrEnv[mode]; return; } if (envRT) envRT.dispose(); envRT = pmrem.fromScene(envScene, 0.04); scene.environment = envRT.texture; }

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
M.trav = std({ map: rep(T.trav, 1), roughness: 0.72 });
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
M.water = std({ color: 0x0c1a1f, metalness: 0.75, roughness: 0.12 });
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
  // projection screens (inner ring) + core drum
  for (let a = 0; a < 360; a += 30) add(sweep(0, 0, 20.4, 20.6, a + 3, a + 27, C(0.3), C(LV.DECK - 1.0), [projMat, projMat, M.blackMetal], 30), furnish, false, false);
  add(sweep(0, 0, 6.8, 7.0, 0, 360, C(0.3), C(LV.DECK - 0.45), [projMat, M.blackMetal, M.blackMetal], 120), furnish, false, false);
  // ceiling track lights
  for (let r of [11, 16]) add(sweep(0, 0, r, r + 0.08, 0, 360, C(LV.DECK - 0.47), C(LV.DECK - 0.45), M.led, 200), furnish, false);
  // ottomans / cube seats
  for (let i = 0; i < 22; i++) { const a = rr(0, 360), r = rr(9, 18.5); const [x, z] = polar(0, 0, r, a); const s = rr(0.5, 0.7); const b = box(s * 1.6, 0.42, s * 1.6, M.corian, x, 0.51, z); b.rotation.y = rr(0, 3); }
}
// grand stair from the avenue up onto the deck (east) — one continuous white stone: treads, risers, landing and both side walls
M.stairWood = std({ map: rep(T.plaster, 1, 1), color: 0xf6f4f0, roughness: 0.4 });
function woodUV(g) {   // world-scale planar UVs per face so planks run along the stair and keep a constant size (1 texture = 2 m)
  g.computeVertexNormals(); const pos = g.attributes.position, nor = g.attributes.normal, uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) { const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), ax = Math.abs(nor.getX(i)), ay = Math.abs(nor.getY(i)), az = Math.abs(nor.getZ(i));
    let u, v; if (ay >= ax && ay >= az) { u = z; v = x; } else if (ax >= az) { u = z; v = y; } else { u = x; v = y; } uv[2 * i] = u / 2; uv[2 * i + 1] = v / 2; }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return g; }
function woodBox(w, h, d, x, y, z) { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); woodUV(g); const m = new THREE.Mesh(g, M.stairWood); return add(m, furnish); }
{ const N = 28, rise = LV.DECK / N, tread = 0.42, W = 14, x0 = PR - 0.6;
  for (let i = 0; i < N; i++) { const top = (N - i) * rise; const x = x0 + i * tread; woodBox(tread + 0.02, top, W, x + tread / 2, top / 2, 0); if (i % 1 === 0) box(0.02, 0.02, W, M.rampLed, x + tread + 0.005, top - 0.03, 0, furnish, false); }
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

// ---- artworks ----
function artTex(kind, w, h) {
  return ctex(w, h, (g, W, H) => {
    if (kind === 0) { g.fillStyle = '#efe9dd'; g.fillRect(0, 0, W, H); g.strokeStyle = '#16140f'; g.lineCap = 'round'; for (let i = 0; i < 300; i++) { const a = 0.35 + i / 300 * 5.6; g.lineWidth = 26 * Math.sin(i / 300 * Math.PI) + 3 + rr(-2, 2); g.globalAlpha = 0.16; g.beginPath(); g.arc(W / 2 + rr(-2, 2), H / 2 + rr(-2, 2), Math.min(W, H) * 0.32, a, a + 0.06); g.stroke(); } g.globalAlpha = 1; g.fillStyle = '#a3241c'; g.fillRect(W * 0.8, H * 0.82, 14, 18); }
    if (kind === 1) { g.fillStyle = '#0f0f10'; g.fillRect(0, 0, W, H); g.fillStyle = '#eeeae2'; g.beginPath(); g.moveTo(W / 2, 0); g.bezierCurveTo(W * 0.1, H * 0.3, W * 0.9, H * 0.7, W / 2, H); g.lineTo(W, H); g.lineTo(W, 0); g.fill(); g.fillStyle = '#0f0f10'; g.beginPath(); g.arc(W * 0.72, H * 0.3, W * 0.06, 0, 7); g.fill(); g.fillStyle = '#eeeae2'; g.beginPath(); g.arc(W * 0.28, H * 0.7, W * 0.06, 0, 7); g.fill(); }
    if (kind === 2) { g.fillStyle = '#5d1f1a'; g.fillRect(0, 0, W, H); g.filter = 'blur(7px)'; g.fillStyle = '#c4572a'; g.fillRect(W * 0.08, H * 0.07, W * 0.84, H * 0.42); g.fillStyle = '#2b1210'; g.fillRect(W * 0.08, H * 0.56, W * 0.84, H * 0.36); g.filter = 'none'; }
    if (kind === 3) { g.fillStyle = '#ebe6da'; g.fillRect(0, 0, W, H); g.fillStyle = '#c8331f'; g.beginPath(); g.arc(W * 0.35, H * 0.38, W * 0.22, 0, 7); g.fill(); g.fillStyle = '#1f3e8c'; g.fillRect(W * 0.52, H * 0.45, W * 0.34, H * 0.4); g.fillStyle = '#e8b520'; g.beginPath(); g.arc(W * 0.3, H * 0.86, W * 0.16, Math.PI, 0); g.fill(); g.strokeStyle = '#111'; g.lineWidth = 6; g.beginPath(); g.moveTo(W * 0.1, H * 0.66); g.lineTo(W * 0.92, H * 0.2); g.stroke(); }
    if (kind === 4) { const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#e9cfa8'); gr.addColorStop(0.55, '#d48b63'); gr.addColorStop(1, '#5a4a5e'); g.fillStyle = gr; g.fillRect(0, 0, W, H); for (let k = 0; k < 3; k++) { g.fillStyle = ['#6f6074', '#4c3f52', '#2e2633'][k]; g.beginPath(); g.moveTo(0, H); let y = H * (0.6 + k * 0.1); g.lineTo(0, y); for (let x = 0; x <= W; x += 20) { y += rr(-14, 14); g.lineTo(x, Math.min(H * 0.95, Math.max(H * 0.45, y))); } g.lineTo(W, H); g.fill(); } g.fillStyle = '#f6ecd8'; g.beginPath(); g.arc(W * 0.7, H * 0.3, W * 0.07, 0, 7); g.fill(); }
    if (kind === 5) { g.fillStyle = '#f1efe9'; g.fillRect(0, 0, W, H); g.fillStyle = '#121212'; const n = 16; for (let i = 0; i < n; i++) for (let j = 0; j < n * H / W; j++) { const x = (i + 0.5) * W / n, y = (j + 0.5) * W / n; const r = (W / n) * 0.45 * (0.15 + 0.85 * Math.abs(Math.sin(i * 0.35 + j * 0.25))); g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } }
    if (kind === 6) { g.fillStyle = '#e6e0d3'; g.fillRect(0, 0, W, H); g.lineCap = 'round'; for (let i = 0; i < 46; i++) { g.strokeStyle = ['#171717', '#b5732b', '#f7f4ee', '#7d2a22', '#2d4a5a'][(rnd() * 5) | 0]; g.globalAlpha = rr(0.6, 0.95); g.lineWidth = rr(4, 26); g.beginPath(); g.moveTo(rnd() * W, rnd() * H); g.bezierCurveTo(rnd() * W, rnd() * H, rnd() * W, rnd() * H, rnd() * W, rnd() * H); g.stroke(); } g.globalAlpha = 1; }
    if (kind === 7) { const cols = ['#e0a526', '#d0752b', '#b2442a', '#6a2d24']; for (let k = 0; k < 4; k++) { const m = k * Math.min(W, H) * 0.12; g.fillStyle = cols[k]; g.fillRect(m, m * 1.25, W - 2 * m, H - 2.2 * m); } }
  });
}
function artPanel(w, h, kind) { const art = new THREE.MeshStandardMaterial({ map: artTex(kind, Math.round(512 * w / Math.max(w, h)), Math.round(512 * h / Math.max(w, h))), roughness: 0.85 }); return new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.05), [M.blackMetal, M.blackMetal, M.blackMetal, M.blackMetal, art, M.blackMetal]); }
function hangArt(cxo, czo, ad, y, w, h, kind) { const [cx, cz] = Wx(cxo, czo); const [x, z] = polar(cx, cz, 7.75 * S - 0.05, ad); const p = artPanel(w, h, kind); p.position.set(x, y, z); p.lookAt(cx, y, cz); p.translateZ(0.04 + w * w / (8 * 7.75 * S) + 0.03); add(p, CUR); }
const sizes = [[2.0, 2.4], [3.2, 2.2], [1.8, 2.2], [2.6, 2.6], [3.6, 2.4], [2.0, 2.6], [2.4, 1.8], [2.8, 2.8]];
// hang works along a curved wall by arc length, with a clear gap between frames (no overlaps, no frames running off the wall end)
function hangRun(cxo, czo, a0, a1, y, k0, gap = 0.9) { const r = 7.75 * S - 0.3; let pos = a0 * D2R * r + 0.6, k = k0;
  while (true) { const [w, h] = sizes[k % 8]; const c = pos + w / 2; if (c + w / 2 > a1 * D2R * r - 0.6) break; hangArt(cxo, czo, c / r / D2R, y, w, h, k % 8); pos = c + w / 2 + gap; k++; } }
hangRun(-5, 0, 93, 252, LV.L2 + 2.8, 3);
function partition(xo, zo, y, rot, L = 4.2, H = 3.6) { const [x, z] = Wx(xo, zo); const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = rot; CUR.add(g); { const wm = new THREE.Mesh(new THREE.BoxGeometry(L, H, 0.3), M.plaster); wm.position.y = H / 2; add(wm, g); }
  [1, -1].forEach((sd, i) => { const p = artPanel(L * 0.55, H * 0.5, ((Math.abs(xo * 7 + zo * 3) | 0) + i * 3) & 7); p.position.set(0, H * 0.52, sd * 0.18); if (sd < 0) p.rotation.y = Math.PI; add(p, g); }); }
partition(-9.4, 4.8, LV.L2, -0.7); partition(-10.6, 2.6, LV.L2, 1.3, 3.6);

function plinth(x, y, z, kind, s = 1.25) {
  box(0.7 * s, 1.0, 0.7 * s, M.corian, x, y + 0.5, z); box(0.72 * s, 0.03, 0.72 * s, M.led, x, y + 0.01, z, CUR, false);
  let m;
  if (kind === 0) m = new THREE.Mesh(new THREE.TorusKnotGeometry(0.28 * s, 0.08 * s, 180, 24), M.bronze);
  if (kind === 1) m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.34 * s, 0), M.blackGloss);
  if (kind === 2) m = new THREE.Mesh(new THREE.TorusGeometry(0.3 * s, 0.1 * s, 24, 64), M.marble);
  if (kind === 3) { m = new THREE.Group(); [0.32, 0.26, 0.2].forEach((r, i) => { const s2 = new THREE.Mesh(new THREE.SphereGeometry(r * s, 32, 16), M.blackGloss); s2.scale.y = 0.55; s2.position.y = i * 0.3 * s; add(s2, m); }); }
  m.position.set(x, y + 1.0 + 0.4 * s, z); add(m, CUR);
}
const plinthO = (xo, y, zo, k, s) => { const [x, z] = Wx(xo, zo); plinth(x, y, z, k, s); };
function bench(x, y, z, rot, L = 2.4) { const g = new THREE.Group(); { const bm = new THREE.Mesh(new THREE.BoxGeometry(L, 0.42, 0.55), M.corian); bm.position.y = 0.21; add(bm, g); } g.position.set(x, y, z); g.rotation.y = rot; CUR.add(g); }
const benchO = (xo, y, zo, rot, L) => { const [x, z] = Wx(xo, zo); bench(x, y, z, rot, L); };
function cafe(xo, y, zo) { const [x, z] = Wx(xo, zo); const t = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.04, 32), M.marble); t.position.set(x, y + 0.74, z); add(t, CUR); box(0.06, 0.72, 0.06, M.blackMetal, x, y + 0.36, z);
  for (let i = 0; i < 3; i++) { const a = i * 2.09 + 0.3; const cx = x + Math.cos(a) * 0.72, cz = z + Math.sin(a) * 0.72; const c = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.2, 0.45, 20), M.corian); c.position.set(cx, y + 0.225, cz); add(c, CUR); } }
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
  const [mx, mz] = polar(cx, cz, 10.9, 206); const mic = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1.5, 8), M.steel); mic.position.set(mx, LV.L1 + 0.45 + 0.75, mz); add(mic, pf);
  const [px, pz] = polar(cx, cz, 11.4, 196); const piano = box(1.5, 1.0, 0.6, M.blackGloss, px, LV.L1 + 0.95, pz); piano.rotation.y = -196 * D2R; }
// lounge clusters: low oak table + sofas
function lounge(xo, zo, rot) { const [x, z] = Wx(xo, zo); const g = new THREE.Group(); g.position.set(x, LV.L1, z); g.rotation.y = rot; CUR.add(g);
  const t = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.38, 36), M.oak); t.position.y = 0.19; add(t, g);
  [0, 1, 2].forEach(i => { const a = i * 2.094; const s1 = new THREE.Group(); s1.position.set(Math.cos(a) * 1.55, 0, Math.sin(a) * 1.55); s1.rotation.y = -a + Math.PI / 2; g.add(s1);
    const seat = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.42, 0.85), std({ color: [0xe4ddd0, 0x7b5a45, 0x3f4a46][i], roughness: 0.95 })); seat.position.y = 0.21; add(seat, s1);
    const back = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.45, 0.2), seat.material); back.position.set(0, 0.62, 0.42); add(back, s1); }); }
lounge(2.0, -0.6, 0.3); lounge(2.2, -4.4, -0.4);
// big potted olive-style trees and planters soften the open floor
for (const [xo, zo] of [[2.6, 3.4], [-2.0, -4.4], [0.8, -5.6]]) { const [x, z] = Wx(xo, zo); add(sweep(x, z, 0.0, 0.7, 0, 360, C(LV.L1), C(LV.L1 + 0.8), [M.corian, M.corian, M.mulch], 36), CUR);
  const [rx, rz] = rotP(x, z); for (let i = 0; i < 220; i++) { const u = rnd() * 6.283, rad = 1.0 * Math.cbrt(rnd()); leafC(rx + Math.cos(u) * rad, LV.L1 + 2.4 + rr(-0.6, 0.7), rz + Math.sin(u) * rad, rr(0.06, 0.11), rr(0.04, 0.07), rr(0.2, 0.26), rr(0.2, 0.35), rr(0.3, 0.42)); }
  const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 1.7, 8), M.bark); tr.position.set(x, LV.L1 + 1.6, z); add(tr, CUR); }
// cafe bar (curved counter) with stools, back bar and pendant lights
{ const [x, z] = Wx(-0.6, 3.0); add(sweep(x, z, 1.9, 2.3, 200, 470, C(LV.L1 + 0.08), C(LV.L1 + 1.1), [M.corian, M.oak, M.corian], 80), CUR);
  add(sweep(x, z, 1.85, 2.38, 200, 470, C(LV.L1 + 1.1), C(LV.L1 + 1.14), M.marble, 80), CUR);
  add(sweep(x, z, 2.22, 2.26, 200, 470, C(LV.L1 + 0.02), C(LV.L1 + 0.08), M.led, 80), CUR, false);
  box(0.55, 0.45, 0.45, M.steel, x - 0.6, LV.L1 + 1.36, z - 1.9); box(0.35, 0.3, 0.35, M.blackMetal, x + 0.4, LV.L1 + 1.29, z - 1.95);
  for (let a = 215; a <= 455; a += 24) { const [sx, sz] = polar(x, z, 2.85, a); const st = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.06, 20), M.oak); st.position.set(sx, LV.L1 + 0.78, sz); add(st, CUR); const pl = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.75, 8), M.blackMetal); pl.position.set(sx, LV.L1 + 0.38, sz); add(pl, CUR); }
  for (let a = 230; a <= 440; a += 35) { const [lx, lz] = polar(x, z, 2.05, a); const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 3.0, 4), M.blackMetal); cord.position.set(lx, LV.C1 - 1.5, lz); add(cord, CUR, false); const sh = new THREE.Mesh(new THREE.SphereGeometry(0.16, 20, 12), M.lampGlow); sh.position.set(lx, LV.C1 - 3.05, lz); add(sh, CUR, false); }
  add(sweep(x, z, 0.4, 1.3, 210, 330, C(LV.L1), C(LV.L1 + 2.2), [M.oak, M.oak, M.oak], 30), CUR); }
plinthO(-9.4, LV.L2, 1.6, 1); plinthO(-4.3, LV.L2, 4.4, 0); plinthO(-7.0, LV.L2, 2.2, 2); plinthO(-11.0, LV.L2, -2.8, 0);
benchO(-7.4, LV.L2, 0.6, 0.4, 3.0); benchO(-6.0, LV.L2, 5.6, -0.9, 2.6);
for (let i = 0; i < 7; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(rr(0.5, 1.2), 0.035, 12, 72), i % 2 ? M.bronze : M.marble); const [x, z] = Wx(-8.0 + rr(-0.6, 0.6), 1.0 + rr(-0.6, 0.6)); r.position.set(x, LV.L2 + rr(3.4, 5.4), z); r.rotation.set(rr(0, 3), rr(0, 3), 0); add(r, CUR, false); }
// open terrace (upper yin half): sculpture ring + cafe + planters
{ const [x, z] = Wx(-0.8, -1.8); const r = new THREE.Mesh(new THREE.TorusGeometry(1.7, 0.2, 40, 120), M.bronze); r.position.set(x, LV.L2 + 1.9, z); r.rotation.y = 0.6; add(r, CUR); box(0.6, 0.12, 0.6, M.blackMetal, x, LV.L2 + 0.06, z); }
{ const [x, z] = Wx(-5, -4); const d = new THREE.Mesh(new THREE.CylinderGeometry(1.2 * S, 1.2 * S, 0.45, 72), [M.marble, M.marble, M.marble]); d.position.set(x, LV.L2 + 0.225, z); add(d, CUR); add(sweep(x, z, 1.2 * S, 1.2 * S + 0.03, 0, 360, C(LV.L2 + 0.02), C(LV.L2 + 0.06), M.led, 72), CUR, false); }
cafe(0.9, LV.L2, 1.2); cafe(0.2, LV.L2, 4.4); cafe(1.2, LV.L2, -2.4);
// deck: courtyard cafe + seating around atrium tree
cafe(9.6, LV.L1, -3.4); cafe(8.6, LV.L1, 3.8); cafe(10.4, LV.L1, 0.4);
for (let i = 0; i < 6; i++) { const a = i * 60 + 15; const [x, z] = polar(...Wx(5.7, -2.6), 3.4, a); const b = box(0.6, 0.42, 0.6, M.corian, x, LV.L1 + 0.21, z); b.rotation.y = rr(0, 1); }
// deck-edge planters
for (let a = 0; a < 360; a += 20) { if (Math.abs(((a + 180) % 360) - 180) < 22) continue; const [x, z] = polar(0, 0, PR - 1.3, a); box(1.8, 0.5, 1.0, M.podium, x, LV.DECK + 0.25, z, furnish).rotation.y = -a * D2R + Math.PI / 2; const s = new THREE.Mesh(new THREE.IcosahedronGeometry(0.55, 2), M.hedge); s.position.set(x, LV.DECK + 0.75, z); s.scale.set(1.4, 0.7, 1.4); s.rotation.y = -a * D2R; add(s, furnish); const l = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.6, 12), M.lampGlow); const [lx, lz] = polar(0, 0, PR - 1.3, a + 10); l.position.set(lx, LV.DECK + 0.3, lz); add(l, furnish, false); }

// ---- trees: Japanese cherry blossom (sakura) + cloud-pruned black pine (instanced foliage) ----
M.barkDark = std({ map: rep(T.bark, 1, 1), color: 0x5a4a44, roughness: 1 });
M.petals = new THREE.MeshStandardMaterial({ color: 0xf7d3dc, roughness: 1, transparent: true, opacity: 0.22, depthWrite: false });
const _Y = new THREE.Vector3(0, 1, 0);
function limb(p0, p1, r0, r1, parent = land) { const d = new THREE.Vector3().subVectors(p1, p0), L = d.length(); const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, L, 7), M.barkDark); m.position.copy(p0).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(_Y, d.normalize()); return add(m, parent, true, false); }
function blossom(c, R, n, ry = 0.55) { const white = rnd() < 0.18; for (let i = 0; i < n; i++) { const u = rnd() * 6.283, v = Math.acos(rr(-0.35, 1)), rad = R * Math.cbrt(rr(0.25, 1));
    leafC(c.x + rad * Math.sin(v) * Math.cos(u), c.y + R * ry * Math.cos(v), c.z + rad * Math.sin(v) * Math.sin(u), rr(0.13, 0.26), rr(0.1, 0.2), rr(0.935, 0.975), white ? rr(0.2, 0.35) : rr(0.62, 0.88), white ? rr(0.88, 0.93) : rr(0.76, 0.88)); } }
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
  const pet = new THREE.Mesh(new THREE.CircleGeometry(3.2 * s, 32), M.petals); pet.rotation.x = -Math.PI / 2; pet.position.set(x, y + 0.08, z); land.add(pet);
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
  add(sweep(UC[0], UC[1], ro, ro + 0.35, 66.1, 293.9, C(LV.L1), C(top), M.limeU, 140), pf);
  add(sweep(LC[0], LC[1], ri - 0.35, ri, 138.2, 221.8, C(LV.L1), C(top), M.limeU, 70), pf);
  add(sweep(UC[0], UC[1], ro - 0.02, ro, 66.1, 293.9, C(wy - 0.06), C(wy - 0.02), M.led, 140), pf, false);
  // island with sunken fire lounge
  const IC = Wx(-8.3, 0), IR = 3.1;
  const isl = new THREE.Mesh(new THREE.CylinderGeometry(IR, IR, 0.3, 72), [M.limeU, M.lime, M.limeU]); isl.position.set(IC[0], LV.L1 + 0.15 + 0.12, IC[1]); add(isl, pf);
  add(sweep(IC[0], IC[1], IR - 0.02, IR + 0.02, 0, 360, C(LV.L1 + 0.2), C(LV.L1 + 0.24), M.led, 72), pf, false);
  const sunk = new THREE.Mesh(new THREE.CylinderGeometry(2.0, 2.0, 0.02, 64), M.oak); sunk.position.set(IC[0], LV.L1 + 0.12, IC[1]); add(sunk, pf, false);
  add(sweep(IC[0], IC[1], 2.0, 2.05, 0, 360, C(LV.L1 + 0.1), C(LV.L1 + 0.42), M.limeU, 72), pf);
  add(sweep(IC[0], IC[1], 1.45, 2.0, 0, 360, C(LV.L1 + 0.12), C(LV.L1 + 0.52), [M.corian, M.corian, M.oak], 72), pf);   // ring bench
  for (let i = 0; i < 8; i++) { const a = i * 45 + 22; const [x, z] = polar(IC[0], IC[1], 1.72, a); const c = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.12, 0.45), std({ color: [0xd9cfc0, 0x8d6b55, 0xe7e1d6, 0x5f6a63][i % 4], roughness: 0.95 })); c.position.set(x, LV.L1 + 0.58, z); c.rotation.y = -a * D2R; add(c, pf, false); }
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.42, 0.42, 48), M.blackMetal); bowl.position.set(IC[0], LV.L1 + 0.33, IC[1]); add(bowl, pf);
  const emb = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.04, 32), M.ember); emb.position.set(IC[0], LV.L1 + 0.55, IC[1]); add(emb, pf, false);
  const flames = []; for (let i = 0; i < 7; i++) { const f = new THREE.Mesh(new THREE.ConeGeometry(rr(0.1, 0.18), rr(0.4, 0.75), 10, 1, true), M.flame); const [x, z] = polar(IC[0], IC[1], rr(0, 0.3), rr(0, 360)); f.position.set(x, LV.L1 + 0.8, z); f.userData.b = rr(0, 6); pf.add(f); flames.push(f); }
  const fl = new THREE.PointLight(0xff9a4a, 6, 12, 2); fl.position.set(IC[0], LV.L1 + 1.2, IC[1]); pf.add(fl); fl.userData.base = 6;
  animFns.push((t) => { flames.forEach((f, i) => { const k = 0.8 + 0.3 * Math.sin(t * 9 + f.userData.b) + 0.15 * Math.sin(t * 23 + i); f.scale.set(1, k, 1); f.position.y = LV.L1 + 0.58 + 0.3 * k; }); fl.intensity = fl.userData.base * (0.85 + 0.2 * Math.sin(t * 13) + 0.1 * Math.sin(t * 31)) * (mode === 'day' ? 0.4 : 1); });
  // stepping stones: north door -> island, south walk -> island, west deck -> island
  const stone = (x, z, r) => { const g = new THREE.CylinderGeometry(r, r * 1.05, 0.22, 10); const m = new THREE.Mesh(g, M.limeU); m.position.set(x, LV.L1 + 0.16, z); m.scale.z = rr(0.75, 0.95); m.rotation.y = rr(0, 3); add(m, pf); };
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
  for (const [xo, zo, r] of [[-6.6, 5.0, 1.3], [-10.6, -3.4, 1.2]]) { const [x, z] = Wx(xo, zo); const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.1, 0.12, 24), std({ color: 0x3f5a2b, roughness: 1 })); m.scale.z = 0.8; m.position.set(x, top - 0.02, z); add(m, pf, false); add(sweep(x, z, r * 1.08, r * 1.16, 0, 360, C(LV.L1), C(top), M.limeU, 36), pf); maple(x, z, 1.1); }
  // supports: three 180 mm mirror-polished steel rods (reflect water + sky, read as almost nothing)
  for (const a of [118, 180, 242]) { const [x, z] = polar(UC[0], UC[1], 6.3 * S, a); const h = LV.C1 - wy;
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, h, 32), M.mirror); rod.position.set(x, wy + h / 2, z); add(rod, pf);
    add(sweep(x, z, 0.09, 0.26, 0, 360, C(wy - 0.05), C(wy + 0.01), M.mirror, 32), pf, false);     // flush stainless collar at water line
    add(sweep(x, z, 0.26, 0.3, 0, 360, C(wy - 0.03), C(wy - 0.01), M.led, 32), pf, false);           // underwater glow ring
    add(sweep(x, z, 0.09, 0.2, 0, 360, C(LV.C1 - 0.02), C(LV.C1), M.mirror, 32), pf, false); }        // recessed soffit collar
}

// ---- scale figures ----
function person(x, y, z, rot = 0, h = 1.75, col) {
  const g = new THREE.Group(); const mat = col ? std({ color: col, roughness: 0.75 }) : M.figure;
  const legs = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.1, h * 0.48, 10), mat); legs.position.y = h * 0.24; add(legs, g);
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.19, h * 0.24, 6, 12), mat); body.position.y = h * 0.62; body.scale.z = 0.7; add(body, g);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 12), mat); head.position.y = h * 0.92; add(head, g);
  g.position.set(x, y, z); g.rotation.y = rot; (CUR === pf ? pf : scene).add(g); return g;
}
const personO = (xo, y, zo, ...a) => { const [x, z] = Wx(xo, zo); return person(x, y, z, ...a); };
personO(0.2, LV.L1, -1.4, 1.2); personO(-0.4, LV.L1, 1.4, 2.2, 1.65, 0x3b4250); personO(4.0, LV.L1, -6.5, 0.4); personO(-0.4, LV.L1, -1.6, 2.8, 1.7, 0x7a6a58);
personO(-9.0, LV.L2, -3.0, 1.0, 1.7, 0x6b5a48); personO(-6.6, LV.L2, 4.4, -0.8); personO(-10.2, LV.L2, 1.2, 2.6, 1.62, 0x2e3a44); personO(-7.6, LV.L2, -0.6, 0.2);
personO(1.2, LV.L2, -2.6, 0.3); personO(-1.6, LV.L2, 0.6, -1.1, 1.68, 0x8a3b2f);
personO(9.2, LV.L1, -1.6, 2.4); personO(-7.6, LV.L1 + 0.13, 0.3, -1.4, 1.7, 0x5c3f55); personO(-8.9, LV.L1 + 0.13, -0.4, 1.6, 1.65); personO(-2.6, LV.L1, 4.9, 2.4, 1.72, 0x2b3038); personO(-2.6, LV.L1, -7.4, 0.6, 1.68, 0x8a3b2f); personO(7.6, LV.L1, 2.4, -0.8, 1.66, 0x5c3f55); personO(13, LV.L1, 4.5, 1.0); personO(12.5, LV.L1, -7.2, 1.8, 1.7, 0x404652);
[75, 40, 10].forEach(ad => { const [x, z] = polar(5, 0, 7.2, ad); personO(x, rampH(ad) * V + Y0, z, -ad * D2R, 1.72, 0x404652); });
CUR = furnish;
for (let i = 0; i < 14; i++) { const [x, z] = polar(0, 0, rr(9, 19), rr(0, 360)); person(x, LV.L0, z, rr(0, 6), rr(1.6, 1.8), [0x2b3038, 0x6b5a48, null, 0x3f4a3c][i % 4]); }
person(30, 0, 2.5, -1.5, 1.74, 0x2b3038); person(31, 0, -2.0, -1.5, 1.62, 0x9a7b5a); person(42, 0, 7.5, -1.7); person(26, LV.DECK - 0.0 + 0, 4, 0, 1.7, 0x3f4a3c);

// =============== LANDSCAPE: plaza, avenue, gardens ===============
const PL = 40;
{ const g = new THREE.PlaneGeometry(2000, 2000); g.rotateX(-Math.PI / 2); const m = new THREE.Mesh(g, M.grass); m.material.map = rep(T.grass, 400); m.position.y = -0.1; add(m, land, false, true); }
{ const g = new THREE.CircleGeometry(PL, 180); g.rotateX(-Math.PI / 2); const m = new THREE.Mesh(g, M.paver.clone()); m.material.map = rep(T.paver, PL / 3); m.position.y = 0.0; add(m, land, false, true);
  add(sweep(0, 0, PL, PL + 0.45, 0, 360, C(-0.03), C(0.1), M.limeU, 240), land, false); }
const AZ = 0;
{ const L = 160, x0 = PL - 2 + L / 2; const g = new THREE.PlaneGeometry(L, 18); g.rotateX(-Math.PI / 2); const m = new THREE.Mesh(g, M.paver.clone()); m.material.map = rep(T.paver, L / 6, 3); m.position.set(x0, 0.035, AZ); add(m, land, false, true);
  [AZ - 10.6, AZ + 10.6].forEach(z => { const s = new THREE.Mesh(new THREE.BoxGeometry(L, 0.06, 3.2), M.mulch); s.position.set(x0, 0.0, z); add(s, land, false, true); });
  const ch = new THREE.Mesh(new THREE.BoxGeometry(L - 16, 0.06, 2.4), M.water); ch.position.set(x0 + 8, 0.035, AZ); add(ch, land, false, true);
  [AZ - 1.3, AZ + 1.3].forEach(z => box(L - 16, 0.16, 0.22, M.limeU, x0 + 8, 0.08, z, land)); }
{ const g = new THREE.PlaneGeometry(6, 120); g.rotateX(-Math.PI / 2); const m = new THREE.Mesh(g, M.paver.clone()); m.material.map = rep(T.paver, 2, 40); m.position.set(0, 0.035, PL - 1 + 60); add(m, land, false, true); }
[[16, 84], [96, 170], [190, 344]].forEach(([a0, a1]) => add(sweep(0, 0, PL + 1.3, PL + 2.4, a0, a1, C(0), C(0.85), M.hedge), land));
// yin-yang zen garden (west)
{ const cx = -64, cz = 0, R = 14;
  const yang = shapeOf([...arc(cx, cz, R, 90, 270, 90), ...arc(cx, cz - R / 2, R / 2, 270, 90).slice(1), ...arc(cx, cz + R / 2, R / 2, -90, 90).slice(1)]);
  const yin = shapeOf([...arc(cx, cz, R, 90, -90, 90), ...arc(cx, cz - R / 2, R / 2, 270, 90).slice(1), ...arc(cx, cz + R / 2, R / 2, -90, 90).slice(1)]);
  flat(yang, 0.03, M.gravW, land); flat(yin, 0.03, M.gravB, land);
  add(sweep(cx, cz, R, R + 0.4, 0, 360, C(0), C(0.3), M.limeU, 200), land);
  const b1 = new THREE.Mesh(new THREE.SphereGeometry(1.3, 32, 16), M.blackGloss); b1.position.set(cx, 0.85, cz + R / 2); b1.scale.y = 0.7; add(b1, land);
  const b2 = new THREE.Mesh(new THREE.SphereGeometry(1.3, 32, 16), M.marble); b2.position.set(cx, 0.85, cz - R / 2); b2.scale.y = 0.7; add(b2, land);
  const pg = new THREE.PlaneGeometry(12, 3.5); pg.rotateX(-Math.PI / 2); const pm = new THREE.Mesh(pg, M.paver); pm.position.set(-45, 0.035, 0); add(pm, land, false, true); }
// plaza sculptures
[[45, 0], [135, 1], [225, 2], [315, 3]].forEach(([a, k]) => { const [x, z] = polar(0, 0, 32, a); plinth(x, 0, z, k, 1.9); });
// planting
for (let x = PL + 6; x <= PL + 150; x += 10) { tree(x, 0, AZ - 10.6, rr(1.0, 1.15)); tree(x, 0, AZ + 10.6, rr(1.0, 1.15)); }
for (let z = PL + 6; z <= PL + 110; z += 9) { tree(-6, 0, z, rr(0.9, 1.05)); tree(6, 0, z, rr(0.9, 1.05)); }
for (let i = 0; i < 120; i++) { const a = rnd() * 6.283, r = rr(PL + 8, 170); const x = r * Math.cos(a), z = r * Math.sin(a);
  if (Math.abs(z - AZ) < 16 && x > 30) continue; if (Math.abs(x) < 11 && z > 30) continue; if (Math.hypot(x + 64, z) < 19) continue; if (Math.abs(z) < 5 && x < -38 && x > -52) continue;
  if (rnd() < 0.35) conifer(x, z, rr(0.9, 1.3)); else tree(x, 0, z, rr(0.9, 1.35)); }
for (let a = 0; a < 360; a += 3.4) { if (a < 21 || a > 339 || (a > 84 && a < 96) || (a > 172 && a < 188)) continue; /* keep the avenue + stair approach clear */ const [x, z] = polar(0, 0, PL + 4.0 + rr(-0.4, 0.4), a + rr(-0.8, 0.8)); const az = ((a / 3.4) | 0) % 3 !== 0; const R0 = rr(0.55, 0.8);
  for (let j = 0; j < 14; j++) { const u = rnd() * 6.283, rad = R0 * Math.sqrt(rnd()); if (az) leafC(x + Math.cos(u) * rad, rr(0.25, 0.6), z + Math.sin(u) * rad, rr(0.22, 0.32), rr(0.18, 0.26), rr(0.9, 0.97), rr(0.55, 0.75), rr(0.55, 0.7)); else leafC(x + Math.cos(u) * rad * 0.7, rr(0.3, 0.65), z + Math.sin(u) * rad * 0.7, rr(0.25, 0.35), rr(0.22, 0.3), 0.3, 0.38, rr(0.16, 0.22)); } }
leafIM.instanceMatrix.needsUpdate = true; if (leafIM.instanceColor) leafIM.instanceColor.needsUpdate = true;
const lampLights = [];
function lamp(x, z) { box(0.12, 4.6, 0.12, M.blackMetal, x, 2.3, z, land); box(0.5, 0.12, 0.22, M.lampGlow, x, 4.65, z, land, false); }
for (let x = PL + 6; x <= PL + 150; x += 18) { lamp(x, AZ - 6.5); lamp(x, AZ + 6.5); }
for (let a = 0; a < 360; a += 22.5) { if (a === 0 || a === 90 || a === 180) continue; const [x, z] = polar(0, 0, PL - 2.5, a); lamp(x, z); }
[[-9, 33, 0], [9, 33, 0], [-32, 15, 1.1], [-31, -15, 2.0], [14, -33, 3.1], [-14, -33, 3.1], [33, -13, 1.9], [33, 13, 1.2]].forEach(([x, z, r]) => bench(x, 0, z, r, 3));
for (let x = PL + 14; x <= PL + 140; x += 18) { bench(x, 0, AZ - 5.0, 0, 2.6); bench(x + 9, 0, AZ + 5.0, 0, 2.6); }
for (let x = PL + 23; x <= PL + 140; x += 36) { plinth(x, 0, AZ - 3.2, ((x / 36) | 0) % 4, 1.6); plinth(x + 18, 0, AZ + 3.2, ((x / 36 + 2) | 0) % 4, 1.6); }
{ const sg = ctex(1024, 256, (g, w, h) => { g.fillStyle = '#18191b'; g.fillRect(0, 0, w, h); g.fillStyle = '#efebe3'; g.font = '300 92px Helvetica, Arial, sans-serif'; g.textBaseline = 'middle'; g.fillText('YIN  YANG', 60, 110); g.font = '400 38px Helvetica, Arial, sans-serif'; g.fillStyle = '#b9b2a4'; g.fillText('GALLERY  ·  AVENUE OF ART', 64, 190); const cx = 900, cy = 128; g.fillStyle = '#efebe3'; g.beginPath(); g.arc(cx, cy, 70, 0, 7); g.fill(); g.fillStyle = '#18191b'; g.beginPath(); g.arc(cx, cy, 70, -Math.PI / 2, Math.PI / 2); g.fill(); g.beginPath(); g.arc(cx, cy - 35, 35, 0, 7); g.fill(); g.fillStyle = '#efebe3'; g.beginPath(); g.arc(cx, cy + 35, 35, 0, 7); g.fill(); g.fillStyle = '#18191b'; g.beginPath(); g.arc(cx, cy + 35, 10, 0, 7); g.fill(); g.fillStyle = '#efebe3'; g.beginPath(); g.arc(cx, cy - 35, 10, 0, 7); g.fill(); });
  const mx = PL + 6, mz = AZ + 13.5; box(0.4, 1.8, 6.4, M.blackGloss, mx, 0.9, mz, land); const face = new THREE.Mesh(new THREE.PlaneGeometry(6.0, 1.5), new THREE.MeshStandardMaterial({ map: sg, roughness: 0.4 })); face.position.set(mx + 0.21, 0.9, mz); face.rotation.y = Math.PI / 2; land.add(face); }

// =============== LIGHT & MOOD ===============
const sun = new THREE.DirectionalLight(0xffffff, 3);
sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096);
Object.assign(sun.shadow.camera, { left: -60, right: 60, top: 60, bottom: -60, near: 1, far: 400 });
sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.04;
scene.add(sun); scene.add(sun.target);
const hemi = new THREE.HemisphereLight(0xdfe8f2, 0x6b6450, 0.5); scene.add(hemi);
scene.fog = new THREE.Fog(0xdde5ea, 150, 900);

let mode = 'dusk';
const MOODS = {
  day: { top: 0x4f86c6, mid: 0xd9e5ee, bot: 0xc9ccc4, sunC: 0xfff3e2, sunI: 3.4, sunP: [80, 120, 60], hemi: 0.5, fog: 0xd9e5ee, exp: 0.95, envI: 0.9, inter: 0.25, led: 0.4, lamp: 0.2, proj: 0.9, bloom: 0.15 },
  dusk: { top: 0x23365e, mid: 0xe8a172, bot: 0x3d3536, sunC: 0xffa25e, sunI: 1.5, sunP: [140, 26, -70], hemi: 0.22, fog: 0xa98676, exp: 1.05, envI: 0.55, inter: 0.8, led: 3.0, lamp: 3.0, proj: 1.25, bloom: 0.55 },
  night: { top: 0x070b18, mid: 0x1a2240, bot: 0x0c0d12, sunC: 0x8fa6ff, sunI: 0.35, sunP: [-60, 90, 50], hemi: 0.08, fog: 0x10131c, exp: 1.05, envI: 0.25, inter: 0.85, led: 3.2, lamp: 4.0, proj: 1.4, bloom: 0.42 },
};
function setMood(m) {
  mode = m; const o = MOODS[m]; skyU.stars.value = m === 'night' ? 1.4 : 0;
  skyU.top.value.set(o.top); skyU.mid.value.set(o.mid); skyU.bot.value.set(o.bot); skyU.sunCol.value.set(o.sunC).multiplyScalar(m === 'night' ? 0.15 : 1); skyU.sunDir.value.set(...o.sunP).normalize();
  sun.color.set(o.sunC); sun.intensity = o.sunI; sun.position.set(...o.sunP); hemi.intensity = o.hemi; scene.fog.color.set(o.mid);
  renderer.toneMappingExposure = o.exp; scene.environmentIntensity = o.envI;
  interiorLights.forEach(l => l.intensity = l.userData.base * o.inter);
  projU.k.value = o.proj; applyLights();
  if (bloom) bloom.strength = o.bloom;
  rebuildEnv();
}
// ---------- light colour control (accent LEDs, ramp & stair 'runway', interior, lamps) ----------
const LIGHTS = { accent: { c: '#ffc27a', k: 1 }, runway: { c: '#ffc27a', k: 1 }, interior: { c: '#ffd9ad', k: 1 }, lamps: { c: '#ffd9a0', k: 1 }, cycle: false };
const PRESETS = { Warm: ['#ffc27a', '#ffc27a', '#ffd9ad', '#ffd9a0'], White: ['#f4f6ff', '#f4f6ff', '#fff6ea', '#fff1dc'], Sakura: ['#ff8fb8', '#ff6fa8', '#ffd3e2', '#ffc0d6'], Ice: ['#7fc8ff', '#4da6ff', '#dcecff', '#bfe0ff'], Emerald: ['#4dffb0', '#2ee6a0', '#e6fff3', '#bfffe2'], Gold: ['#ffb02e', '#ff9a1f', '#ffe0a3', '#ffcf7a'] };
function applyLights() { const o = MOODS[mode];
  const set = (m, key, base) => { m.emissive.set(LIGHTS[key].c); m.color.set(LIGHTS[key].c).lerp(new THREE.Color(0xffffff), 0.6); m.emissiveIntensity = base * LIGHTS[key].k; };
  set(M.led, 'accent', o.led); set(M.rampLed, 'runway', o.led); set(M.stepLed, 'runway', o.led * 0.35);
  set(M.downlight, 'interior', Math.min(3, o.led * 0.7)); set(M.lampGlow, 'lamps', o.lamp);
  interiorLights.forEach(l => { if (!l.userData.keep) l.color.set(LIGHTS.interior.c); l.intensity = l.userData.base * o.inter * (l.userData.keep ? 1 : LIGHTS.interior.k); }); }
setMood('dusk');

// optional real assets (HDRI environment + normal maps) when served alongside the page
const BASE = G('YY_ASSETS');
if (BASE) {
  if (G('EXRLoader')) { const L = new EXRLoader(); const load = (name, key) => import(BASE + name + '.exr.js').then((m) => { const bin = atob(m.default); const buf = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
    const d = L.parse(buf.buffer); const t = new THREE.DataTexture(d.data, d.width, d.height, d.format, d.type); t.colorSpace = THREE.LinearSRGBColorSpace; t.minFilter = t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; t.flipY = false; t.needsUpdate = true;
    t.mapping = THREE.EquirectangularReflectionMapping; hdrEnv[key] = pmrem.fromEquirectangular(t).texture; if (mode === key) rebuildEnv(); }).catch((e) => console.warn('hdr', e)); load('park', 'day'); load('sunset', 'dusk'); load('night', 'night'); }
  const tl = new THREE.TextureLoader();
  const nrm = (file, mats, rpt, sc = 0.6) => tl.load(BASE + file, (t) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; mats.forEach(([m, r]) => { const n = t.clone(); n.repeat.set(r, r); n.needsUpdate = true; m.normalMap = n; m.normalScale.set(sc, sc); m.needsUpdate = true; }); });
  nrm('n_0021.webp', [[M.plaster, 1], [M.roof, 0.3], [M.corian, 1]], 1, 0.25);
  nrm('n_0000.webp', [[M.trav, 1], [M.limeU, 1], [M.lime, 0.25]], 1, 0.5);
  nrm('n_0015.webp', [[M.granite, 4], [M.podium, 1], [M.concrete, 1]], 1, 0.12);
  nrm('n_0019.webp', [[M.oak, 0.5], [M.oakRamp, 3]], 1, 0.35);
  nrm('n_0021.webp', [[M.stairWood, 1]], 1, 0.15);
  nrm('n_0025.webp', [[M.paver, 0.25]], 1, 0.4);
  nrm('n_0001.webp', [[M.bark, 1]], 1, 1.0);
  nrm('n_0020.webp', [[M.gravW, 0.5], [M.gravB, 0.5]], 1, 0.8);
}

// =============== UI & LOOP ===============
const wp = (xo, y, zo) => [xo * S, y, zo * S];
const views = {
  'Exterior': [[78, 42, 66], [0, 8, 0]],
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
let tween = null, autoRot = true;
function goView(name) { const [p, t] = views[name]; tween = { p0: camera.position.clone(), t0: controls.target.clone(), p1: new THREE.Vector3(...p), t1: new THREE.Vector3(...t), s: performance.now() }; autoRot = false; }
controls.addEventListener('start', () => { autoRot = false; tween = null; });
// ---------- UI: view menu, mood switch, guided tour, captions, lighting panel ----------
const VIEW_INFO = {
  'Exterior': ['Outside', 'The pavilion on its granite podium, set in a sakura park.'],
  'Avenue': ['Outside', 'The approach along the main axis, lamps and blossom either side.'],
  'Arrival': ['Outside', 'The grand stair rising to the deck and the gallery doors.'],
  'Sakura avenue': ['Outside', 'A double row of cherry trees framing the reflecting canal.'],
  'Plan': ['Outside', 'Looking straight down: the yin and yang halves of the plan.'],
  'Immersive': ['Inside', 'The ground-floor projection room, a slowly turning night sky.'],
  'Atrium': ['Inside', 'The double-height atrium and its living green wall.'],
  'Cafe lounge': ['Inside', 'Bar, pendants and lounge seating beside the green wall.'],
  'Water garden': ['Inside', 'A black mirror pool and fire lounge under the floating gallery.'],
  'Ramp': ['Inside', 'The timber ramp spiralling up to the upper gallery.'],
  'Upper gallery': ['Inside', 'The upper gallery, its art hung along the curved wall.'],
};
const TOUR = ['Exterior', 'Avenue', 'Arrival', 'Immersive', 'Atrium', 'Cafe lounge', 'Water garden', 'Ramp', 'Upper gallery', 'Sakura avenue', 'Plan'];
let tour = null; let uiOnView = () => {}; let uiOnMood = () => {};
const goViewBase = goView;
goView = function (name) { goViewBase(name); uiOnView(name); };
const setMoodBase = setMood;
setMood = function (m) { setMoodBase(m); uiOnMood(m); };
controls.addEventListener('start', () => { if (tour) stopTour(); });
function startTour() { tour = { i: 0, next: performance.now() + 6500 }; goView(TOUR[0]); uiOnView(TOUR[0], true); }
function stopTour() { tour = null; uiOnView(null); }
function tourTick() { if (tour && performance.now() > tour.next) { tour.i = (tour.i + 1) % TOUR.length; tour.next = performance.now() + 6500; goView(TOUR[tour.i]); } }
try {
  const host = canvas.parentElement || document.body;
  if (getComputedStyle(host).position === 'static') host.style.position = 'relative';
  const css = document.createElement('style');
  css.textContent = `
  .yy{--ink:rgba(16,16,20,.66);--line:rgba(255,255,255,.16);--fg:#f3efe8;--mut:rgba(243,239,232,.66);--acc:#ffc27a;font:500 13px/1.3 system-ui,-apple-system,"Segoe UI",sans-serif;color:var(--fg)}
  .yy *{box-sizing:border-box}
  .yy button{font:inherit;color:inherit;cursor:pointer;border:1px solid var(--line);background:var(--ink);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);border-radius:999px;padding:8px 13px;min-height:36px;white-space:nowrap;transition:background .2s,border-color .2s}
  .yy button:hover{border-color:rgba(255,255,255,.34)}
  .yy button:focus-visible{outline:2px solid var(--acc);outline-offset:2px}
  .yy button[aria-pressed="true"]{background:rgba(255,194,122,.28);border-color:rgba(255,194,122,.7)}
  .yy-scrim{position:absolute;left:0;right:0;top:0;height:120px;background:linear-gradient(rgba(10,10,14,.45),rgba(10,10,14,0));pointer-events:none;z-index:4}
  .yy-top{position:absolute;left:14px;right:14px;top:14px;display:flex;justify-content:space-between;align-items:flex-start;gap:10px;z-index:5;pointer-events:none}
  .yy-top>*{pointer-events:auto}
  .yy-brand{font:600 12px/1.2 system-ui,sans-serif;letter-spacing:.22em;text-transform:uppercase;text-shadow:0 1px 4px rgba(0,0,0,.6);padding-top:10px}
  .yy-brand small{display:block;font-weight:400;letter-spacing:.04em;text-transform:none;opacity:.75;margin-top:4px;font-size:11px}
  .yy-tools{display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end}
  .yy-seg{display:inline-flex;border:1px solid var(--line);border-radius:999px;background:var(--ink);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);padding:2px}
  .yy-seg button{border:0;background:none;backdrop-filter:none;min-height:32px;padding:6px 11px}
  .yy-views{position:absolute;left:0;right:0;bottom:14px;z-index:5;display:flex;flex-direction:column;align-items:center;gap:8px;pointer-events:none}
  .yy-row{display:flex;gap:6px;max-width:100%;overflow-x:auto;padding:2px 14px;scrollbar-width:none;pointer-events:auto}
  .yy-row::-webkit-scrollbar{display:none}
  .yy-grp{font-size:10px;letter-spacing:.16em;text-transform:uppercase;color:var(--mut);align-self:center;padding:0 4px 0 6px}
  .yy-cap{max-width:min(520px,calc(100% - 28px));text-align:center;padding:10px 16px;border-radius:14px;background:var(--ink);border:1px solid var(--line);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);opacity:0;transform:translateY(6px);transition:opacity .5s,transform .5s;pointer-events:none}
  .yy-cap.on{opacity:1;transform:none}
  .yy-cap b{display:block;font-size:15px;margin-bottom:3px}
  .yy-cap span{color:var(--mut);font-weight:400}
  .yy-cap i{display:block;height:2px;margin-top:8px;background:rgba(255,255,255,.14);border-radius:2px;overflow:hidden;font-style:normal}
  .yy-cap i::after{content:"";display:block;height:100%;width:var(--p,0%);background:var(--acc)}
  .yy-panel{position:absolute;right:14px;top:64px;width:min(300px,calc(100% - 28px));max-height:calc(100% - 200px);overflow:auto;display:none;padding:14px;border-radius:16px;background:rgba(16,16,20,.88);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);border:1px solid var(--line);z-index:6}
  .yy-panel.on{display:block}
  .yy-panel h3{margin:0 0 8px;font-size:13px}
  .yy-panel label.c{display:grid;grid-template-columns:1fr 44px;gap:6px;align-items:center;margin:10px 0 2px}
  .yy-panel input[type=color]{width:44px;height:30px;border:0;background:none;padding:0;cursor:pointer}
  .yy-panel input[type=range]{width:100%;accent-color:var(--acc)}
  .yy-panel .pr{display:flex;flex-wrap:wrap;gap:6px}
  .yy-panel .pr button{min-height:30px;padding:6px 11px;backdrop-filter:none}
    .yy-brand em{display:block;font-style:normal;font-weight:400;letter-spacing:.02em;text-transform:none;opacity:.55;margin-top:3px;font-size:10.5px}
  @media (min-width:900px){.yy-row{flex-wrap:wrap;justify-content:center;overflow:visible}}
  @media (max-width:720px){.yy-brand small,.yy-brand em{display:none}.yy-views{bottom:10px}.yy-tools .yy-hide-sm{display:none}}
  @media (prefers-reduced-motion:reduce){.yy-cap{transition:none}}`;
  document.head.appendChild(css);
  const root = document.createElement('div'); root.className = 'yy'; host.appendChild(root);
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  const btn = (label, fn, parent) => { const b = el('button', null, label); b.type = 'button'; b.onclick = fn; parent.appendChild(b); return b; };

  // top bar: title left, tools right
  root.appendChild(el('div', 'yy-scrim'));
  const top = el('div', 'yy-top'); root.appendChild(top);
  top.appendChild(el('div', 'yy-brand', 'Yin · Yang Gallery<small>A pavilion of light and shadow</small><em>Drag to orbit · scroll to zoom · right-drag to pan · 1–9 views · T tour · N time of day</em>'));
  const tools = el('div', 'yy-tools'); top.appendChild(tools);
  const tourB = btn('▶ Tour', () => (tour ? stopTour() : startTour()), tools);
  const seg = el('div', 'yy-seg'); seg.setAttribute('role', 'group'); seg.setAttribute('aria-label', 'Time of day'); tools.appendChild(seg);
  const moodB = {}; [['day', 'Day'], ['dusk', 'Dusk'], ['night', 'Night']].forEach(([k, l]) => { moodB[k] = btn(l, () => setMood(k), seg); });
  const roofB = btn('Roof', () => { roofGroup.visible = !roofGroup.visible; roofB.setAttribute('aria-pressed', String(!roofGroup.visible)); roofB.textContent = roofGroup.visible ? 'Roof' : 'Roof off'; }, tools); roofB.classList.add('yy-hide-sm');
  const lightB = btn('Lights', () => { const on = !panel.classList.contains('on'); panel.classList.toggle('on', on); lightB.setAttribute('aria-pressed', String(on)); }, tools);

  // lighting panel
  const panel = el('div', 'yy-panel'); root.appendChild(panel);
  const rows = [['accent', 'Building accent LEDs'], ['runway', 'Ramp & stair LEDs'], ['interior', 'Ceiling & interior lights'], ['lamps', 'Lamps & pendants']];
  panel.innerHTML = '<h3>Lighting</h3>' + rows.map(([k, l]) => `<label class="c">${l}<input type="color" data-k="${k}" value="${LIGHTS[k].c}"></label><input type="range" min="0" max="2" step="0.05" value="1" data-b="${k}" aria-label="${l} brightness">`).join('') +
    '<h3 style="margin-top:14px">Presets</h3><div class="pr" data-presets></div><label style="display:flex;gap:8px;align-items:center;margin-top:12px;cursor:pointer"><input type="checkbox" data-cycle> Colour cycle (accent + ramp)</label>';
  const pr = panel.querySelector('[data-presets]');
  function sync() { panel.querySelectorAll('[data-k]').forEach(e => e.value = LIGHTS[e.dataset.k].c); panel.querySelectorAll('[data-b]').forEach(e => e.value = LIGHTS[e.dataset.b].k); panel.querySelector('[data-cycle]').checked = LIGHTS.cycle; }
  Object.entries(PRESETS).forEach(([n, cs]) => { const b = btn(n, () => { ['accent', 'runway', 'interior', 'lamps'].forEach((k, i) => LIGHTS[k].c = cs[i]); LIGHTS.cycle = false; sync(); applyLights(); }, pr); b.style.background = cs[0] + '33'; });
  window.__yyLightsSync = () => panel.querySelectorAll('[data-k]').forEach(e => e.value = LIGHTS[e.dataset.k].c);
  panel.addEventListener('input', (e) => { const t = e.target; if (t.dataset.k) { LIGHTS[t.dataset.k].c = t.value; LIGHTS.cycle = false; panel.querySelector('[data-cycle]').checked = false; } if (t.dataset.b) LIGHTS[t.dataset.b].k = +t.value; if (t.dataset.cycle !== undefined) LIGHTS.cycle = t.checked; applyLights(); });
  ['pointerdown', 'wheel', 'touchstart'].forEach(ev => root.addEventListener(ev, e => { if (e.target !== root) e.stopPropagation(); }, { passive: true }));

  // bottom: caption card + grouped view chips
  const bottom = el('div', 'yy-views'); root.appendChild(bottom);
  const cap = el('div', 'yy-cap', '<b></b><span></span><i></i>'); cap.setAttribute('aria-live', 'polite'); bottom.appendChild(cap);
  const row = el('div', 'yy-row'); bottom.appendChild(row);
  const viewB = {};
  ['Outside', 'Inside'].forEach(g => { row.appendChild(el('span', 'yy-grp', g)); Object.keys(views).filter(v => (VIEW_INFO[v] || ['Outside'])[0] === g).forEach(v => { viewB[v] = btn(v, () => { if (tour) stopTour(); goView(v); }, row); }); });

  let capTimer = 0;
  uiOnView = (name) => {
    Object.entries(viewB).forEach(([v, b]) => b.setAttribute('aria-pressed', String(v === name)));
    tourB.textContent = tour ? '■ Stop tour' : '▶ Tour'; tourB.setAttribute('aria-pressed', String(!!tour));
    clearTimeout(capTimer);
    if (!name) { cap.classList.remove('on'); return; }
    const info = VIEW_INFO[name]; cap.querySelector('b').textContent = name; cap.querySelector('span').textContent = info ? info[1] : '';
    cap.querySelector('i').style.display = tour ? 'block' : 'none'; cap.classList.add('on');
    if (!tour) capTimer = setTimeout(() => cap.classList.remove('on'), 4500);
    viewB[name] && viewB[name].scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
  };
  uiOnMood = (m) => Object.entries(moodB).forEach(([k, b]) => b.setAttribute('aria-pressed', String(k === m)));
  uiOnMood(mode);
  window.__yyTourBar = () => { if (tour) cap.querySelector('i').style.setProperty('--p', (100 * (1 - (tour.next - performance.now()) / 6500)).toFixed(1) + '%'); };

  addEventListener('keydown', (e) => {
    if (e.target.closest && e.target.closest('input,textarea')) return;
    const names = Object.keys(views);
    if (/^[1-9]$/.test(e.key) && names[+e.key - 1]) { if (tour) stopTour(); goView(names[+e.key - 1]); }
    else if (e.key === 't' || e.key === 'T') tour ? stopTour() : startTour();
    else if (e.key === 'n' || e.key === 'N') { const o = ['day', 'dusk', 'night']; setMood(o[(o.indexOf(mode) + 1) % 3]); }
    else if (e.key === 'Escape' && tour) stopTour();
  });
} catch (e) { console.warn('ui', e); }
function resize() { const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); if (composer) composer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); }
window.addEventListener('resize', resize);
const clock = new THREE.Clock();
function animate() {
  requestAnimationFrame(animate);
  projU.t.value = clock.getElapsedTime(); for (const f of animFns) f(projU.t.value);
  if (LIGHTS.cycle) { const t = projU.t.value; const c = new THREE.Color(); c.setHSL((t * 0.05) % 1, 0.9, 0.6); LIGHTS.accent.c = '#' + c.getHexString(); c.setHSL((t * 0.05 + 0.33) % 1, 0.9, 0.6); LIGHTS.runway.c = '#' + c.getHexString(); applyLights(); if (window.__yyLightsSync) window.__yyLightsSync(); }
  if (tween) { const k = Math.min(1, (performance.now() - tween.s) / 1600), e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; camera.position.lerpVectors(tween.p0, tween.p1, e); controls.target.lerpVectors(tween.t0, tween.t1, e); if (k >= 1) tween = null; }
  else if (autoRot) { const p = camera.position.clone().sub(controls.target); p.applyAxisAngle(new THREE.Vector3(0, 1, 0), 0.0009); camera.position.copy(controls.target).add(p); }
  tourTick(); if (window.__yyTourBar) window.__yyTourBar();
  controls.update();
  if (composer) composer.render(); else renderer.render(scene, camera);
}
animate();
window.__yy = { scene, camera, controls, goView, setMood, roofGroup, renderer, THREE, views, pf, furnish, pav, LIGHTS, applyLights };
