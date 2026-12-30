// Vẽ các bề mặt: tờ giấy cổ có chữ viết tay, phong bì viền vàng, mặt bàn bản đồ sao.
import { corner, flourish, crest, starChart } from './ornament.js';

export const HAND = {
  'bay-buom': { family: 'Thu Tieu De', file: 'tieu-de', size: 76, name: 'Bay bướm', weight: 0 },
  'but-sat': { family: 'Thu But Sat', file: 'but-sat', size: 82, name: 'Bút sắt', weight: 0.7 },
  'viet-voi': { family: 'Thu Viet Voi', file: 'viet-voi', size: 104, name: 'Viết nhanh', weight: 0.7 },
  'nghieng': { family: 'Thu Nghieng', file: 'nghieng', size: 76, name: 'Nghiêng', weight: 1.1 },
  'ngay-thuong': { family: 'Thu Ngay Thuong', file: 'ngay-thuong', size: 67, name: 'Thường ngày', weight: 0 },
  'hoc-tro': { family: 'Thu Hoc Tro', file: 'hoc-tro', size: 53, name: 'Học trò', weight: 0.4 },
};
const TITLE = { family: 'Thu Tieu De', size: 136 };
export const INK = { nau: { color: '#3f2410', name: 'Mực nâu' }, den: { color: '#1f1b1d', name: 'Mực đen' }, xanh: { color: '#142f74', name: 'Mực xanh' }, tim: { color: '#46186f', name: 'Mực tím' } };
export const ENV = {
  'xanh-dem': { paper: '#0f2a5c', liner: '#12203f', name: 'Xanh đêm' },
  'do-ruou': { paper: '#5a1525', liner: '#350a15', name: 'Đỏ rượu' },
  'xanh-ngoc': { paper: '#123f3a', liner: '#0a2724', name: 'Xanh ngọc' },
  'nga': { paper: '#e9dcc0', liner: '#6b1a26', name: 'Trắng ngà' },
};
const GOLD = '#d9ad62';
export const W = 3, H = 2;          // cỡ phong bì
export const CELLS = 14;            // bề ngang tờ thư, tính bằng ô
const CELL = 100;                   // điểm ảnh cho một ô
const LEFT = 1.55, RIGHT = 1.45;    // lề, tính bằng ô
const TOP = (l) => (l.to ? 5.1 : 3.9); // dòng chữ đầu tiên

export function rng(seed) { let a = seed >>> 0 || 1; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h; };
const make = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

const loaded = {};
export function loadHand(key, base = '') { return Promise.all([one('bay-buom', base), one(key, base)]); } // tiêu đề luôn dùng nét bay bướm
function one(key, base) {
  const h = HAND[key];
  return (loaded[key] ??= (async () => {
    const f = new FontFace(h.family, `url(${base}fonts/${h.file}.woff2)`);
    await f.load(); document.fonts.add(f);
  })().catch((e) => { delete loaded[key]; throw e; }));
}

// Ngắt dòng. Trả về các dòng, mỗi dòng là danh sách chữ kèm bề rộng.
let mctx;
export function layout(letter) {
  mctx ??= make(8, 8).getContext('2d');
  const h = HAND[letter.hand], max = (CELLS - LEFT - RIGHT) * CELL;
  mctx.font = `${h.size}px "${h.family}", cursive`;
  const wide = (s) => mctx.measureText(s).width, space = Math.max(wide(' '), h.size * 0.24);
  const lines = [];
  for (const para of letter.body.split('\n')) {
    let line = [], x = 0;
    for (let word of para.split(/ +/).filter(Boolean)) {
      let w = wide(word);
      while (w > max) { // từ dài hơn cả dòng (link, chuỗi liền)
        let n = [...word].length - 1; const ch = [...word];
        while (n > 1 && wide(ch.slice(0, n).join('')) > max - (x ? x + space : 0)) n--;
        if (n <= 1 && x) { lines.push(line); line = []; x = 0; continue; }
        const part = ch.slice(0, n).join(''); line.push([part, x ? x + space : 0]); lines.push(line); line = []; x = 0; word = ch.slice(n).join(''); w = wide(word);
      }
      const at = x ? x + space : 0;
      if (at + w > max) { lines.push(line); line = [[word, 0]]; x = w; } else { line.push([word, at]); x = at + w; }
    }
    lines.push(line);
  }
  const rows = Math.max(17, Math.ceil(TOP(letter) + lines.length + (letter.from ? 1.9 : 0) + 2.3));
  return { lines, rows, signWidth: letter.from ? wide(letter.from) : 0 };
}

function fibres(x, w, h, r, amount, dark = '70,50,30', light = '255,255,255') {
  for (let i = 0, n = (w * h) / 2600; i < n; i++) {
    const px = r() * w, py = r() * h, a = r() * 6.28, l = 4 + r() * 16;
    x.strokeStyle = `rgba(${r() < 0.5 ? dark : light},${amount * (0.4 + r())})`; x.lineWidth = 0.6 + r() * 0.8;
    x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(px + Math.cos(a) * l * 0.5 + r() * 4, py + Math.sin(a) * l * 0.5, px + Math.cos(a + 0.5) * l, py + Math.sin(a + 0.5) * l); x.stroke();
  }
}
function blotch(x, w, h, r, n, rad, col) {
  for (let i = 0; i < n; i++) {
    const px = r() * w, py = r() * h, R = rad * (0.4 + r()), c = col(r, i);
    for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) {
      if (px + dx + R < 0 || px + dx - R > w || py + dy + R < 0 || py + dy - R > h) continue;
      const g = x.createRadialGradient(px + dx, py + dy, 0, px + dx, py + dy, R);
      g.addColorStop(0, c(1)); g.addColorStop(1, c(0)); x.fillStyle = g; x.fillRect(px + dx - R, py + dy - R, R * 2, R * 2);
    }
  }
}

function write(x, word, px, py, hand, ink, r, size) {
  x.save(); x.translate(px, py); x.rotate((r() - 0.5) * 0.022); const k = 1 + (r() - 0.5) * 0.045; x.scale(k, k * (1 + (r() - 0.5) * 0.03));
  x.globalAlpha = 0.93 + r() * 0.07; x.fillStyle = ink; x.fillText(word, 0, 0);
  const lw = hand.weight * (size / hand.size) + r() * 0.5; if (lw > 0.15) { x.lineWidth = lw; x.strokeStyle = ink; x.lineJoin = 'round'; x.strokeText(word, 0, 0); }
  x.restore();
}

// Đường viền xé tay, hơi lượn. Trả về hàm vẽ đường bao tờ giấy.
function deckle(w, h, r) {
  const side = (len, amp) => { const n = Math.max(6, Math.round(len / 9)), a = r() * 9, b = r() * 9, nicks = Array.from({ length: Math.round(len / 330) }, () => [r() * len, 7 + r() * 16, 9 + r() * 24]); return Array.from({ length: n + 1 }, (_, i) => { const t = (i / n) * len; let d = 5 + amp * (0.5 + 0.5 * Math.sin(t / 97 + a)) * (0.5 + 0.5 * Math.sin(t / 41 + b)) + r() * 4.2; for (const [c, q, k] of nicks) d += q * Math.max(0, 1 - Math.abs(t - c) / k); return [t, d]; }); };
  const T = side(w, 6), B = side(w, 6), L = side(h, 7), R = side(h, 7), pts = [...T.map(([t, d]) => [t, d]), ...R.map(([t, d]) => [w - d, t]), ...B.reverse().map(([t, d]) => [t, h - d]), ...L.reverse().map(([t, d]) => [d, t])].filter(([X, Y]) => (X > 14 && X < w - 14) || (Y > 14 && Y < h - 14));
  return (x) => { x.beginPath(); pts.forEach(([X, Y], i) => (i ? x.lineTo(X, Y) : x.moveTo(X, Y))); x.closePath(); };
}
export function paperSheet(rows, scale, blank) {
  const w = CELLS * CELL, h = rows * CELL, c = make(Math.round(w * scale), Math.round(h * scale)), x = c.getContext('2d'), r = rng(rows * 7 + 3), edge = deckle(w, h, rng(rows * 5 + 1));
  x.scale(scale, scale); if (blank) { x.translate(w, 0); x.scale(-1, 1); }
  edge(x); x.fillStyle = '#ecd9b0'; x.fill(); x.save(); x.clip();
  blotch(x, w, h, r, Math.ceil(rows * 2.2), 330, (q) => { const t = q(), col = t < 0.5 ? '196,150,84' : t < 0.8 ? '255,242,208' : '150,104,54', k = t < 0.5 ? 0.2 : t < 0.8 ? 0.3 : 0.12; return (a) => `rgba(${col},${k * a})`; });
  for (let i = 0; i < rows * 14; i++) { const px = r() * w, py = r() * h; x.fillStyle = `rgba(110,68,28,${0.05 + r() * 0.17})`; x.beginPath(); x.ellipse(px, py, 1 + r() * 3.4, 1 + r() * 2.2, r() * 3, 0, 7); x.fill(); }
  // mép sẫm vì cũ
  for (let i = 0; i < 26; i++) { const u = i / 25, lw = 320 * (1 - u) ** 1.9 + 7, a = 0.012 + 0.05 * u ** 3; edge(x); x.lineJoin = 'round'; x.lineWidth = lw; x.strokeStyle = `rgba(116,66,22,${a})`; x.stroke(); }
  fibres(x, w, h, r, 0.075, '96,60,24', '255,244,214'); x.restore();
  return { c, x, w, h };
}

function gilt(x, w, h, seed) { // viền và hoa góc in nhũ vàng trên giấy
  const g = x.createLinearGradient(0, 0, w, h * 0.7); for (let i = 0; i <= 8; i++) g.addColorStop(i / 8, i % 2 ? '#a8742c' : '#7e5018'); x.save(); x.globalAlpha = 0.9; x.fillStyle = x.strokeStyle = g; const m = 62;
  for (const [d, lw] of [[m, 5], [m + 13, 2]]) { x.lineWidth = lw; const q = 215; x.beginPath(); for (const [a, b, c1, e] of [[d + q, d, w - d - q, d], [d + q, h - d, w - d - q, h - d], [d, d + q, d, h - d - q], [w - d, d + q, w - d, h - d - q]]) { x.moveTo(a, b); x.lineTo(c1, e); } x.stroke(); }
  for (const [px, py, t] of [[m - 8, m - 8, 0], [w - m + 8, m - 8, 1], [w - m + 8, h - m + 8, 2], [m - 8, h - m + 8, 3]]) corner(x, px, py, 236, (t * Math.PI) / 2);
  crest(x, w / 2, 232, 134, '#e6d0a2'); x.restore(); return g;
}

export function drawLetter(letter, plan, panels, maxTex, sharp = 1) {
  const scale = Math.min(sharp, maxTex / (plan.rows * CELL)), { c, x, w, h } = paperSheet(plan.rows, scale), hand = HAND[letter.hand], ink = INK[letter.ink].color, r = rng(hash(letter.body) + 11), top = TOP(letter);
  const g = gilt(x, w, h); x.globalCompositeOperation = 'source-atop';
  for (let i = 1; i < panels; i++) { // nếp gấp
    const y = (h * i) / panels, q = x.createLinearGradient(0, y - 30, 0, y + 30); q.addColorStop(0, 'rgba(90,54,20,0)'); q.addColorStop(0.46, 'rgba(90,54,20,.17)'); q.addColorStop(0.5, 'rgba(80,46,16,.32)'); q.addColorStop(0.54, 'rgba(255,246,220,.6)'); q.addColorStop(1, 'rgba(255,246,220,0)'); x.fillStyle = q; x.fillRect(0, y - 30, w, 60);
    for (let k = 0; k < 26; k++) { x.fillStyle = `rgba(255,248,226,${0.2 + r() * 0.35})`; x.beginPath(); x.ellipse(r() * w, y + (r() - 0.5) * 7, 2 + r() * 9, 0.8 + r() * 1.7, 0, 0, 7); x.fill(); } // giấy sờn ở nếp
  }
  x.globalCompositeOperation = 'multiply'; x.textBaseline = 'alphabetic';
  if (letter.to) { x.font = `${TITLE.size}px "${TITLE.family}", cursive`; const wide = x.measureText(letter.to).width, k = Math.min(1, (9.6 * CELL) / wide); x.font = `${TITLE.size * k}px "${TITLE.family}", cursive`; x.textAlign = 'center'; x.fillStyle = '#6b3f12'; x.fillText(letter.to, w / 2, 4.42 * CELL); x.lineWidth = 1.4; x.strokeStyle = '#6b3f12'; x.strokeText(letter.to, w / 2, 4.42 * CELL); x.textAlign = 'left'; }
  x.font = `${hand.size}px "${hand.family}", cursive`; let drift = 0; const base = (row) => row * CELL - 1;
  plan.lines.forEach((line, i) => {
    drift = drift * 0.6 + (r() - 0.5) * 6; const slope = (r() - 0.5) * 0.005;
    for (const [word, at] of line) write(x, word, LEFT * CELL + at + drift + (r() - 0.5) * 3, base(top + i + 0.65) + at * slope + (r() - 0.5) * 4, hand, ink, r, hand.size);
  });
  if (letter.from) {
    const k = Math.min(1.3, (7 * CELL) / plan.signWidth), px = Math.min(7.6 * CELL, w - 1.5 * CELL - plan.signWidth * k), py = base(top + plan.lines.length + 1.75);
    x.font = `${hand.size * k}px "${hand.family}", cursive`; x.save(); x.translate(px, py); x.rotate(-0.035); write(x, letter.from, 0, 0, hand, ink, r, hand.size * k); x.restore();
  }
  x.globalCompositeOperation = 'source-over'; x.fillStyle = g; x.save(); x.globalAlpha = 0.85; flourish(x, w / 2, h - 1.12 * CELL, 150); x.restore();
  return c;
}

// ---------- phong bì ----------
const PW = 1536, PH = 1024, U = PW / W;
function stock(color, seed) {
  const c = make(PW, PH), x = c.getContext('2d'), r = rng(seed); x.fillStyle = color; x.fillRect(0, 0, PW, PH);
  blotch(x, PW, PH, r, 26, 380, (q) => { const d = q() < 0.5; return (a) => `rgba(${d ? '0,0,0' : '255,255,255'},${(d ? 0.12 : 0.045) * a})`; });
  fibres(x, PW, PH, r, 0.05, '0,0,0', '255,255,255'); return { c, x, r };
}
const sx = (X) => (X / W + 0.5) * PW, sy = (Y) => (0.5 - Y / H) * PH;
// Viền nhũ vàng chạy theo mép vạt: tô dày từ ngoài vào rồi khoét lại.
function foil(x, outline, corners, tip, bands = [[17, 5], [33, 2.5]]) {
  const path = () => { x.beginPath(); outline.forEach(([X, Y], i) => (i ? x.lineTo(sx(X), sy(Y)) : x.moveTo(sx(X), sy(Y)))); x.closePath(); }, k = make(PW, PH), y = k.getContext('2d'), P = x; x = y; y.lineJoin = 'round'; y.strokeStyle = y.fillStyle = GOLD;
  y.save(); path(); y.clip(); for (const [d, w] of [...bands].reverse()) { path(); y.globalCompositeOperation = 'source-over'; y.lineWidth = (d + w) * 2; y.stroke(); y.globalCompositeOperation = 'destination-out'; y.lineWidth = d * 2; path(); y.stroke(); if (d === bands[0][0] && bands[1]) { /* giữ dải trong */ } }
  y.restore(); y.globalCompositeOperation = 'source-over'; P.drawImage(k, 0, 0); P.fillStyle = GOLD; for (const [X, Y, s, t] of corners) corner(P, sx(X), sy(Y), s, t); tip?.(P);
}
export function drawFlap(env, outline, corners, tip) { // {map, mask}: ảnh màu và mặt nạ kim loại cho một vạt phong bì
  const { c, x } = stock(ENV[env].paper, 5), g = make(PW, PH), y = g.getContext('2d'); foil(y, outline, corners, tip); x.shadowColor = 'rgba(0,0,0,.45)'; x.shadowBlur = 3; x.shadowOffsetY = 2; x.drawImage(g, 0, 0); x.shadowColor = 'transparent'; return { map: c, mask: metalMask(g) };
}
function metalMask(g) { // kênh lục = độ nhám, kênh lam = kim loại
  const c = make(PW / 2, PH / 2), x = c.getContext('2d'), k = make(PW / 2, PH / 2), y = k.getContext('2d'); y.drawImage(g, 0, 0, PW / 2, PH / 2); y.globalCompositeOperation = 'source-in'; y.fillStyle = 'rgb(0,58,245)'; y.fillRect(0, 0, PW, PH); x.fillStyle = 'rgb(0,225,0)'; x.fillRect(0, 0, PW, PH); x.drawImage(k, 0, 0); return c;
}
export function drawLiner(env) { // lụa lót: ô trám và sao nhỏ nhũ vàng mờ
  const S = 768, c = make(S, S), x = c.getContext('2d'); x.fillStyle = ENV[env].liner; x.fillRect(0, 0, S, S); x.strokeStyle = 'rgba(205,160,88,.4)'; x.lineWidth = 1.6; const n = 8, q = S / n;
  for (let i = -n; i <= n; i++) for (const d of [1, -1]) { x.beginPath(); x.moveTo(i * q + (d < 0 ? S : 0), 0); x.lineTo(i * q + (d < 0 ? 0 : S), S); x.stroke(); }
  x.fillStyle = 'rgba(214,170,98,.75)'; for (let j = 0; j <= n * 2; j++) for (let i = 0; i <= n; i++) { const X = i * q + (j % 2 ? q / 2 : 0), Y = (j * q) / 2; x.beginPath(); for (let k = 0; k < 8; k++) { const a = (k / 8) * 6.2832, R = k % 2 ? 3 : (j % 2 ? 15 : 8); x.lineTo(X + Math.cos(a) * R, Y + Math.sin(a) * R); } x.fill(); }
  fibres(x, S, S, rng(8), 0.04, '0,0,0'); return c;
}
export function drawFront(letter) { // phong bì phẳng, chỉ dùng khi máy không có 3D
  const w = W / 2, h = H / 2, { c, x } = stock(ENV[letter.env].paper, 5); foil(x, [[-w, h], [w, h], [w, -h], [-w, -h]], [[-w + 0.07, h - 0.07, 210, 0], [w - 0.07, h - 0.07, 210, Math.PI / 2], [w - 0.07, -h + 0.07, 210, Math.PI], [-w + 0.07, -h + 0.07, 210, -Math.PI / 2]]);
  x.fillStyle = GOLD; if (letter.to) { x.textAlign = 'center'; let s = 170; x.font = `${s}px "${TITLE.family}", cursive`; s *= Math.min(1, 980 / x.measureText(letter.to).width); x.font = `${s}px "${TITLE.family}", cursive`; x.fillText(letter.to, PW / 2, PH / 2 + s * 0.28); } else crest(x, PW / 2, PH / 2 - 10, 200, ENV[letter.env].paper); return c;
}
export function drawCrest() { // hình nổi cho dấu sáp: sáng là cao
  const S = 512, c = make(S, S), x = c.getContext('2d'); x.fillStyle = '#404040'; x.fillRect(0, 0, S, S); const k = make(S, S), y = k.getContext('2d'); y.fillStyle = '#fff'; crest(y, S / 2, S / 2 + 6, S * 0.4, '#505050'); for (const [b, a] of [[9, 0.55], [3, 0.6]]) { x.save(); x.globalAlpha = a; x.shadowColor = '#fff'; x.shadowBlur = b; x.drawImage(k, 0, 0); x.restore(); } return c;
}

// ---------- mặt bàn ----------
export function drawDesk() { // da xanh đen, vân li ti, lặp liền mép
  const S = 512, c = make(S, S), b = make(S, S), x = c.getContext('2d'), y = b.getContext('2d'), r = rng(77); x.fillStyle = '#14344f'; x.fillRect(0, 0, S, S); y.fillStyle = '#808080'; y.fillRect(0, 0, S, S);
  blotch(x, S, S, r, 40, 120, (q) => { const d = q() < 0.55; return (a) => `rgba(${d ? '4,12,22' : '70,120,150'},${(d ? 0.22 : 0.1) * a})`; });
  blotch(y, S, S, r, 2600, 8, (q) => { const v = q() < 0.5 ? 0 : 255; return (a) => `rgba(${v},${v},${v},${0.34 * a})`; });
  return { map: c, bump: b };
}
export function drawChart(S = 2048) { const c = make(S, S), x = c.getContext('2d'), stars = starChart(x, S, rng(41)); x.globalCompositeOperation = 'destination-in'; const g = x.createRadialGradient(S / 2, S / 2, S * 0.3, S / 2, S / 2, S * 0.5); g.addColorStop(0, '#000'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, S, S); return { map: c, stars }; }
export function drawTarnish() { // đồng cũ: chỗ bóng chỗ xỉn
  const S = 256, c = make(S, S), x = c.getContext('2d'), r = rng(9); x.fillStyle = '#b9b9b9'; x.fillRect(0, 0, S, S); blotch(x, S, S, r, 90, 46, (q) => { const v = q() < 0.6 ? 70 : 255; return (a) => `rgba(${v},${v},${v},${0.24 * a})`; });
  for (let i = 0; i < 260; i++) { const a = r() * 6.28, l = 6 + r() * 26, px = r() * S, py = r() * S; x.strokeStyle = `rgba(255,255,255,${0.05 + r() * 0.14})`; x.lineWidth = 0.7; x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l); x.stroke(); } return c;
}
export function drawGrip() { // gỗ gụ đánh bóng cho cán
  const S = 256, c = make(S, S), x = c.getContext('2d'), r = rng(23); x.fillStyle = '#6e2f1a'; x.fillRect(0, 0, S, S); for (let i = 0; i < 420; i++) { const px = r() * S; x.strokeStyle = r() < 0.6 ? `rgba(38,10,4,${0.06 + r() * 0.2})` : `rgba(190,100,56,${0.05 + r() * 0.14})`; x.lineWidth = 0.6 + r() * 2.4; x.beginPath(); x.moveTo(px, 0); x.bezierCurveTo(px + (r() - 0.5) * 16, S * 0.3, px + (r() - 0.5) * 16, S * 0.7, px, S); x.stroke(); } return c;
}
export function drawGrain() { // thớ giấy: nổi hạt rất nhẹ, lặp liền mép
  const S = 256, c = make(S, S), x = c.getContext('2d'), r = rng(19); x.fillStyle = '#808080'; x.fillRect(0, 0, S, S);
  blotch(x, S, S, r, 260, 13, (q) => { const v = q() < 0.5 ? 0 : 255; return (a) => `rgba(${v},${v},${v},${0.16 * a})`; });
  for (let i = 0; i < 900; i++) { const px = r() * S, py = r() * S, a = r() * 6.28, l = 3 + r() * 9; x.strokeStyle = r() < 0.5 ? 'rgba(255,255,255,.2)' : 'rgba(0,0,0,.2)'; x.lineWidth = 0.7 + r() * 0.8; for (const dx of [-S, 0, S]) for (const dy of [-S, 0, S]) { if (px + dx < -12 || px + dx > S + 12 || py + dy < -12 || py + dy > S + 12) continue; x.beginPath(); x.moveTo(px + dx, py + dy); x.lineTo(px + dx + Math.cos(a) * l, py + dy + Math.sin(a) * l); x.stroke(); } }
  return c;
}
export function drawSoft() { // bóng tiếp xúc: hình chữ nhật mờ mép
  const S = 256, c = make(S, S), x = c.getContext('2d'), I = x.createImageData(S, S), f = (u) => { u = Math.min(1, Math.max(0, u)); return u * u * (3 - 2 * u); };
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const k = (j * S + i) * 4, a = f(Math.min(i, S - 1 - i) / 46) * f(Math.min(j, S - 1 - j) / 46); I.data[k + 3] = 255 * a; } x.putImageData(I, 0, 0); return c;
}

export function drawFeather() { // lông vũ trắng ngà, tơ mịn, gốc tơi
  const S = 256, H2 = 768, c = make(S, H2), x = c.getContext('2d'), r = rng(31), half = (v) => 84 * Math.sin(Math.PI * Math.min(1, v * 0.9 + 0.05)) ** 0.75 * (0.5 + 0.5 * Math.min(1, v * 1.7)); x.lineCap = 'round';
  for (let i = 0; i < 2600; i++) { const v = 0.1 + 0.9 * r() ** 0.92, d = r() < 0.5 ? -1 : 1, y0 = H2 * (1 - v * 0.84) - 8, w = half(1 - v) * (0.86 + r() * 0.16), fluff = v < 0.24 ? 1 - v / 0.24 : 0, up = 74 - 120 * fluff * r(); x.strokeStyle = `rgba(${r() < 0.5 ? '255,250,238' : '236,220,190'},${0.34 + r() * 0.4 - fluff * 0.2})`; x.lineWidth = 1.1 + r() * 1.5; x.beginPath(); x.moveTo(S / 2, y0); x.quadraticCurveTo(S / 2 + d * w * 0.55, y0 - up * 0.25 + fluff * r() * 30, S / 2 + d * w * (1 - fluff * r() * 0.3), y0 - up); x.stroke(); }
  x.strokeStyle = '#d9c08d'; x.lineWidth = 5; x.beginPath(); x.moveTo(S / 2, H2 - 4); x.lineTo(S / 2, H2 * 0.3); x.stroke(); x.lineWidth = 2.4; x.beginPath(); x.moveTo(S / 2, H2 * 0.3); x.lineTo(S / 2, 34); x.stroke(); return c;
}
export function drawSun(S = 1024) { // kênh đỏ: ô cửa sổ hắt xuống bàn; kênh lục: tán lá che nắng. Lặp liền mép.
  const c = make(S, S), x = c.getContext('2d'), w = make(S, S), a = w.getContext('2d'), l = make(S, S), b = l.getContext('2d'), r = rng(52), k = S / 1024;
  const soft = (src, ctx, blur, alpha) => { ctx.save(); ctx.globalAlpha = alpha; ctx.shadowBlur = blur * k; ctx.shadowColor = '#fff'; ctx.shadowOffsetX = 4 * S; ctx.drawImage(src, -4 * S, 0); ctx.restore(); };
  const p = make(S, S), y = p.getContext('2d'); y.fillStyle = '#fff'; y.scale(k, k); // khung cửa 3 x 4 ô, nghiêng theo hướng nắng
  for (const dx of [-1024, 0, 1024]) for (const dy of [-1024, 0, 1024]) { y.save(); y.translate(512 + dx, 512 + dy); y.transform(1, 0.16, -0.34, 1, 0, 0); for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) y.fillRect(-372 + i * 252, -440 + j * 224, 232, 204); y.restore(); }
  a.fillStyle = '#000'; a.fillRect(0, 0, S, S); soft(p, a, 34, 1);
  const q = make(S, S), z = q.getContext('2d'); z.fillStyle = z.strokeStyle = '#fff'; z.scale(k, k); z.lineCap = 'round'; // cành lá trúc
  for (let n = 0; n < 13; n++) { const px = r() * 1024, py = r() * 1024, t = 0.5 + r() * 0.9, len = 220 + r() * 220; for (const dx of [-1024, 0, 1024]) for (const dy of [-1024, 0, 1024]) { if (px + dx < -480 || px + dx > 1504 || py + dy < -480 || py + dy > 1504) continue; const q2 = rng(n * 7 + 3); z.save(); z.translate(px + dx, py + dy); z.rotate(t); z.lineWidth = 5; z.beginPath(); z.moveTo(0, 0); z.quadraticCurveTo(len * 0.5, -len * 0.1, len, 0); z.stroke(); for (let i = 1; i < 8; i++) for (const d of [-1, 1]) { const u = i / 8, L = 62 + q2() * 62; z.save(); z.translate(len * u, -len * 0.2 * u * (1 - u)); z.rotate(d * (0.5 + q2() * 0.45)); z.beginPath(); z.moveTo(0, 0); z.quadraticCurveTo(L * 0.35, -L * 0.15, L, 0); z.quadraticCurveTo(L * 0.35, L * 0.15, 0, 0); z.fill(); z.restore(); } z.restore(); } }
  b.fillStyle = '#000'; b.fillRect(0, 0, S, S); soft(q, b, 15, 0.92);
  const A = a.getImageData(0, 0, S, S), B = b.getImageData(0, 0, S, S).data; for (let i = 0; i < B.length; i += 4) { A.data[i + 1] = 255 - B[i]; A.data[i + 2] = 0; } x.putImageData(A, 0, 0); return c;
}
export function drawRays() { // luồng nắng: vệt sáng dọc, mờ dần hai đầu
  const c = make(256, 256), x = c.getContext('2d'), I = x.createImageData(256, 256), r = rng(14), q = Array.from({ length: 23 }, () => r()), f = (u) => { u *= 22; const i = Math.floor(u), t = u - i; return q[i] + (q[Math.min(22, i + 1)] - q[i]) * t * t * (3 - 2 * t); };
  for (let j = 0; j < 256; j++) for (let i = 0; i < 256; i++) { const u = i / 255, v = j / 255, e = Math.sin(Math.PI * u) ** 1.3 * Math.min(1, v * 4) * (1 - v) ** 1.1, k = (j * 256 + i) * 4, g = 255 * e * (0.12 + 0.88 * f(u) ** 2); I.data[k] = I.data[k + 1] = I.data[k + 2] = g; I.data[k + 3] = 255; } x.putImageData(I, 0, 0); return c;
}
export function drawGlow() {
  const c = make(128, 128), x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, '#fff'); g.addColorStop(0.09, '#fff'); g.addColorStop(0.17, '#8a8a8a'); g.addColorStop(0.42, '#242424'); g.addColorStop(1, '#000');
  x.fillStyle = g; x.fillRect(0, 0, 128, 128); return c;
}
