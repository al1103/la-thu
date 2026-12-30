// Hoa văn vẽ bằng mã: dây lá cuộn, viền đôi, huy hiệu, bản đồ sao. Mỗi hàm chỉ tô bằng màu đang chọn.
const TAU = Math.PI * 2;

// Nét thuôn chạy theo đường cong xoắn dần. w: bề dày, k0→k1: độ cong đầu và cuối.
export function curl(x, px, py, a, len, w, k0, k1, { ball = 1.5, start = 0.35, leaf = 0 } = {}) {
  const n = 46, L = [], R = [], spine = [];
  for (let i = 0; i <= n; i++) { const u = i / n, h = w * (start + (1 - start) * Math.sin(Math.PI * Math.min(1, u * 1.15 + 0.12))) * (1 - 0.45 * u); L.push([px - Math.sin(a) * h, py + Math.cos(a) * h]); R.unshift([px + Math.sin(a) * h, py - Math.cos(a) * h]); spine.push([px, py, a]); const s = len / n; a += (k0 + (k1 - k0) * u * u) / n; px += Math.cos(a) * s; py += Math.sin(a) * s; }
  x.beginPath(); [...L, ...R].forEach(([X, Y], i) => (i ? x.lineTo(X, Y) : x.moveTo(X, Y))); x.closePath(); x.fill();
  if (ball) { x.beginPath(); x.arc(px, py, w * ball, 0, TAU); x.fill(); }
  for (let i = 0; i < leaf; i++) { const [X, Y, A] = spine[Math.round(n * (0.16 + (0.5 * i) / leaf))], d = Math.sign(k1); lobe(x, X, Y, A - d * 0.75, len * (0.2 - i * 0.03), w * 1.7); }
  return [px, py, a];
}
function lobe(x, px, py, a, l, w) { x.save(); x.translate(px, py); x.rotate(a); x.beginPath(); x.moveTo(0, 0); x.bezierCurveTo(l * 0.3, -w * 1.6, l * 0.8, -w * 1.1, l, 0); x.bezierCurveTo(l * 0.7, w * 0.5, l * 0.3, w * 0.9, 0, 0); x.fill(); x.restore(); }

export function corner(x, px, py, s, turn = 0) { // góc trên bên trái, cỡ s
  x.save(); x.translate(px, py); x.rotate(turn); x.scale(s, s);
  for (const f of [0, 1]) { x.save(); if (f) { x.transform(0, 1, 1, 0, 0, 0); }
    curl(x, 0.05, 0.05, 0.1, 1.12, 0.022, 0.1, 15.5, { leaf: 3 }); curl(x, 0.3, 0.1, 0.62, 0.62, 0.018, -0.3, -15.5, { leaf: 2 }); curl(x, 0.12, 0.12, 0.5, 0.52, 0.02, 0.2, 14, { leaf: 2 }); curl(x, 0.62, 0.05, 0.05, 0.42, 0.013, -0.2, 13, { leaf: 1 });
    lobe(x, 0.55, 0.045, -0.05, 0.5, 0.02); x.restore(); }
  lobe(x, 0.1, 0.1, Math.PI / 4, 0.42, 0.045); x.beginPath(); x.arc(0.07, 0.07, 0.036, 0, TAU); x.fill(); x.restore();
}
export function flourish(x, cx, cy, s) { // hoạ tiết ngang đối xứng
  for (const d of [-1, 1]) { x.save(); x.translate(cx, cy); x.scale(d * s, s); curl(x, 0.06, 0, -0.45, 0.72, 0.016, 0.7, 14, { leaf: 3 }); curl(x, 0.1, 0.02, 0.45, 0.5, 0.013, -0.5, -14, { leaf: 2 }); lobe(x, 0.42, -0.005, 0, 0.62, 0.016); x.restore(); }
  x.beginPath(); x.moveTo(cx, cy - 0.075 * s); x.lineTo(cx + 0.05 * s, cy); x.lineTo(cx, cy + 0.075 * s); x.lineTo(cx - 0.05 * s, cy); x.fill();
}

export function crest(x, cx, cy, s, bg) { // huy hiệu tự vẽ: khiên có sao, vương miện, hai cành nguyệt quế, dải lụa
  x.save(); x.translate(cx, cy); x.scale(s, s); const ink = x.fillStyle; x.strokeStyle = ink; x.lineJoin = x.lineCap = 'round';
  const shield = (k) => { x.beginPath(); x.moveTo(-0.3 * k, -0.3 * k); x.quadraticCurveTo(-0.15 * k, -0.25 * k, 0, -0.33 * k); x.quadraticCurveTo(0.15 * k, -0.25 * k, 0.3 * k, -0.3 * k); x.bezierCurveTo(0.34 * k, 0.05 * k, 0.22 * k, 0.27 * k, 0, 0.42 * k); x.bezierCurveTo(-0.22 * k, 0.27 * k, -0.34 * k, 0.05 * k, -0.3 * k, -0.3 * k); x.closePath(); };
  for (const d of [-1, 1]) { x.save(); x.scale(d, 1); x.lineWidth = 0.022; x.beginPath(); x.arc(0, -0.04, 0.6, 0.42 * Math.PI, -0.16 * Math.PI, true); x.stroke(); for (let i = 0; i < 11; i++) { const a = 0.4 * Math.PI - i * 0.052 * Math.PI, X = Math.cos(a) * 0.6, Y = -0.04 + Math.sin(a) * 0.6; lobe(x, X, Y, a - 1.05, 0.2, 0.034); lobe(x, X, Y, a - 2.15, 0.18, 0.032); } x.restore(); }
  shield(1); x.fill(); x.fillStyle = bg; shield(0.88); x.fill(); x.fillStyle = ink; shield(0.8); x.fill();
  x.fillStyle = bg; x.beginPath(); for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU - Math.PI / 2, r = i % 2 ? 0.07 : i % 4 ? 0.13 : 0.215; x.lineTo(Math.cos(a) * r, Math.sin(a) * r); } x.fill(); x.fillStyle = ink; x.beginPath(); x.arc(0, 0, 0.035, 0, TAU); x.fill();
  // vương miện
  x.beginPath(); x.moveTo(-0.25, -0.4); x.lineTo(-0.31, -0.66); x.lineTo(-0.16, -0.53); x.lineTo(0, -0.74); x.lineTo(0.16, -0.53); x.lineTo(0.31, -0.66); x.lineTo(0.25, -0.4); x.quadraticCurveTo(0, -0.46, -0.25, -0.4); x.fill();
  for (const [X, Y, r] of [[-0.31, -0.69, 0.035], [0, -0.785, 0.045], [0.31, -0.69, 0.035]]) { x.beginPath(); x.arc(X, Y, r, 0, TAU); x.fill(); }
  x.fillStyle = bg; for (const X of [-0.14, 0, 0.14]) { x.beginPath(); x.arc(X, -0.47 - (X ? 0 : 0.012), 0.022, 0, TAU); x.fill(); } x.fillStyle = ink;
  // dải lụa
  x.beginPath(); x.moveTo(-0.46, 0.56); x.quadraticCurveTo(0, 0.72, 0.46, 0.56); x.lineTo(0.43, 0.69); x.quadraticCurveTo(0, 0.85, -0.43, 0.69); x.closePath(); x.fill(); for (const d of [-1, 1]) { x.beginPath(); x.moveTo(d * 0.4, 0.62); x.lineTo(d * 0.68, 0.5); x.lineTo(d * 0.61, 0.6); x.lineTo(d * 0.7, 0.68); x.lineTo(d * 0.41, 0.74); x.fill(); }
  x.restore();
}

export function starChart(x, S, r) { // vòng thiên văn mờ, chòm sao; trả về vị trí các ngôi sao sáng
  const stars = [], line = (a, w) => { x.strokeStyle = `rgba(214,176,106,${a})`; x.lineWidth = w; };
  const rings = (cx, cy, list) => { for (const [R, a, w, ticks] of list) { line(a, w); x.beginPath(); x.arc(cx, cy, R, 0, TAU); x.stroke(); for (let i = 0; i < ticks; i++) { const q = (i / ticks) * TAU, l = i % 5 ? 8 : 18; x.beginPath(); x.moveTo(cx + Math.cos(q) * R, cy + Math.sin(q) * R); x.lineTo(cx + Math.cos(q) * (R - l), cy + Math.sin(q) * (R - l)); x.stroke(); } } };
  rings(S * 0.5, S * 0.49, [[S * 0.33, 0.2, 2, 180], [S * 0.338, 0.14, 1.4, 0], [S * 0.27, 0.1, 1.6, 0], [S * 0.43, 0.1, 1.6, 240]]);
  line(0.1, 1.5); for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU + 0.13; x.beginPath(); x.moveTo(S * 0.5 + Math.cos(a) * S * 0.27, S * 0.49 + Math.sin(a) * S * 0.27); x.lineTo(S * 0.5 + Math.cos(a) * S * 0.43, S * 0.49 + Math.sin(a) * S * 0.43); x.stroke(); }
  for (const [e, t] of [[0.5, 0.5], [0.36, -0.7], [0.62, 1.9]]) { line(0.09, 1.6); x.beginPath(); x.ellipse(S * 0.5, S * 0.49, S * 0.4, S * 0.4 * e, t, 0, TAU); x.stroke(); }
  for (const c of [[[0.27, 0.33], [0.32, 0.29], [0.355, 0.335], [0.31, 0.36], [0.27, 0.33]], [[0.24, 0.45], [0.275, 0.47], [0.3, 0.44]], [[0.66, 0.3], [0.7, 0.27], [0.745, 0.29], [0.73, 0.34]], [[0.72, 0.6], [0.76, 0.64], [0.74, 0.69], [0.79, 0.71]], [[0.28, 0.64], [0.25, 0.69], [0.3, 0.72], [0.34, 0.7]], [[0.45, 0.2], [0.49, 0.17], [0.545, 0.19]], [[0.43, 0.8], [0.48, 0.835], [0.54, 0.81], [0.57, 0.84]]]) { line(0.42, 1.8); x.beginPath(); c.forEach(([X, Y], i) => (i ? x.lineTo(X * S, Y * S) : x.moveTo(X * S, Y * S))); x.stroke(); stars.push(...c.map(([X, Y]) => [X, Y])); }
  for (let i = 0; i < 420; i++) { x.fillStyle = `rgba(240,214,160,${0.1 + r() * 0.35})`; x.beginPath(); x.arc(r() * S, r() * S, 0.7 + r() * 1.5, 0, TAU); x.fill(); }
  return stars;
}
