// Đồ vật quanh lá thư, dựng hoàn toàn bằng hình khối: đĩa thiên văn, chìa khoá, con dấu, kính lúp, bụi vàng.
import * as T from '../vendor/three.min.js';
import { rng, drawGlow, drawFeather } from './paper.js';

const put = (a, i, x, y, z) => { a[i *= 3] = x; a[i + 1] = y; a[i + 2] = z; }; // ghi thẳng, không tạo mảng tạm
const TAU = Math.PI * 2, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const disc = (R, holes = []) => { const s = new T.Shape(); s.absarc(0, 0, R, 0, TAU); for (const [x, y, r] of holes) { const h = new T.Path(); h.absarc(x, y, r, 0, TAU, true); s.holes.push(h); } return s; };
const poly = (pts) => { const s = new T.Shape(); pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); s.closePath(); return s; };
const thick = (shape, depth, bevel = 0.012, seg = 48) => { const g = new T.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 2, curveSegments: seg }); g.translate(0, 0, -depth / 2); return g; };
const turned = (pts, seg = 32) => (pts[0][1] > pts[pts.length - 1][1] && pts.reverse(), new T.LatheGeometry(pts.map(([r, y]) => new T.Vector2(r, y)), seg));
const smooth = (pts, n = 60) => { const c = new T.CatmullRomCurve3(pts.map(([r, y]) => new T.Vector3(r, y, 0)), false, 'catmullrom', 0.5); return c.getPoints(n).map((p) => [Math.max(0, p.x), p.y]); };

// Gộp các hình cùng vật liệu trong một nhóm thành một hình, để điện thoại chỉ phải vẽ vài lượt.
export function bake(group, keep = []) {
  group.updateMatrixWorld(true); const inv = group.matrixWorld.clone().invert(), by = new Map();
  group.traverse((o) => { if (o.isMesh && !o.isInstancedMesh && !keep.includes(o) && o.visible) { const k = o.material.uuid + o.castShadow; if (!by.has(k)) by.set(k, []); by.get(k).push(o); } });
  for (const list of by.values()) { if (list.length < 2) continue;
    let n = 0, m = 0; for (const { geometry: g } of list) { n += g.attributes.position.count; m += g.index ? g.index.count : g.attributes.position.count; }
    const P = new Float32Array(n * 3), N = new Float32Array(n * 3), U = new Float32Array(n * 2), I = new Uint32Array(m), v = new T.Vector3(), M = new T.Matrix4(); let a = 0, b = 0;
    for (const o of list) { const { position: p, normal: q, uv } = o.geometry.attributes, c = p.count; M.multiplyMatrices(inv, o.matrixWorld); for (let i = 0; i < c; i++) { v.fromBufferAttribute(p, i).applyMatrix4(M).toArray(P, (a + i) * 3); v.fromBufferAttribute(q, i).divide(o.scale).transformDirection(M.clone().scale(o.scale.clone().set(1 / o.scale.x, 1 / o.scale.y, 1 / o.scale.z))).toArray(N, (a + i) * 3); if (uv) { U[(a + i) * 2] = uv.getX(i); U[(a + i) * 2 + 1] = uv.getY(i); } } const x = o.geometry.index; for (let i = 0, k = x ? x.count : c; i < k; i++) I[b++] = a + (x ? x.getX(i) : i); a += c; }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(N, 3)); g.setAttribute('uv', new T.BufferAttribute(U, 2)); g.setIndex(new T.BufferAttribute(I, 1));
    const o = new T.Mesh(g, list[0].material); o.castShadow = list[0].castShadow; o.receiveShadow = list[0].receiveShadow; o.renderOrder = list[0].renderOrder; for (const q of list) { q.parent.remove(q); q.geometry.dispose(); } group.add(o); }
}

export function light(renderer) { // căn phòng ánh nến để kim loại có cái mà phản chiếu
  const e = new T.Scene(), box = (c, i, p, s) => { const m = new T.Mesh(new T.BoxGeometry(...s), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(i), side: T.DoubleSide })); m.position.set(...p); e.add(m); };
  box('#2b3442', 1, [0, 0, 0], [24, 24, 24]); box('#ffdca4', 9, [-6, 7, 7], [6, 5, 0.2]); box('#fff1d8', 6, [1.5, 9, 5], [2, 0.2, 7]); box('#8fb4e8', 2.6, [10, 1, 4], [0.2, 9, 4]); box('#c98a46', 1.6, [0, -10, 3], [12, 0.2, 8]); box('#ffe9c6', 2.2, [0, 1, 11.5], [9, 7, 0.2]);
  const pm = new T.PMREMGenerator(renderer), t = pm.fromScene(e, 0.02).texture; pm.dispose(); return t;
}

export class Props {
  constructor(scene, mats) {
    this.s = scene; this.m = mats; const { brass, dark, wood } = mats; this.add = (parent, g, m, x = 0, y = 0, z = 0) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; parent.add(o); return o; };
    this.dial = this.astrolabe(brass, dark); this.key = this.keyShape(brass, dark); this.stamp = this.stampShape(brass, wood, mats.crest); this.lens = this.lensShape(brass, wood);
    bake(this.dial, [...this.gears, ...this.hands]); bake(this.key); bake(this.stamp); bake(this.lens, [this.pane]);
    for (const g of [this.dial, this.key, this.stamp, this.lens]) scene.scene.add(g);
  }

  astrolabe(brass, dark) {
    const g = new T.Group(), add = this.add, r = 1; this.gears = [];
    add(g, thick(disc(r, [[0, 0, 0.8]]), 0.1, 0.02, 56), brass); add(g, new T.TorusGeometry(0.985, 0.028, 8, 64), brass, 0, 0, 0.05); add(g, new T.TorusGeometry(0.815, 0.018, 6, 64), brass, 0, 0, 0.07);
    const ticks = new T.InstancedMesh(new T.BoxGeometry(0.009, 1, 0.012), dark, 144), M = new T.Matrix4(), q = new T.Quaternion(), Z = new T.Vector3(0, 0, 1); for (let i = 0; i < 144; i++) { const a = (i / 144) * TAU, l = i % 12 === 0 ? 0.13 : i % 3 === 0 ? 0.08 : 0.045; M.compose(new T.Vector3(-Math.sin(a) * (0.955 - l / 2), Math.cos(a) * (0.955 - l / 2), 0.071), q.setFromAxisAngle(Z, a), new T.Vector3(1, l, 1)); ticks.setMatrixAt(i, M); } g.add(ticks);
    // khung trong: vòng lệch tâm và nan
    add(g, thick(disc(0.62, [[0, 0, 0.555]]), 0.045, 0.01), brass, 0, 0, 0.03); add(g, thick(disc(0.44, [[0, 0, 0.385]]), 0.04, 0.008), brass, 0, 0.17, 0.07);
    for (let i = 0; i < 6; i++) { const b = add(g, thick(poly([[-0.022, 0.05], [-0.034, 0.45], [-0.018, 0.82], [0.018, 0.82], [0.034, 0.45], [0.022, 0.05]]), 0.04, 0.008), brass, 0, 0, 0.0); b.rotation.z = (i / 6) * TAU + 0.26; }
    const gear = (R, n, holes) => { const pts = []; for (let i = 0; i < n; i++) for (const [k, q2] of [[0, 0.9], [0.22, 1.04], [0.5, 1.04], [0.72, 0.9]]) { const a = ((i + k) / n) * TAU; pts.push([Math.cos(a) * R * q2, Math.sin(a) * R * q2]); } const s = poly(pts); for (let i = 0; i < holes; i++) { const a = (i / holes) * TAU, h = new T.Path(); h.absarc(Math.cos(a) * R * 0.52, Math.sin(a) * R * 0.52, R * 0.2, 0, TAU, true); s.holes.push(h); } return thick(s, 0.035, 0.007, 20); };
    for (const [R, n, x, y, z, v, h] of [[0.31, 22, -0.1, -0.12, -0.035, 1, 5], [0.2, 14, 0.4, -0.2, -0.02, -22 / 14, 4], [0.24, 17, 0.2, 0.36, -0.055, -22 / 17, 5], [0.16, 11, -0.42, 0.22, -0.02, -2, 3], [0.15, 11, -0.3, -0.5, -0.01, -2, 3]]) { const o = add(g, gear(R, n, h), this.m.old, x, y, z); o.userData.v = v; this.gears.push(o); add(g, new T.SphereGeometry(R * 0.16, 14, 10), brass, x, y, z + 0.03).scale.z = 0.6; }
    const hand = (l, w) => thick(poly([[-w, 0], [-w * 0.7, l * 0.62], [-w * 1.9, l * 0.68], [0, l], [w * 1.9, l * 0.68], [w * 0.7, l * 0.62], [w, 0], [w * 0.7, -l * 0.62], [0, -l * 0.9], [-w * 0.7, -l * 0.62]]), 0.03, 0.008); this.hands = [add(g, hand(0.88, 0.04), brass, 0, 0, 0.13), add(g, hand(0.6, 0.032), brass, 0, 0, 0.16)]; this.hands[0].rotation.z = -0.72; this.hands[1].rotation.z = 0.85;
    const hub = add(g, new T.SphereGeometry(0.09, 24, 16), brass, 0, 0, 0.18); hub.scale.z = 0.55; add(g, new T.TorusGeometry(0.105, 0.018, 8, 32), brass, 0, 0, 0.17);
    // quai treo
    add(g, thick(poly([[-0.24, 0.96], [-0.17, 1.06], [-0.2, 1.13], [-0.09, 1.15], [-0.06, 1.25], [0.06, 1.25], [0.09, 1.15], [0.2, 1.13], [0.17, 1.06], [0.24, 0.96]]), 0.07, 0.015), brass); add(g, new T.TorusGeometry(0.055, 0.02, 10, 24), brass, 0, 1.29, 0); const ring = add(g, new T.TorusGeometry(0.15, 0.022, 12, 48), brass, 0, 1.46, 0.02); ring.rotation.y = 0.35; return g;
  }
  keyShape(brass, dark) { // chìa dài 2 đơn vị, đầu hoa ba cánh ở trên
    const g = new T.Group(), add = this.add; for (const [x, y] of [[0, 0.86], [-0.235, 0.5], [0.235, 0.5]]) { const t = add(g, new T.TorusGeometry(0.17, 0.052, 10, 36), brass, x, y, 0); t.scale.z = 0.85; } add(g, new T.SphereGeometry(0.085, 20, 14), brass, 0, 0.62, 0).scale.z = 0.8;
    add(g, turned(smooth([[0.001, 0.46], [0.09, 0.44], [0.115, 0.4], [0.07, 0.36], [0.1, 0.32], [0.055, 0.27], [0.052, 0.2], [0.05, -0.4], [0.05, -0.62], [0.08, -0.66], [0.08, -0.7], [0.052, -0.74], [0.05, -1.12], [0.066, -1.16], [0.05, -1.2], [0.001, -1.215]], 70)), brass);
    const bit = poly([[0, -0.76], [0.36, -0.76], [0.36, -0.87], [0.24, -0.87], [0.24, -0.93], [0.36, -0.93], [0.36, -1.11], [0.27, -1.11], [0.27, -1.03], [0.2, -1.03], [0.2, -1.11], [0, -1.11]]); add(g, thick(bit, 0.065, 0.01), brass); void dark; return g;
  }
  stampShape(brass, wood, crest) { // con dấu đứng theo trục y, mặt dấu ở dưới
    const g = new T.Group(), add = this.add; add(g, turned(smooth([[0.001, 1.02], [0.12, 1.0], [0.215, 0.88], [0.235, 0.72], [0.18, 0.52], [0.105, 0.34], [0.085, 0.16], [0.1, 0.02], [0.12, -0.04]], 44)), wood); add(g, turned([[0.001, 0.04], [0.13, 0.04], [0.145, 0.015], [0.145, -0.02], [0.115, -0.05], [0.1, -0.1], [0.11, -0.16], [0.17, -0.22], [0.3, -0.26], [0.335, -0.29], [0.34, -0.38], [0.325, -0.4], [0.27, -0.4], [0.262, -0.385], [0.001, -0.385]], 56), brass);
    const face = add(g, new T.CircleGeometry(0.262, 48), crest, 0, -0.386, 0); face.rotation.x = Math.PI / 2; return g;
  }
  lensShape(brass, wood) { // kính lúp: tâm kính ở gốc, cán chạy theo −y
    const g = new T.Group(), add = this.add, R = (this.lensR = 0.4); add(g, new T.TorusGeometry(R + 0.02, 0.036, 12, 56), brass); add(g, new T.TorusGeometry(R - 0.012, 0.014, 6, 56), brass, 0, 0, 0.022);
    add(g, turned([[0.001, -R - 0.03], [0.045, -R - 0.03], [0.06, -R - 0.055], [0.036, -R - 0.08], [0.034, -R - 0.15], [0.06, -R - 0.165], [0.062, -R - 0.2], [0.05, -R - 0.21], [0.001, -R - 0.21]]), brass); add(g, turned(smooth([[0.03, -R - 0.2], [0.052, -R - 0.23], [0.05, -R - 0.36], [0.074, -R - 0.62], [0.085, -R - 0.82], [0.066, -R - 0.93], [0.001, -R - 0.96]], 36), 26), wood); add(g, turned([[0.001, -R - 0.93], [0.055, -R - 0.935], [0.06, -R - 0.955], [0.03, -R - 0.985], [0.001, -R - 0.99]], 24), brass);
    this.glass = new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { map: { value: null }, uC: { value: new T.Vector3() }, uR: { value: R }, uPaper: { value: new T.Vector4() }, uOpen: { value: 0 }, uH: { value: 1 }, uZoom: { value: 1.75 } },
      vertexShader: 'varying vec3 vP; varying vec2 vL; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; vL = position.xy; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `varying vec3 vP; varying vec2 vL; uniform sampler2D map; uniform vec3 uC; uniform vec4 uPaper; uniform float uR, uOpen, uZoom, uH;
        vec2 at(vec3 p){ vec3 d = p - cameraPosition; return (cameraPosition + d * ((uPaper.w - cameraPosition.z) / d.z)).xy; }
        void main(){ float r = length(vL) / uR; vec2 c = at(uC), o = at(vP) - c; vec2 p = c + o / uZoom * (1. + .16 * r * r); vec2 uv = vec2((p.x - uPaper.x) / uPaper.z, 1. - (uPaper.y - p.y) / uH);
          vec4 k = texture2D(map, uv); float on = step(0., uv.x) * step(uv.x, 1.) * step(0., uv.y) * step(uv.y, 1.) * step(.5, k.a) * step(.02, uOpen);
          float rim = smoothstep(.72, 1., r), arc = smoothstep(.05, .0, abs(length(vL - vec2(.05, -.05) * uR) / uR - .86)) * smoothstep(.2, .9, dot(normalize(vL + 1e-4), vec2(-.6, .8)));
          vec3 glass = vec3(.55, .72, .86); vec3 col = mix(glass, k.rgb * vec3(.92, .78, .61) * (1.04 - .3 * rim), on); float a = mix(.09 + .22 * rim, 1., on); col += vec3(1., .96, .86) * arc * .75; a = max(a, arc * .8);
          float sh = smoothstep(.55, 0., length(vL / uR - vec2(-.35, .45))) * .12; col += sh; a = max(a, sh); gl_FragColor = vec4(col, a);
          #include <colorspace_fragment>
        }` });
    const o = (this.pane = new T.Mesh(new T.CircleGeometry(R, 64), this.glass)); o.renderOrder = 3; g.add(o); return g;
  }
  turn(time) { this.gears.forEach((o, i) => { o.rotation.z = time * 0.35 * o.userData.v + i; }); this.hands[0].rotation.z = -0.72 - time * 0.03; this.hands[1].rotation.z = 0.85 + time * 0.012; }
}

export class Dust { // bụi vàng bay thành dải quanh lá thư
  constructor(scene, stars) {
    this.s = scene; const r = rng(88), n = (this.n = scene.lite ? 330 : 620), P = new Float32Array(n * 3), C = new Float32Array(n * 3); this.power = 0; this.burst = 0; this.time = 0;
    this.list = Array.from({ length: n }, (_, i) => ({ arm: i % 5 > 3 ? 3 : i % 5 > 2 ? 2 : i % 5 > 1 ? 1 : i % 5 ? 3 : 0, u: r(), v: 0.018 + r() * 0.03, a: r() * TAU, d: (r() + r() + r() - 1.5) * 0.13, z: r() * 0.6, k: 0.3 + r() ** 3, tw: 1 + r() * 3 }));
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('color', new T.BufferAttribute(C, 3)); const map = scene.tex(drawGlow());
    this.o = new T.Points(g, new T.PointsMaterial({ map, size: 0.12, vertexColors: true, transparent: true, depthWrite: false, blending: T.AdditiveBlending, sizeAttenuation: true })); this.o.frustumCulled = false; this.o.renderOrder = 5; scene.scene.add(this.o);
    // sao trên bản đồ
    const sg = new T.BufferGeometry(), sp = new Float32Array(stars.length * 3); stars.forEach(([x, y], i) => { sp[i * 3] = (x - 0.5) * scene.chartW; sp[i * 3 + 1] = (0.5 - y) * scene.chartW; sp[i * 3 + 2] = 0.03; }); sg.setAttribute('position', new T.BufferAttribute(sp, 3)); this.stars = new T.Points(sg, new T.PointsMaterial({ map, size: 0.17, color: '#e9bd72', transparent: true, depthWrite: false, blending: T.AdditiveBlending })); this.stars.frustumCulled = false; scene.scene.add(this.stars);
  }
  step(dt, cx, cy, sx, sy) { // sx, sy: nửa bề rộng và cao của dải bụi
    this.time += dt; const { position: p, color: c } = this.o.geometry.attributes, t = this.time, pw = this.power; this.o.visible = pw > 0.01 || this.burst > 0.01;
    if (this.o.visible) { this.list.forEach((f, i) => { if (f.arm === 3) { const u = (f.u + t * f.v * 5.5) % 1, a = f.a + u * 5, w = 0.25 + 1.35 * u ** 1.3, b = this.burst * f.k * Math.sin(Math.PI * u) ** 0.8 * (0.6 + 0.4 * Math.sin(t * f.tw * 3 + f.a)) * 2.8; put(p.array, i, cx + Math.sin(a) * w + f.d, cy - 0.5 + u * 2.6 + f.d, 0.6 + 0.9 * u + 0.5 * Math.cos(a) * w); put(c.array, i, b, b * 0.74, b * 0.4); return; } const u = (f.u + t * f.v) % 1, a = [2.6, -0.75, 0.5][f.arm] + u * 2.9, k = 0.82 + 0.3 * u, wide = 1 + 1.5 * u, x = cx + Math.cos(a) * sx * k + f.d * wide + 0.05 * Math.sin(t * f.tw + f.a), y = cy + Math.sin(a) * sy * k * 0.92 + f.d * wide * 0.7 + 0.05 * Math.cos(t * f.tw * 0.8 + f.a), b = pw * f.k * Math.sin(Math.PI * clamp(u * 1.02)) ** 0.7 * (0.55 + 0.45 * Math.sin(t * f.tw * 1.7 + f.a)) * 2.6; put(p.array, i, x, y, 0.35 + f.z); put(c.array, i, b, b * 0.72, b * 0.36); }); p.needsUpdate = c.needsUpdate = true; }
  }
}

export class Feathers { // lông vũ rơi chao nghiêng
  constructor(scene, n = scene.lite ? 9 : 13) {
    this.s = scene; const r = rng(17), g = scene.sheet(6, 18, () => 0.17, 1, (x, y, v) => [x + 0.16 * (v - 0.35) ** 2, y - 0.5, 0.16 * (v - 0.5) ** 2 * 2 - 0.9 * x * x + 0.05 * v * v], (p, a, v) => [a / 2 + 0.5, v]);
    const map = scene.tex(drawFeather()), m = scene.mat({ map, side: T.DoubleSide, transparent: true, depthWrite: false, alphaTest: 0.05, roughness: 0.8, emissiveMap: map, emissive: '#b8a888', emissiveIntensity: 0.55 }); this.o = new T.InstancedMesh(g, m, n); this.o.castShadow = true; this.o.frustumCulled = false; this.o.renderOrder = 4; scene.scene.add(this.o); this.power = 0; this.time = 0;
    this.list = Array.from({ length: n }, (_, i) => ({ u: (i * 0.618) % 1, v: 0.045 + r() * 0.03, x: ((i * 0.382 + 0.1) % 1) * 2 - 1, z: 1.8 + r() * 1.0, w: 2.6 + r() * 2.2, a: r() * TAU, size: 0.4 + r() * 0.26, few: i < 5 })); this.M = new T.Matrix4(); this.P = new T.Vector3(); this.S = new T.Vector3(); this.Q = new T.Quaternion(); this.E = new T.Euler();
  }
  step(dt, cx, cy, hw, hh) {
    this.time += dt; const t = this.time, pw = this.power; this.o.visible = pw > 0.01; if (!this.o.visible) return;
    this.list.forEach((f, i) => { const u = (f.u + t * f.v) % 1, q = u * f.w * TAU + f.a, sw = Math.sin(q), k = clamp((pw - (f.few ? 0 : 0.45)) / 0.4) * Math.min(1, Math.min(u, 1 - u) * 9), e = this.E;
      this.P.set(cx + f.x * hw + sw * 0.34, cy + hh + 0.6 - u * (2 * hh + 1.2) + 0.13 * Math.cos(2 * q), f.z + 0.15 * Math.cos(q)); e.set(0.5 + 0.35 * Math.cos(q), 0.75 * Math.cos(q + 0.4), f.a + 0.85 * sw + u * 1.4); this.Q.setFromEuler(e); this.S.setScalar(f.size * k); this.M.compose(this.P, this.Q, this.S); this.o.setMatrixAt(i, this.M); });
    this.o.instanceMatrix.needsUpdate = true;
  }
}
