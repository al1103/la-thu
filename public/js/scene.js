// Cảnh 3D: phong bì viền vàng gắn sáp, tờ thư giấy cổ, đồ đồng quanh thư trên mặt bàn bản đồ sao.
// Mọi vị trí đều là hàm của một số duy nhất `t` (0 = đóng, 1 = mở), nên đóng thư chỉ là chạy ngược.
import * as T from '../vendor/three.min.js';
import { layout, drawLetter, paperSheet, drawFlap, drawLiner, drawDesk, drawChart, drawCrest, drawTarnish, drawGrip, drawGrain, drawSoft, drawSun, drawRays, CELLS, W, H, rng } from './paper.js';
import { Props, Dust, Feathers, light, bake } from './props.js';

const PWID = 2.74, CELLU = PWID / CELLS;
const FOV = 28, TAN = Math.tan((FOV * Math.PI) / 360);
const OPEN_S = 5.6, CLOSE_S = 2.6;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const seg = (t, a, b) => { const x = clamp((t - a) / (b - a)); return x * x * x * (x * (x * 6 - 15) + 10); };
const lerp = (a, b, k) => a + (b - a) * k;
const LIGHT = new T.Vector3(-2.6, 3.4, 5.2).normalize();

export class LetterScene {
  constructor(canvas, { calm = false, onChange = () => {}, context, ratio, lite = false } = {}) { // lite: máy cảm ứng, vẽ nhẹ hơn
    this.calm = calm; this.lite = lite; this.onChange = onChange; this.fixedRatio = ratio;
    const r = (this.renderer = new T.WebGLRenderer({ canvas, context, antialias: true, powerPreference: 'high-performance' }));
    r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap; r.toneMapping = T.NoToneMapping; r.setClearColor('#0e1c2c');
    this.maxTex = Math.min(lite ? 4096 : 8192, r.capabilities.maxTextureSize); this.aniso = Math.min(lite ? 4 : 8, r.capabilities.getMaxAnisotropy());
    this.scene = new T.Scene(); this.camera = new T.PerspectiveCamera(FOV, 1, 0.5, 80);
    this.sun = new T.DirectionalLight('#ffe2b4', 4.3); this.sun.castShadow = true; this.sun.shadow.mapSize.setScalar(lite ? 1024 : 2048); this.sun.shadow.bias = -0.0006; this.sun.shadow.normalBias = 0.012; this.sun.shadow.radius = lite ? 2.4 : 4;
    Object.assign(this.sun.shadow.camera, { left: -4.2, right: 4.2, top: 4.2, bottom: -4.2, near: 1, far: 24 });
    this.sky = new T.HemisphereLight('#bcd4ff', '#7a6246', 0.95); this.scene.add(this.sun, this.sun.target, this.sky);
    this.uni = { uPool: { value: new T.Vector3(0, 0, 1) }, uSun: { value: this.tex(drawSun(lite ? 512 : 1024), { wrap: true, data: true }) }, uSway: { value: new T.Vector4() }, uShade: { value: 0.4 } }; this.room = light(r);
    this.t = 0; this.goal = 0; this.scroll = 0; this.scrollGoal = 0; this.scrollMax = 0; this.time = 3; this.look = new T.Vector2(); this.lookGoal = new T.Vector2();
    this.region = { x: 0, y: 0, w: 1, h: 1 }; this.quality = 2; this.sway = calm ? 0 : 1; this.glow = 0; this.air = 0; this.ppu = 200; this.viewY = 0; this.wait = 0; this.dirty = true; this.lensAt = null;
    this.build();
  }

  tex(c, { wrap, data, mip = true } = {}) {
    const t = new T.CanvasTexture(c); if (wrap) t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = data ? T.NoColorSpace : T.SRGBColorSpace; t.anisotropy = this.aniso; t.generateMipmaps = mip; t.minFilter = mip ? T.LinearMipmapLinearFilter : T.LinearFilter; return t;
  }

  mat({ wall, metal, ...o }) { // vật liệu thường, có nắng cửa sổ và bóng lá lướt qua; mặt bàn tối dần ra xa
    const m = new T.MeshStandardMaterial({ roughness: 0.92, metalness: 0, ...(metal ? { envMap: this.room, envMapIntensity: metal } : {}), ...o });
    m.customProgramCacheKey = () => (wall ? 'ban' : metal ? 'bong' : 'vat');
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.uni);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;').replace('#include <project_vertex>', `#include <project_vertex>
        vec4 wp0 = vec4(transformed, 1.);
        #ifdef USE_INSTANCING
          wp0 = instanceMatrix * wp0;
        #endif
        vWp = (modelMatrix * wp0).xyz;`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp; uniform vec3 uPool; uniform sampler2D uSun; uniform vec4 uSway; uniform float uShade;')
        .replace('#include <map_fragment>', wall ? '#include <map_fragment>\n diffuseColor.rgb *= mix(1.35, .34, smoothstep(.15, 1.25, length((vWp.xy - uPool.xy) / uPool.z)));' : '#include <map_fragment>')
        .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        vec2 sq = vWp.xy - vec2(${(LIGHT.x / LIGHT.z).toFixed(4)}, ${(LIGHT.y / LIGHT.z).toFixed(4)}) * vWp.z;
        float lit = texture2D(uSun, sq * .125 + uSway.xy).r * mix(.3, 1., texture2D(uSun, sq * .17 + uSway.zw).g);
        vec3 ray = mix(vec3(.72, .84, 1.) * uShade, ${wall ? 'vec3(3.3, 3.0, 2.5)' : metal ? 'vec3(1.5, 1.34, 1.12)' : 'vec3(1.16, 1.02, .86)'}, lit);
        reflectedLight.directDiffuse *= ray; reflectedLight.directSpecular *= ray;`);
    };
    return m;
  }

  // Tấm giấy: v chạy từ mép gốc tới đầu, half(v) là nửa bề rộng, place đưa về toạ độ.
  sheet(nx, ny, half, len, place, uv) {
    const pos = [], uvs = [], idx = [];
    for (let j = 0; j <= ny; j++) {
      const k = j / ny, v = 0.5 - 0.5 * Math.cos(Math.PI * k), hw = half(v);
      for (let i = 0; i <= nx; i++) { const a = (i / nx) * 2 - 1, p = place(a * hw, v * len, v, a); pos.push(...p); uvs.push(...uv(p, a, v)); }
    }
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + nx + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('uv', new T.BufferAttribute(new Float32Array(uvs), 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
  }

  build() {
    const add = (parent, g, m, cast = true) => { const o = new T.Mesh(g, m); o.castShadow = cast; o.receiveShadow = true; parent.add(o); return o; };
    // mặt bàn và bản đồ sao in nhũ
    this.grain = this.tex(drawGrain(), { wrap: true, data: true }); this.grain.repeat.set(5, 4);
    const desk = drawDesk(), wall = this.tex(desk.map, { wrap: true }), dent = this.tex(desk.bump, { wrap: true, data: true }); wall.repeat.set(16, 16); dent.repeat.set(26, 26);
    add(this.scene, new T.PlaneGeometry(60, 60), this.mat({ map: wall, ...(this.lite ? {} : { bumpMap: dent }), bumpScale: 1.2, roughness: 1, wall: true }), false);
    const chart = drawChart(), cw = (this.chartW = 8.6), cm = add(this.scene, new T.PlaneGeometry(cw, cw), this.mat({ map: this.tex(chart.map), transparent: true, depthWrite: false, roughness: 0.6 }), false); cm.position.z = 0.006; this.chart = cm;
    this.contact = new T.Mesh(new T.PlaneGeometry(W * 1.2, H * 1.27), new T.MeshBasicMaterial({ map: this.tex(drawSoft()), color: '#02060c', transparent: true, depthWrite: false })); this.scene.add(this.contact);
    this.rays = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: this.tex(drawRays()), color: '#ffc05a', transparent: true, depthWrite: false, depthTest: false, blending: T.AdditiveBlending, opacity: 0.2 })); this.rays.renderOrder = 6; this.scene.add(this.rays);
    // phong bì
    const env = (this.env = new T.Group()); this.scene.add(env);
    const pulp = { bumpMap: this.grain, bumpScale: 0.5, metal: 0.8, metalness: 1, roughness: 1 }; this.mSide = this.mat(pulp); this.mBot = this.mat(pulp); this.mLid = this.mat(pulp); this.mBack = this.mat({ side: T.BackSide, roughness: 0.85 }); this.mLiner = this.mat({ side: T.FrontSide, roughness: 0.6 }); this.mLinerBack = this.mat({ side: T.BackSide, roughness: 0.6 });
    const G = 0.06, side = (x) => 1 - Math.abs((x / W) * 2) ** 16, hi = (y) => 1 - clamp(y / (H / 2)) ** 10, low = (y) => 1 - clamp(-y / (H / 2)) ** 8;
    const uvB = (p) => [p[0] / W + 0.5, p[1] / H + 0.5], corner = (v) => { const e = Math.min(v, 1 - v) * H, R = 0.03; return W / 2 - (e < R ? R - Math.sqrt(R * R - (R - e) ** 2) : 0); };
    // tấm lưng: mặt trong lót lụa
    const back = this.sheet(26, 26, corner, H, (x, y) => [x, y - H / 2, -G * side(x) * low(y - H / 2) * hi(y - H / 2)], uvB);
    add(env, back, this.mLiner); add(env, back, this.mBack);
    // ba vạt sau
    const tongue = (half, pow, k) => (v) => half * Math.max(0, 1 - v ** pow) ** k; this.edges = {};
    const flap = (half, len, place, m) => { const g = this.sheet(28, 30, half, len, place, uvB); add(env, g, m); add(env, g, this.mLinerBack, false); return g; };
    const lift = (x, y, k) => G * k * side(x) * low(y);
    const under = (parent, half, len, place) => { const g = new T.Group(), dim = new T.MeshBasicMaterial({ color: '#000205', transparent: true, opacity: this.lite ? 0.22 : 0.13, depthWrite: false, side: T.DoubleSide }); parent.add(g); (this.lite ? [0.012, 0.03, 0.055, 0.085] : [0.008, 0.016, 0.025, 0.036, 0.049, 0.064, 0.082]).forEach((d, i) => { // bóng mờ sát mép vạt
      g.add(new T.Mesh(this.sheet(24, 26, (v) => half(v) + d * Math.min(1, v * 12), len + d, (x, y) => { const p = place(x, y); p[2] -= 0.003 + i * 0.001; return p; }, uvB), dim)); }); bake(g); };
    const S = tongue(H / 2 * 0.975, 1.1, 0.9), B = tongue(W / 2 * 0.98, 1.16, 0.88), bot = (x, y) => { const Y = -H / 2 + y; return [x, Y, lift(x, Y, 1.62) + 0.012 * Math.sin(Math.PI * clamp(y / 1.05)) * side(x)]; };
    const left = (x, y) => { const X = -W / 2 + y; return [X, -x, lift(X, -x, 1)]; }, right = (x, y) => { const X = W / 2 - y; return [X, x, lift(X, x, 1.3)]; };
    flap(S, 1.6, left, this.mSide); flap(S, 1.6, right, this.mSide); under(env, S, 1.6, left); under(env, S, 1.6, right);
    flap(B, 1.12, bot, this.mBot); under(env, B, 1.12, bot);
    const rim = (half, len, place) => { const l = [], q = []; for (let i = 0; i <= 90; i++) { const v = i / 90, h = half(v), a = place(-h, v * len), b = place(h, v * len); l.push([a[0], a[1]]); q.unshift([b[0], b[1]]); } return [...l, ...q]; };
    this.edges.side = [...rim(S, 1.6, left)]; this.edges.sideR = rim(S, 1.6, right); this.edges.bot = rim(B, 1.12, (x, y) => [x, -H / 2 + y]);
    // nắp trên, xoay quanh mép
    const lid = (this.lid = new T.Group()); lid.position.set(0, H / 2, 0); env.add(lid);
    const LT = tongue(W / 2 * 0.98, 1.2, 0.86), top = (x, y) => [x, -y, (G * 1.72 + 0.02) * seg(y, 0, 0.13) * (0.35 + 0.65 * side(x)) + 0.02 * Math.sin((Math.PI * y) / 1.2)];
    under(lid, LT, 1.2, top);
    const lg = this.sheet(34, 34, LT, 1.2, top, (p) => [p[0] / W + 0.5, p[1] / H + 1]);
    lg.index.array.reverse(); lg.computeVertexNormals(); add(lid, lg, this.mLid); add(lid, lg, this.mLinerBack, false); this.edges.lid = rim(LT, 1.2, (x, y) => [x, H / 2 - y]);
    // ruy băng và dấu sáp đồng
    const Z = G * 1.72 + 0.022, silk = this.mat({ color: '#8a0e1f', map: this.tex(this.weave()), side: T.DoubleSide, roughness: 0.3, metal: 0.5 }), strip = (len, w, place, notch) => this.sheet(8, 40, () => w, len, (x, y, v, a) => place(x, y - (notch && v > 0.86 ? (v - 0.86) / 0.14 * (1 - Math.abs(a)) * w * 1.15 : 0), v), (p, a, v) => [a / 2 + 0.5, v * len * 2]);
    add(lid, strip(1.08, 0.078, (x, y, v) => [x + 0.004 * Math.sin(v * 9), -y, Z * seg(y, 0, 0.13) + 0.012 + 0.006 * Math.sin(v * 7) + 0.02 * Math.sin((Math.PI * y) / 1.2)]), silk);
    for (const [len, turn, side2, ph] of [[0.86, 0.15, -0.035, 0], [0.74, -0.2, 0.05, 2]]) { const q = add(lid, strip(len, 0.082, (x, y, v) => [x + 0.018 * Math.sin(v * 5 + ph), -y, 0.012 + 0.05 * v * Math.abs(Math.sin(v * 5.2 + ph)) + x * 0.25 * Math.sin(v * 6 + ph)], true), silk); q.position.set(side2, -1.07, Z + 0.004 * ph); q.rotation.z = turn; }
    const crest = this.tex(drawCrest(), { data: true }); this.mSeal = this.mat({ color: '#a87038', roughness: 0.27, metalness: 0.78, metal: 1, bumpMap: crest, bumpScale: 5 }); const seal = add(lid, this.seal(), this.mSeal); seal.position.set(0, -1.05, Z + 0.024);
    // tờ thư
    this.paper = new T.Group(); this.scene.add(this.paper); this.mInk = this.mat({ side: T.FrontSide, roughness: 1, alphaTest: 0.5, bumpMap: this.grain, bumpScale: 0.55 }); this.mBlank = this.mat({ side: T.BackSide, roughness: 1, alphaTest: 0.5 });
    this.pFront = add(this.paper, new T.BufferGeometry(), this.mInk); this.pBack = add(this.paper, this.pFront.geometry, this.mBlank, false); this.mInk.shadowSide = T.DoubleSide; this.pFront.frustumCulled = this.pBack.frustumCulled = false;
    // đồ vật
    const worn = this.tex(drawTarnish(), { wrap: true, data: true }), brassy = (color, roughness, o) => this.mat({ color, roughness, metalness: 1, metal: 0.98, roughnessMap: worn, bumpMap: worn, bumpScale: 0.5, ...o }), wood = this.tex(drawGrip(), { wrap: true }); wood.repeat.set(2, 1);
    this.props = new Props(this, { brass: brassy('#bb9455', 0.4), old: brassy('#86663a', 0.52), dark: this.mat({ color: '#24180c', roughness: 0.7 }), wood: this.mat({ map: wood, roughness: 0.16, metal: 1 }), crest: this.mat({ color: '#b88a48', roughness: 0.36, metalness: 1, metal: 1.2, bumpMap: crest, bumpScale: 4 }) });
    this.dust = new Dust(this, chart.stars); this.feathers = new Feathers(this);
  }

  weave() { const c = document.createElement('canvas'); c.width = 64; c.height = 128; const x = c.getContext('2d'), r = rng(6); x.fillStyle = '#e8e8e8'; x.fillRect(0, 0, 64, 128); for (let i = 0; i < 64; i++) { x.fillStyle = r() < 0.5 ? `rgba(0,0,0,${r() * 0.16})` : `rgba(255,255,255,${r() * 0.3})`; x.fillRect(i, 0, 1, 128); } x.fillStyle = 'rgba(60,0,0,.35)'; x.fillRect(4, 0, 1.5, 128); x.fillRect(58, 0, 1.5, 128); return c; }

  seal() { // dấu sáp: mép chảy lồi lõm, giữa lõm phẳng để in huy hiệu
    const N = 120, M = 34, R = 0.3, pos = [], uv = [], idx = [], r = rng(3), ph = [0, 1, 2, 3].map(() => r() * 6.28);
    const height = (d) => (d > 0.76 ? 0.07 * Math.sqrt(Math.max(0, 1 - (Math.abs(d - 0.86) / 0.14) ** 2.2)) * (d > 0.86 ? 1 : 1) + (d < 0.86 ? 0.036 * seg(0.86 - d, 0, 0.1) : 0) : 0.036 + 0.006 * (1 - d));
    for (let j = 0; j <= M; j++) for (let i = 0; i < N; i++) { const a = (i / N) * 6.2832, d = (j / M) ** 0.8, e = R * (1 + 0.05 * Math.sin(a * 8 + ph[0]) + 0.03 * Math.sin(a * 3 + ph[1]) + 0.02 * Math.sin(a * 5 + ph[2])), k = d < 0.72 ? R * d : lerp(R * d, e * d, (d - 0.72) / 0.28); pos.push(Math.cos(a) * k, Math.sin(a) * k, height(d)); uv.push(0.5 + (Math.cos(a) * k) / R * 0.52, 0.5 + (Math.sin(a) * k) / R * 0.52); }
    for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) { const n = (i + 1) % N, a = j * N + i, b = j * N + n; idx.push(a, a + N, b, b, a + N, b + N); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('uv', new T.BufferAttribute(new Float32Array(uv), 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
  }

  setLetter(letter) {
    const plan = layout(letter), swap = (m, c) => { m.map?.dispose(); m.map = this.tex(c); m.needsUpdate = true; };
    this.rows = plan.rows; this.ph = plan.rows * CELLU; const n = Math.max(3, Math.round(this.ph / 1.32));
    if (this.envKey !== letter.env) {
      this.envKey = letter.env; const w = W / 2 - 0.06, h = H / 2 - 0.06, P = Math.PI, e = this.edges, wear = (m, { map, mask }) => { swap(m, map); m.metalnessMap?.dispose(); m.metalnessMap = m.roughnessMap = this.tex(mask, { data: true }); };
      wear(this.mSide, drawFlap(letter.env, [...e.side, [W, 9], ...e.sideR, [W, 9]].filter((q) => q[1] < 5), [], null)); wear(this.mBot, drawFlap(letter.env, e.bot, [[-w, -h, 205, -P / 2], [w, -h, 205, P]]));
      wear(this.mLid, drawFlap(letter.env, e.lid, [[-w, h, 150, 0], [w, h, 150, P / 2]])); swap(this.mBack, drawFlap(letter.env, [], []).map); const lin = drawLiner(letter.env); swap(this.mLiner, lin); swap(this.mLinerBack, lin);
    }
    swap(this.mInk, drawLetter(letter, plan, n, this.maxTex, this.lite ? 0.85 : 1)); this.props.glass.uniforms.map.value = this.mInk.map;
    if (this.panels !== n || this.builtRows !== plan.rows) { this.panels = n; this.builtRows = plan.rows; swap(this.mBlank, paperSheet(plan.rows, 0.5, true).c); this.paperMesh(); }
    this.measure(); if (this.vw) this.renderer.initTexture(this.mInk.map); this.poke();
  }

  paperMesh() { // lưới dày ở nếp gấp, thưa ở giữa
    const n = this.panels, L = this.ph / n, bend = (this.bend = 0.027 / (n - 1)), s = [0];
    for (let i = 0; i < n; i++) { const a = i * L, b = a + L; for (let k = 1; k < 7; k++) s.push(lerp(a + (i ? bend : 0), b - (i < n - 1 ? bend : 0), k / 7)); if (i < n - 1) for (let k = 0; k <= 8; k++) s.push(b - bend + (k / 8) * bend * 2); }
    s.push(this.ph); this.rowS = s; const X = 10, cnt = s.length * (X + 1), uv = new Float32Array(cnt * 2), idx = [];
    s.forEach((v, j) => { for (let i = 0; i <= X; i++) { const o = (j * (X + 1) + i) * 2; uv[o] = i / X; uv[o + 1] = 1 - v / this.ph; if (j < s.length - 1 && i < X) { const a = j * (X + 1) + i, b = a + X + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); } } });
    this.pFront.geometry.dispose(); const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(cnt * 3), 3)); g.setAttribute('normal', new T.BufferAttribute(new Float32Array(cnt * 3), 3)); g.setAttribute('uv', new T.BufferAttribute(uv, 2)); g.setIndex(idx);
    this.pFront.geometry = this.pBack.geometry = g; this.lastFold = -9;
  }

  fold(u, wave = 0, time = 0) { // u: 0 gấp gọn, 1 mở hết; các nếp mở lần lượt từ trên xuống
    const key = u + this.curl * 7 + (wave ? 100 + time : 0); if (Math.abs(key - this.lastFold) < 1e-5) return; this.lastFold = key;
    const n = this.panels, L = this.ph / n, g = this.pFront.geometry, P = g.attributes.position.array, N = g.attributes.normal.array, X = 10, ang = [];
    const span = 1 / (1 + (n - 2) * 0.42);
    for (let i = 1; i < n; i++) { const a = (i - 1) * 0.42 * span, k = seg(u, a, a + span); ang.push((i % 2 ? 1 : -1) * lerp(Math.PI, 0.13, k)); }
    let y = 0, z = 0, ps = 0, k = 0;
    const theta = (s) => { let th = 0; for (let i = 0; i < n - 1; i++) { const c = (i + 1) * L; if (s > c + this.bend) th += ang[i]; else { if (s > c - this.bend) th += ang[i] * ((s - c + this.bend) / (2 * this.bend)); break; } } return th; };
    const curl = 0.035 * this.curl;
    for (const s of this.rowS) {
      const m = Math.max(1, Math.ceil((s - ps) / (this.bend / 2.5))); for (let i = 0; i < m && s > ps; i++) { const th = theta(ps + ((i + 0.5) / m) * (s - ps)); y -= Math.cos(th) * ((s - ps) / m); z -= Math.sin(th) * ((s - ps) / m); } ps = s;
      const th = theta(s), ny = -Math.sin(th), nz = Math.cos(th);
      const S = -y, amp = wave * clamp(S / 0.5); // tính theo vị trí thật để các lớp đang gấp không xuyên nhau
      for (let i = 0; i <= X; i++, k += 3) { const x = (i / X - 0.5) * PWID, q1 = S * 1.9 - time * 1.5 + x * 0.7, q2 = x * 1.7 + time * 1.1 - S * 0.6, wz = amp * (Math.sin(q1) + 0.45 * Math.sin(q2)), wy = amp * (-1.9 * Math.cos(q1) + 0.27 * Math.cos(q2)), wx = amp * (0.7 * Math.cos(q1) + 0.77 * Math.cos(q2)), c = curl * (x / PWID * 2) ** 2, dx = (-8 * curl * x) / PWID ** 2; P[k] = x; P[k + 1] = y + ny * c; P[k + 2] = z + nz * c + wz; const nx = dx - wx, nY = ny - wy * nz, q = Math.hypot(nx, nY, nz); N[k] = nx / q; N[k + 1] = nY / q; N[k + 2] = nz / q; }
    }
    this.foldY = y; g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true;
  }

  crease(i) { const n = this.panels, span = 1 / (1 + (n - 2) * 0.42), u = i * 0.42 * span + span * 0.42; let a = 0, b = 1; for (let k = 0; k < 20; k++) { const m = (a + b) / 2; m * m * (3 - 2 * m) < u ? (a = m) : (b = m); } return 0.62 + a * 0.38; }

  sparkle() { this.glow = 7; this.air = Math.max(this.air, 25); this.poke(); } // tung bụi vàng thêm một lúc

  resize(w, h, region, dpr = 1) { this.vw = w; this.vh = h; this.dpr = dpr; this.region = region ?? { x: 0, y: 0, w, h }; this.sharp = null; this.measure(); this.poke(); }
  measure() {
    if (!this.vw || !this.ph) return; const R = this.region, narrow = (this.narrow = R.w / R.h < 1.05 || (R.w / 2) / Math.min((R.w * 0.94) / PWID, 640 / PWID) < 2.2), pad = (this.pad = narrow ? Math.max(14, Math.min(28, R.w * 0.05)) : 28); this.end = this.tail || (narrow ? 64 : 0); // narrow: chỉ đủ chỗ cho tờ thư, đồ vật lùi ra ngoài
    this.pReadPx = Math.min((R.w - pad * 2) / PWID, 640 / PWID); this.scrollMax = Math.max(0, this.ph * this.pReadPx + pad * 2 + this.end - R.h); this.scrollGoal = clamp(this.scrollGoal, 0, this.scrollMax);
    this.pIdlePx = Math.min((R.w * (R.w / R.h < 1.05 ? 0.76 : 0.54)) / W, R.w / R.h < 1.05 ? R.h / 4.6 : (R.h * 0.56) / H, 600 / W);
  }
  scrollBy(px, instant) { const b = this.scrollGoal; this.scrollGoal = clamp(this.scrollGoal + px, 0, this.scrollMax); if (instant) this.scroll = this.scrollGoal; if (b !== this.scrollGoal) this.poke(); return b !== this.scrollGoal; }
  open() { this.glow = 15; this.air = 45; this.goal = 1; this.scroll = this.scrollGoal = 0; this.poke(); }
  close() { this.goal = 0; this.scrollGoal = 0; this.glow = 3; this.poke(); }
  jump(t) { this.goal = this.t = t; this.poke(); }
  poke() { this.dirty = true; this.wake?.(); }

  pose() {
    const t = this.t, idle = 1 - seg(t, 0, 0.2), b = this.calm ? 0 : idle, tm = this.time, e = this.env;
    const rise = Math.sin(Math.PI * clamp(t / 0.62)), lidA = seg(t, 0.23, 0.44), out = seg(t, 0.38, 0.6), free = seg(t, 0.52, 0.76), un = clamp((t - 0.62) / 0.38), un2 = un < 1 ? un * un * (3 - 2 * un) : 1;
    const hang = this.calm ? 0 : 1, lift = 0.5 + 0.5 * Math.sin(tm * 0.85); // hang: mọi thứ lơ lửng, chao nhẹ như trong gió
    e.position.set(0.03 * Math.sin(tm * 0.41) * b, 0.035 * Math.sin(tm * 0.57) * b, 0.3 + 0.42 * rise + lift * 0.16 * b);
    e.rotation.set(-0.02 + (0.045 * Math.sin(tm * 0.63) + this.look.y * 0.05) * b, (0.055 * Math.sin(tm * 0.47 + 1) + this.look.x * 0.07) * b, 0.06 * idle + 0.022 * Math.sin(tm * 0.52) * b);
    this.lid.rotation.x = -Math.PI * 0.985 * lidA;
    this.contact.material.opacity = 0.62 - 0.3 * rise - 0.12 * lift * b;
    // thư rút lên rồi rời phong bì
    const pa = this.paper; pa.visible = t > 0.2; const L = this.ph / this.panels, startY = L / 2 - 0.12;
    const inside = new T.Vector3(0, startY + out * (L + 0.5), 0.036).applyEuler(e.rotation).add(e.position);
    const topY = 1.55, home = new T.Vector3(0, topY, 1.3);
    pa.position.lerpVectors(inside, home, free); const loft = Math.sin(Math.PI * free), rest = seg(t, 0.8, 1) * hang * this.sway; // thư bay chao một vòng rồi mới trải ra
    pa.position.z += loft * 0.95 + rest * 0.03 * Math.sin(tm * 0.7); pa.position.x += hang * (0.26 * Math.sin(2 * Math.PI * free) * (1 - free * 0.5)) + rest * 0.012 * Math.sin(tm * 0.5); pa.position.y += hang * 0.18 * loft + rest * 0.012 * Math.sin(tm * 0.8);
    pa.rotation.set(e.rotation.x * (1 - free) - 0.26 * loft, hang * 0.2 * Math.sin(2 * Math.PI * free) * (1 - free), hang * -0.11 * Math.sin(2 * Math.PI * free) * (1 - free * 0.4));
    this.curl = seg(t, 0.56, 0.8); this.fold(un2, hang * (0.075 * seg(t, 0.6, 0.74) * (1 - seg(t, 0.8, 1)) + 0.017 * rest), tm);
    const away = seg(t, 0.55, 0.86), slim = this.narrow ? 0 : 1; e.position.y -= away * 0.75; e.position.x += away * 0.12 * slim; e.scale.setScalar(1 - away * (slim ? 0 : 0.2)); this.contact.scale.copy(e.scale); e.position.z = lerp(e.position.z, 0.1, away); e.rotation.z -= away * 0.13 * slim; this.contact.position.set(e.position.x + 0.05, e.position.y - 0.06, 0.012); this.contact.rotation.z = e.rotation.z;
    // máy quay
    const R = this.region, read = seg(t, 0.56, 0.97), mid = Math.sin(Math.PI * clamp((t - 0.05) / 0.75));
    const hpx = this.ph * this.pReadPx, fits = this.scrollMax <= 0, readY = fits ? topY - this.ph / 2 - this.end / 2 / this.pReadPx : topY - (R.h / 2 - this.pad + this.scroll) / this.pReadPx;
    const ppu = Math.exp(lerp(Math.log(this.pIdlePx), Math.log(this.pReadPx), read)) * (1 - 0.24 * mid * (1 - read)), d = this.vh / (2 * TAN * ppu), tilt = lerp(0.36, 0.02, read) * (1 - 0.3 * mid * (1 - read)), yaw = lerp(-0.1, 0, read) + (this.calm ? 0 : this.look.x * 0.02);
    const ty = lerp(0.35 * mid, readY, read), tz = lerp(0.42, 1.3, read), c = this.camera; this.viewY = ty; this.ppu = ppu;
    c.position.set(Math.sin(yaw) * d, ty - Math.sin(tilt) * d, tz + Math.cos(tilt) * Math.cos(yaw) * d); c.up.set(0, 1, 0); c.lookAt(0, ty, tz);
    c.near = Math.max(0.3, d - 9); c.far = d + 34; c.aspect = this.vw / this.vh; c.setViewOffset(this.vw, this.vh, this.vw / 2 - (R.x + R.w / 2), this.vh / 2 - (R.y + R.h / 2), this.vw, this.vh);
    this.sun.target.position.set(0, ty * 0.9, 0); this.sun.position.copy(LIGHT).multiplyScalar(12).add(this.sun.target.position);
    this.uni.uPool.value.set(0, ty, clamp(Math.max(R.w, R.h) / 2 / ppu, 2.4, 5)); this.chart.position.y = this.dust.stars.position.y = 0;
    this.uni.uSway.value.set(0.42 + 0.0 * tm, 0.5 - ty * 0.0, 0.1 + 0.012 * Math.sin(tm * 0.6) + 0.004 * Math.sin(tm * 1.7), 0.2 + 0.01 * Math.cos(tm * 0.47)); this.uni.uShade.value = lerp(0.34, 0.66, read); // lúc đọc thì bóng nhạt đi cho dễ nhìn chữ
    { const s = Math.max(R.w, R.h * 0.9) / ppu, r = this.rays; r.position.set(-0.12 * s, ty + 0.1 * s, tz + 0.6); r.scale.set(s * 1.15, s * 1.75, 1); r.rotation.z = 0.62 + (this.calm ? 0 : 0.02 * Math.sin(tm * 0.23)); r.material.opacity = lerp(0.26, 0.08, read) * (1 + (this.calm ? 0 : 0.12 * Math.sin(tm * 0.5))); }
    this.place(read, out, tm, b, topY); this.dustAt = [0, ty, Math.min(2.25, (R.w / 2 / ppu) * 0.82), Math.min(1.75, (R.h / 2 / ppu) * 0.8)];
  }

  place(read, out, tm, b, topY) { // chỗ của từng món đồ lúc đóng và lúc mở, tuỳ màn ngang hay dọc
    const P = this.props, R = this.region, tall = R.w / R.h < 1.05, hw = R.w / 2 / this.pIdlePx, hh = R.h / 2 / this.pIdlePx, rw = R.w / 2 / this.pReadPx, f = this.calm ? 0 : 1, bob = (i) => f * 0.17 * (0.5 + 0.5 * Math.sin(tm * (0.6 + i * 0.13) + i * 2)), side = this.narrow ? rw + 1.3 : Math.max(1.9, Math.min(2.35, rw - 0.5)), px = Math.min(2.35, hw - 0.62), py = Math.min(2.3, hh - 0.62);
    const at = (o, shut, open, z, s, rx, ry, rz, i) => { const k = read; o.position.set(lerp(shut[0], open[0], k) + f * 0.03 * Math.sin(tm * 0.37 + i * 3), lerp(shut[1], open[1], k) + f * 0.045 * Math.sin(tm * 0.53 + i * 1.7), z + 0.08 + bob(i)); o.scale.setScalar(s); o.rotation.set(rx + f * 0.09 * Math.sin(tm * 0.61 + i), ry + f * 0.1 * Math.sin(tm * 0.44 + i * 2), rz + f * 0.06 * Math.sin(tm * 0.5 + i)); };
    const long = topY - this.ph;
    at(P.dial, tall ? [-Math.min(1.12, hw - 0.62), py - 0.1] : [-px, 0.62], [-side - 0.08, 0.62], 0.12, tall ? 0.42 : 0.47, -0.12, 0.16, 0.2, 0);
    at(P.key, tall ? [-Math.min(1.0, hw - 0.72), -py + 0.1] : [-px + 0.02, -0.98], [-side, -1.15], 0.1, 0.52, 0, 0.12, 0.62, 1);
    at(P.stamp, tall ? [Math.min(1.1, hw - 0.62), -py + 0.05] : [px + 0.06, -0.72], [side + 0.08, -1.25], 0.3, 0.62, -0.5, 0.1, -0.52, 2);
    const L = P.lens, shut = tall ? [Math.min(0.9, hw - 0.92), py] : [px - 0.2, 0.95], free = this.lensAt, open = free ?? (this.narrow ? [PWID / 2 - 0.52, long + 0.24] : [PWID / 2 + 0.17, 0.2]), up = 4 * read * (1 - read);
    L.position.set(lerp(shut[0], open[0], read), lerp(shut[1], open[1], read), lerp(0.2 + bob(3), 1.56 + f * 0.02 * Math.sin(tm * 0.9), read) + up * 0.5); L.scale.setScalar(lerp(tall ? 0.7 : 0.8, this.narrow ? 0.68 : 0.9, read)); L.rotation.set(0, 0, lerp(tall ? 0.7 : 0.82, this.narrow ? 0.4 : 0.78, read) + 0.045 * b * Math.sin(tm * 0.7)); L.updateMatrixWorld();
    const u = P.glass.uniforms; u.uC.value.copy(L.position); u.uR.value = P.lensR; u.uPaper.value.set(this.paper.position.x - PWID / 2, this.paper.position.y, PWID, 1.31); u.uH.value = -this.foldY || this.ph; u.uOpen.value = read > 0.97 ? 1 : 0; P.turn(tm); P.dial.visible = P.key.visible = P.stamp.visible = !(this.narrow && read > 0.8);
  }

  frame(dt) { // trả về true nếu cần vẽ tiếp
    let busy = false; dt = Math.min(dt, 0.05);
    if (this.t !== this.goal) { const sp = ((this.speed || 1) * (this.goal > this.t ? lerp(1.9, 1, seg(this.t, 0.08, 0.34)) : 1)) / (this.goal > this.t ? OPEN_S : CLOSE_S), d = this.goal - this.t; const was = this.t; this.t = Math.abs(d) <= sp * dt ? this.goal : this.t + Math.sign(d) * sp * dt; busy = true; this.onStep?.(was, this.t); if (this.t === this.goal) this.onChange(this.t); }
    const ds = this.scrollGoal - this.scroll; if (Math.abs(ds) > 0.3) { this.scroll += ds * (1 - Math.exp(-dt * 16)); busy = true; } else if (ds) { this.scroll = this.scrollGoal; busy = true; }
    const still = this.t > 0.97 && this.t === this.goal; if (still && this.air > 0) this.air -= dt; // mở xong thì thư còn đung đưa một phút rồi mới nghỉ
    const want = this.calm || (this.quality === 0 && still) || (still && this.air <= 0) ? 0 : 1; this.sway = clamp(this.sway + (want ? 1 : -1) * dt * 0.5); if (this.sway > 0) { this.time += dt * this.sway; busy = true; }
    this.look.lerp(this.lookGoal, 1 - Math.exp(-dt * 5)); if (!this.calm && this.t < 0.2 && this.look.distanceTo(this.lookGoal) > 0.002) busy = true;
    const D = this.dust; if (this.glow > 0) this.glow -= dt; const want2 = this.calm || this.quality === 0 ? 0 : this.t < 0.02 ? 0.55 : clamp(this.glow / 2) * 1; D.power += clamp(want2 - D.power, -dt * 0.7, dt * 0.9); const F = this.feathers, wantB = this.calm || this.quality === 0 ? 0 : clamp((this.glow - 7) / 2) * seg(this.t, 0.3, 0.42), wantF = this.calm || this.quality === 0 ? 0 : this.t < 0.02 ? 0.4 : clamp((this.glow - 6.5) / 2); D.burst += clamp(wantB - D.burst, -dt * 0.5, dt * 1.4); F.power += clamp(wantF - F.power, -dt * 0.4, dt * 0.5);
    const mild = !this.calm && (D.power > 0.01 || F.power > 0.01 || this.sway > 0); this.wait = busy ? 0 : this.wait + dt; // chỉ còn bụi bay thì vẽ khoảng 30 hình mỗi giây cho đỡ tốn pin
    if (busy || this.dirty || (mild && this.wait > 0.03)) { this.setRatio(); if (this.lite) { this.renderer.shadowMap.autoUpdate = false; if ((this.beat = !this.beat) || !busy || this.t !== this.goal) this.renderer.shadowMap.needsUpdate = true; } this.pose(); { const st = busy ? dt : this.wait, [cx, cy] = this.dustAt; D.step(st, ...this.dustAt); F.step(st, cx, cy, Math.min(2.7, (this.region.w / 2 / this.ppu) * 0.9), this.region.h / 2 / this.ppu); } this.renderer.render(this.scene, this.camera); this.dirty = false; this.wait = 0; }
    return busy || mild;
  }
  // Điện thoại: lúc đứng yên bóng đổ tính lại cách một hình, lúc giấy đang mở thì hình nào cũng tính để bóng không giật.
  setRatio() { // điện thoại vẽ nhẹ hơn lúc giấy bay, mở xong mới lên độ nét cao cho dễ đọc; đổi đúng lúc hình đã dừng
    if (this.t === 1) this.crisp = true; else if (this.t === 0) this.crisp = false;
    const top = (this.lite && !this.crisp ? [1.1, 1.35, 1.6] : [1.2, 1.6, 2])[this.quality], r = this.fixedRatio ?? Math.min(this.dpr, top), key = `${this.vw}x${this.vh}@${r}`; if (key === this.sharp) return; this.sharp = key; this.renderer.setPixelRatio(r); this.renderer.setSize(this.vw, this.vh, false);
  }
  setSlower() { if (this.quality > 0) { this.quality--; if (this.quality === 0) { this.sun.shadow.mapSize.setScalar(1024); this.sun.shadow.map?.dispose(); this.sun.shadow.map = null; } this.poke(); } }
  // Nạp chương trình vẽ ở luồng phụ trong lúc chờ tải thư, để trang hiện sớm và không đứng hình.
  async ready() {
    if (!this.vw) return; this.setRatio(); this.pose();
    try { await Promise.race([this.renderer.compileAsync(this.scene, this.camera), new Promise((ok) => setTimeout(ok, 3000))]); } catch { /* lúc vẽ sẽ nạp sau */ }
  }
  warm(steps = [0.6, 1]) { // hiện phong bì xong mới vẽ nháp các cảnh sau, từng cảnh một, để lúc ấn mở không khựng
    if (this.warmed) return; this.warmed = true;
    const next = () => {
      const k = steps.shift(); if (k === undefined || this.t || this.goal) return; // đã ấn mở rồi thì thôi
      const { dust: D, feathers: F } = this, was = [D.power, D.burst, F.power], draw = (t) => { this.t = this.goal = t; this.pose(); this.renderer.render(this.scene, this.camera); };
      if (this.lite) this.renderer.shadowMap.needsUpdate = true; D.power = D.burst = F.power = 1; D.step(0, ...this.dustAt); F.step(0, 0, 0, 2, 3); draw(k);
      [D.power, D.burst, F.power] = was; D.step(0, ...this.dustAt); if (this.lite) this.renderer.shadowMap.needsUpdate = true; draw(0); this.dirty = true; setTimeout(next, 200); // trả lại cảnh đóng ngay trong cùng một nhịp
    };
    setTimeout(next, 700);
  }

  run() { // chạy theo nhịp màn hình; tự nghỉ khi không còn gì chuyển động
    let last = 0, raf = 0, slow = 0, seen = 0, lastNap = 0;
    const tick = (now) => {
      raf = 0; const woke = !last, gap = last ? now - last : Math.min(200, Math.max(16, lastNap ? now - lastNap : 16)); lastNap = 0; last = now;
      if (!woke && gap < 250) { seen++; slow += (gap - slow) * (seen < 10 ? 1 / seen : 0.05); if (seen > 45 && slow > (this.quality === 2 ? 21 : 38)) { this.setSlower(); slow = 0; seen = 0; } } // trung bình chậm hơn khoảng 48 hình mỗi giây thì vẽ nhẹ đi
      const more = this.frame(gap / 1000); if (more) raf ||= requestAnimationFrame(tick); else { last = 0; lastNap = now; }
    };
    this.wake = () => { if (!raf && !document.hidden) raf = requestAnimationFrame(tick); };
    document.addEventListener('visibilitychange', () => { last = 0; this.wake(); }); this.wake();
  }

  // Kính lúp: cầm lên và kéo trên tờ thư đang mở.
  grab(px, py) { if (this.t < 1) return false; const p = this.onPlane(px, py, 1.56), L2 = this.props.lens, L = L2.position, dx = p.x - L.x, dy = p.y - L.y; if (Math.hypot(dx, dy) > 0.5 * Math.max(0.85, L2.scale.x / 0.9)) { const a = L2.rotation.z, k = L2.scale.x / 0.9, u = dx * Math.sin(a) - dy * Math.cos(a), v = dx * Math.cos(a) + dy * Math.sin(a); if (!(u > 0 && u < 1.35 * k && Math.abs(v) < 0.18)) return false; } this.held = [dx, dy]; return true; }
  drag(px, py) { const p = this.onPlane(px, py, 1.56), rw = this.region.w / 2 / this.pReadPx; this.lensAt = [clamp(p.x - this.held[0], -rw + 0.34, rw - 0.34), clamp(p.y - this.held[1], this.paper.position.y - this.ph - 0.1, 1.9)]; this.poke(); }
  onPlane(px, py, z) { const { origin: o, direction: d } = this.cast(px, py).ray, k = (z - o.z) / d.z; return { x: o.x + d.x * k, y: o.y + d.y * k }; }
  hitPaper(px, py) { const g = this.pFront.geometry; g.boundingSphere = g.boundingBox = null; return this.cast(px, py).intersectObject(this.pFront).length > 0; }
  cast(px, py) { const r = (this.ray ??= new T.Raycaster()); r.setFromCamera(new T.Vector2((px / this.vw) * 2 - 1, 1 - (py / this.vh) * 2), this.camera); return r; }
  hit(px, py) { // có chạm vào phong bì không
    return this.cast(px, py).intersectObject(this.env, true).length > 0;
  }
}
