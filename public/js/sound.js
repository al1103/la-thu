// Nhạc hộp nhạc và tiếng giấy, tạo hoàn toàn bằng mã (không dùng file thu âm nào).
// Các hàm tạo mẫu là hàm thuần: nhận tần số lấy mẫu, trả về Float32Array.
import { rng } from './paper.js';

// ---------- bản nhạc: Rê trưởng, nhịp 3/4, tự soạn ----------
// [cao độ MIDI, số móc đơn]; 0 là nghỉ. Mỗi ô nhịp có 6 móc đơn.
const SONG = [
  ['D', [78, 3], [76, 1], [74, 2]], ['Bm', [74, 2], [71, 2], [78, 2]], ['G', [79, 3], [78, 1], [76, 2]], ['A', [76, 4], [0, 2]],
  ['F#m', [78, 2], [81, 2], [85, 2]], ['Bm', [83, 3], [81, 1], [78, 2]], ['Em', [79, 2], [78, 2], [76, 2]], ['A', [73, 1], [76, 5]],
  ['D', [78, 3], [76, 1], [74, 2]], ['Bm', [74, 2], [78, 2], [83, 2]], ['G', [83, 3], [81, 1], [79, 2]], ['A', [81, 4], [78, 2]],
  ['Bm', [78, 2], [74, 2], [71, 2]], ['G', [71, 2], [74, 2], [79, 2]], ['A', [78, 2], [76, 2], [73, 2]], ['D', [74, 6]],
  ['G', [83, 2], [86, 2], [83, 2]], ['A', [81, 4], [76, 2]], ['F#m', [78, 2], [81, 2], [78, 2]], ['Bm', [74, 4], [0, 2]],
  ['G', [79, 2], [83, 2], [79, 2]], ['A', [76, 2], [81, 4]], ['D', [78, 3], [79, 1], [81, 2]], ['D', [78, 6]],
  ['G', [83, 2], [86, 2], [90, 2]], ['A', [88, 3], [85, 1], [81, 2]], ['F#m', [85, 2], [81, 2], [78, 2]], ['Bm', [83, 4], [78, 2]],
  ['Em', [79, 2], [76, 2], [79, 2]], ['A', [78, 2], [76, 2], [73, 2]], ['D', [74, 6]], ['D', [0, 6]],
];
const CHORD = { D: [50, 57, 62, 66], Bm: [47, 54, 62, 66], G: [55, 59, 62, 67], A: [57, 61, 64, 69], 'F#m': [54, 57, 61, 66], Em: [52, 59, 64, 67] };
const STEP = 0.345; // giây cho một móc đơn

export function score() { // danh sách nốt [giây, MIDI, độ mạnh] cho một vòng nhạc
  const r = rng(41), out = []; let t = 0;
  SONG.forEach(([ch, ...tune], bar) => {
    const slow = bar === 15 || bar >= 29 ? 1.08 : 1, s = STEP * slow, c = CHORD[ch].map((n) => n + 12);
    let b = 0; for (const [m, len] of tune) { if (m) out.push([t + b * s + (r() - 0.5) * 0.014, m, (b === 0 ? 0.92 : 0.76) + r() * 0.12]); b += len; }
    (bar === 31 ? [0, 1, 2, 3] : [0, 1, 2, 3, 2, 1]).forEach((k, i) => out.push([t + i * s + (r() - 0.5) * 0.012, c[k], (i ? 0.2 : 0.34) + r() * 0.06]));
    CHORD[ch].slice(0, 3).forEach((n, i) => out.push([t + i * 0.05, n + (i ? 12 : 0), i ? 0.15 : 0.2, 'pad'])); // nền dây ngân êm phía sau
    if (bar % 2 === 0 && bar < 30) out.push([t + 5 * s, c[3] + 12, 0.16]); // tiếng chuông cao lấp lánh
    t += 6 * s;
  });
  return { notes: out.sort((a, b) => a[0] - b[0]), length: t };
}
export function tine(sr, midi) { // một răng lược hộp nhạc được gảy
  const f = 440 * 2 ** ((midi - 69) / 12), tau = 0.95 * Math.sqrt(520 / f), n = Math.floor(sr * Math.min(3.4, tau * 4.6)), o = new Float32Array(n), r = rng(midi), w = (2 * Math.PI) / sr;
  for (let i = 0; i < n; i++) {
    const t = i / sr, a = Math.min(1, t / 0.0016);
    o[i] = a * (0.62 * Math.exp(-t / tau) * Math.sin(w * f * i) + 0.2 * Math.exp(-t / (tau * 0.8)) * Math.sin(w * (f + 0.9) * i + 1) + 0.13 * Math.exp(-t / (tau * 0.36)) * Math.sin(w * f * 2.004 * i)
      + (f * 6.27 < sr * 0.42 ? 0.075 * Math.exp(-t / 0.07) * Math.sin(w * f * 6.27 * i) : 0) + 0.05 * Math.exp(-t / 0.006) * (r() * 2 - 1));
  }
  const fade = Math.floor(sr * 0.05); for (let i = 0; i < fade; i++) o[n - 1 - i] *= i / fade; return o;
}
export function pad(sr, midi) { // một nốt dây dài, vào chậm tan chậm
  const f = 440 * 2 ** ((midi - 69) / 12), L = 4.2, n = Math.floor(sr * L), o = new Float32Array(n), w = (2 * Math.PI) / sr;
  for (let i = 0; i < n; i++) { const t = i / sr, e = Math.sin(Math.PI * Math.min(1, t / L) ** 0.8) ** 1.5; for (const [k, g] of [[0.9975, 0.5], [1.0028, 0.5], [2.001, 0.16], [3.003, 0.05]]) o[i] += 0.5 * e * g * Math.sin(w * f * k * i + k); } return o;
}
export function room(sr, seconds = 3.4) { // vang rộng, như trong một sảnh đá
  const n = Math.floor(sr * seconds), out = [new Float32Array(n), new Float32Array(n)];
  out.forEach((d, c) => { const r = rng(90 + c); let lp = 0; for (let i = 0; i < n; i++) { const t = i / sr, k = 0.18 + 0.5 * Math.exp(-t * 3); lp += k * ((r() * 2 - 1) - lp); d[i] = lp * Math.exp(-t * 1.9) * Math.min(1, t / 0.02); } let e = 0; for (const v of d) e += v * v; e = 1 / Math.sqrt(e); for (let i = 0; i < n; i++) d[i] *= e; });
  return out;
}

// ---------- tiếng giấy ----------
// Giấy kêu là vô số tiếng tách nhỏ, to nhỏ rất chênh nhau, trên nền sột soạt nhẹ.
export function rustle(sr, dur, { seed = 1, rate = 420, bright = 0.5, bed = 0.12, shape = (p) => Math.sin(Math.PI * p) } = {}) {
  const n = Math.floor(sr * dur), o = new Float32Array(n + 1200), r = rng(seed); let lo = 0, hi = 0;
  for (let i = 0; i < n; i++) { const w = r() * 2 - 1; lo += (0.25 + bright * 0.3) * (w - lo); hi += 0.1 * (lo - hi); o[i] += (lo - hi) * bed * shape(i / n) * (0.7 + 0.3 * Math.sin(i / sr * 38 + 3 * Math.sin(i / sr * 11))); }
  for (let i = 0; i < n;) {
    const p = i / n, env = shape(p), amp = env * 0.5 * r() ** 5 + env * 0.02, f = (1300 + r() * 5200 * (0.5 + bright)) * 2 * Math.PI / sr, d = sr * (0.0006 + r() * r() * 0.0045), len = Math.min(1100, Math.floor(d * 6)), ph = r() * 6.28;
    for (let k = 0; k < len; k++) o[i + k] += amp * Math.exp(-k / d) * (0.6 * Math.sin(f * k + ph) + 0.4 * (r() * 2 - 1));
    i += Math.max(1, Math.floor((-Math.log(1 - r() * 0.999) * sr) / (rate * (0.15 + env))));
  }
  return o;
}
export function crack(sr) { // dấu sáp bật ra
  const n = Math.floor(sr * 0.22), o = new Float32Array(n), r = rng(17);
  for (const [at, g] of [[0, 1], [0.021, 0.42], [0.034, 0.24], [0.071, 0.14]]) for (const [f, q, a] of [[410, 0.016, 0.5], [1180, 0.009, 0.42], [2650, 0.005, 0.34], [4700, 0.003, 0.22]]) { const s = Math.floor(at * sr), ff = f * (1 + (r() - 0.5) * 0.2); for (let i = s; i < n; i++) { const t = (i - s) / sr; if (t > q * 8) break; o[i] += 0.55 * g * a * Math.exp(-t / q) * Math.sin(2 * Math.PI * ff * t + 0.6) * Math.min(1, t / 0.0002); } }
  return o;
}
export const FX = {
  lift: (sr) => rustle(sr, 0.75, { seed: 3, rate: 130, bright: 0.2, bed: 0.1 }),
  crack,
  flap: (sr) => rustle(sr, 0.62, { seed: 5, rate: 520, bright: 0.55, bed: 0.12, shape: (p) => (1 - p) ** 0.7 * Math.min(1, p * 9) }),
  slide: (sr) => rustle(sr, 0.95, { seed: 8, rate: 300, bright: 0.75, bed: 0.3, shape: (p) => Math.sin(Math.PI * p ** 0.8) }),
  fold1: (sr) => rustle(sr, 0.42, { seed: 12, rate: 700, bright: 0.7, bed: 0.1, shape: (p) => (1 - p) ** 1.4 * Math.min(1, p * 14) }),
  fold2: (sr) => rustle(sr, 0.46, { seed: 29, rate: 620, bright: 0.5, bed: 0.1, shape: (p) => (1 - p) ** 1.2 * Math.min(1, p * 10) }),
  dust: (sr) => { const n = Math.floor(sr * 1.8), o = new Float32Array(n), r = rng(51); for (let k = 0; k < 13; k++) { const at = Math.floor((0.02 + k * 0.055 + r() * 0.05) * sr), f = 2093 * 2 ** ([0, 2, 4, 7, 9, 12, 14, 16][Math.floor(r() * 8)] / 12), g = 0.1 * (1 - k / 16); for (let i = 0; at + i < n && i < sr * 0.9; i++) { const t = i / sr; o[at + i] += g * Math.exp(-t * 7) * (Math.sin(6.2832 * f * t) + 0.35 * Math.sin(6.2832 * f * 2.76 * t) * Math.exp(-t * 14)); } } return o; },
  shut: (sr) => rustle(sr, 1.2, { seed: 34, rate: 420, bright: 0.45, bed: 0.16, shape: (p) => Math.sin(Math.PI * p) * (0.6 + 0.4 * Math.sin(p * 19)) }),
};
// Lúc nào kêu tiếng gì, theo tiến độ mở thư (0 đến 1).
export const cues = (creases, crease) => [[0.02, 'lift', 0.5], [0.235, 'crack', 0.8], [0.27, 'flap', 0.7], [0.4, 'slide', 0.62], ...Array.from({ length: creases }, (_, i) => [crease(i), i % 2 ? 'fold2' : 'fold1', i < 3 ? 0.75 : 0.5])];

// ---------- phát ----------
const RATE = 44100;
export class Sound {
  prep() { // gọi khi trang đã hiện: tạo sẵn mọi tiếng ở luồng riêng, trước khi có ai ấn
    if (this.work || this.raw) return; this.raw = {};
    try {
      const w = (this.work = new Worker(new URL('./sound-work.js', import.meta.url), { type: 'module' }));
      w.onmessage = ({ data: { key, d } }) => { if (key === 'end') { w.terminate(); return; } this.raw[key] = d; if (key === 'room') this.hall(); };
      w.onerror = () => { this.work = null; this.hall(); }; w.postMessage(RATE);
    } catch { this.work = null; }
  }
  start() { // chỉ gọi được từ một cú chạm, trình duyệt mới cho kêu
    if (this.dead) return;
    try {
      if (!this.ac) {
        this.prep(); const AC = window.AudioContext || window.webkitAudioContext; let ac; try { ac = new AC({ sampleRate: RATE }); } catch { ac = new AC(); }
        this.ac = ac; this.bufs = {}; this.song = score();
        this.out = ac.createDynamicsCompressor(); this.out.threshold.value = -14; this.out.ratio.value = 3; this.out.connect(ac.destination);
        this.fx = ac.createGain(); this.fx.gain.value = 1.15; this.fx.connect(this.out);
        this.verb = ac.createConvolver(); this.verb.normalize = false; const wet = ac.createGain(); wet.gain.value = 0.42; this.verb.connect(wet).connect(this.out); this.hall();
      }
      this.ac.resume?.();
    } catch { this.dead = true; }
  }
  hall() { // gắn tiếng vang khi đã có
    const { ac, verb } = this; if (!ac || !verb || this.echo) return; const d = this.raw?.room || (this.work ? null : room(RATE)); if (!d) return;
    this.echo = true; const ir = ac.createBuffer(2, d[0].length, ac.sampleRate); d.forEach((v, c) => ir.copyToChannel(v, c)); verb.buffer = ir;
  }
  buf(key, make) { // luồng riêng chưa làm xong tiếng này thì trả về null, bỏ qua chứ không bắt hình đứng chờ
    const { ac, bufs } = this; if (bufs[key]) return bufs[key]; const d = this.raw?.[key]?.[0] || (this.work ? null : make(RATE)); if (!d) return null;
    const b = ac.createBuffer(1, d.length, RATE); b.copyToChannel(d, 0); if (this.raw) delete this.raw[key]; return (bufs[key] = b);
  }
  play(name, gain) { if (!this.ac || this.dead) return; const b = this.buf(name, FX[name]); if (!b) return; const s = this.ac.createBufferSource(), g = this.ac.createGain(); s.buffer = b; s.playbackRate.value = 0.94 + Math.random() * 0.12; g.gain.value = gain; s.connect(g).connect(this.fx); s.start(); }
  music(on) {
    if (!this.ac || this.dead) return; const { ac } = this, now = ac.currentTime;
    if (this.bus) { const b = this.bus; clearInterval(this.timer); b.gain.cancelScheduledValues(now); b.gain.setTargetAtTime(0, now, 0.35); setTimeout(() => b.disconnect(), 2500); this.bus = null; }
    if (!on) return;
    const bus = (this.bus = ac.createGain()); bus.gain.value = 0.34; bus.connect(this.out); bus.connect(this.verb);
    let i = 0, base = now + 0.15; const { notes, length } = this.song;
    const feed = () => { while (base + notes[i][0] < ac.currentTime + 0.7) { const [t, m, v, kind] = notes[i], b = kind ? this.buf(`p${m}`, (sr) => pad(sr, m)) : this.buf(`n${m}`, (sr) => tine(sr, m)); if (b) { const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = b; g.gain.value = v; s.connect(g).connect(bus); s.start(Math.max(ac.currentTime, base + t)); } if (++i === notes.length) { i = 0; base += length; } } };
    feed(); this.timer = setInterval(feed, 200);
  }
  pause(hidden) { if (this.ac && !this.dead) hidden ? this.ac.suspend?.() : this.ac.resume?.(); }
}
