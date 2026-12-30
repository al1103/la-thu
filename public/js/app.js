import { encode, decode, normalize, today, HANDS, INKS, ENVELOPES, FIRST } from './codec.js';
import { HAND, INK, ENV, loadHand, layout, drawLetter, drawFront } from './paper.js';
import { MAIN, LETTERS, OLD } from './config.js';
import { Sound, cues } from './sound.js';

const $ = (id) => document.getElementById(id), body = document.body, stage = $('stage'), host = location.hostname;
const EMPTY = { to: '', from: '', body: '', ...FIRST };
const LETTER_HOST = host === LETTERS || OLD.includes(host);
// Chạy thử trên máy (localhost) thì link trỏ về chính trang đang mở; còn lại luôn trỏ về miền phụ.
const LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(host), BASE = LOCAL ? `${location.origin}/` : `https://${LETTERS}/`;
const ID = /^\/([2-9a-zA-Z]{8})$/.exec(location.pathname)?.[1]; // link ngắn: tên miền phụ / mã 8 ký tự
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, wide = matchMedia('(min-width: 900px)');

const sound = new Sound();
let scene = null, shown = null, view = '', draft = { ...EMPTY };
try { draft = { ...EMPTY, ...JSON.parse(localStorage.getItem('la-thu-nhap') || '{}') }; } catch { /* không có bản nháp */ }
if (!HANDS.includes(draft.hand)) draft.hand = FIRST.hand; if (!INKS.includes(draft.ink)) draft.ink = FIRST.ink; if (!ENVELOPES.includes(draft.env)) draft.env = FIRST.env;
const keep = () => { try { localStorage.setItem('la-thu-nhap', JSON.stringify(draft)); } catch { /* trình duyệt chặn lưu */ } };

// ---------- khung hình ----------
const isOpen = () => 'open' in body.dataset;
const size = () => [stage.clientWidth || innerWidth, stage.clientHeight || innerHeight]; // cỡ thật của khung, không tính theo cửa sổ vì thanh địa chỉ điện thoại co giãn
function region() {
  const [w, h] = size();
  if (wide.matches && (view === 'write' || view === 'sent')) return { x: 0, y: 0, w: w - 420, h };
  if (view === 'home') return { x: 0, y: 0, w, h: Math.max(160, $('b-create').getBoundingClientRect().top + 14) };
  if (view === 'sent') { const r = $('sent').getBoundingClientRect(); return r.left > 60 ? { x: 0, y: 0, w: r.left, h } : { x: 0, y: 0, w, h: Math.max(160, r.top) }; } // bảng link nằm bên phải khi điện thoại xoay ngang
  return { x: 0, y: 0, w, h };
}
const fit = () => { if (scene) { scene.tail = 'peek' in body.dataset ? 60 : 0; scene.resize(...size(), region(), devicePixelRatio || 1); } };

let job = 0, prime; // prime: chờ nạp xong chương trình vẽ
async function show(letter) { // đưa một lá thư vào cảnh, chờ đúng nét chữ tải xong
  const mine = ++job; shown = letter;
  try { await loadHand(letter.hand); } catch { /* dùng chữ dự phòng */ }
  if (mine !== job) return false;
  if (scene) { scene.setLetter(letter); await prime; if (mine !== job) return false; if (!stage.classList.contains('on')) scene.frame(0); } else flat(); // vẽ xong hình đầu rồi mới hiện
  stage.classList.add('on'); return true;
}
function flat() { // máy không có WebGL: ấn vào phong bì phẳng thì hiện tờ thư phẳng
  if (!shown) return; $('flat').replaceChildren(isOpen() ? drawLetter(shown, layout(shown), 3, 4096) : drawFront(shown)); $('flat').hidden = view === 'write' && !wide.matches && !('peek' in body.dataset);
}
function setOpen(on, speed = 1) {
  const was = isOpen();
  on ? (body.dataset.open = '') : delete body.dataset.open;
  stage.setAttribute('aria-label', view === 'home' ? 'Tạo thư' : on ? 'Gấp thư' : 'Mở thư');
  $('sr').textContent = on && canPress() ? `${shown.to}\n${shown.body}\n${shown.from}` : '';
  const heard = canPress(); if (!heard || !on) sound.music(false); if (heard && !on && was) sound.play('shut', 0.6);
  if (scene) { scene.speed = speed; on ? scene.open() : scene.close(); fit(); } else { flat(); if (heard && on) sound.music(true); }
}
function hear(a, b) { // kêu đúng lúc theo chuyển động mở thư
  if (b <= a || !canPress()) return;
  for (const [at, name, gain] of cues(scene.panels - 1, (i) => scene.crease(i))) if (at > a && at <= b) sound.play(name, gain);
  if (a < 0.58 && b >= 0.58) sound.music(true);
}

// ---------- chuyển màn ----------
function go(next, peek = false) { view = body.dataset.view = next; peek ? (body.dataset.peek = '') : delete body.dataset.peek; stage.tabIndex = next === 'write' ? -1 : 0; fit(); }
let kept; // thư lấy về theo mã ngắn
async function fetchLetter(id) { try { const r = await (window.thuSom || fetch(`/api/thu/${id}`)); window.thuSom = null; return r.ok ? decode(await r.text()) : null; } catch { return null; } }
async function shorten(code) { // gửi thư lên kho, nhận mã ngắn; kho không trả lời thì dùng link dài, vẫn mở được
  try { const r = await fetch('/api/thu', { method: 'POST', body: code, headers: { 'content-type': 'text/plain' } }); if (r.status === 201) { const id = await r.text(); if (/^[2-9a-zA-Z]{8}$/.test(id)) return BASE + id; } } catch { /* mất mạng */ }
  return `${BASE}#${code}`;
}
async function route() {
  const h = location.hash.slice(1); if (ID && !h && kept === undefined) { go('read'); kept = await soon; }
  const l = decode(h) || (h ? null : kept);
  if (LETTER_HOST && !l) { // miền phụ chỉ để mở thư
    if ((!h && !ID) || h === 'viet') { location.replace(`https://${MAIN}/`); return; }
  }
  if (h === 'viet') await compose();
  else if (l || ID || LETTER_HOST) { if (!document.querySelector('[name=robots]')) { const m = document.createElement('meta'); m.name = 'robots'; m.content = 'noindex'; document.head.append(m); } go('read'); setOpen(false); await show(l || normalize(EMPTY)); }
  else { go('home'); setOpen(false); await show(normalize({ ...EMPTY })); }
  fit();
}
async function compose() { fill(); go('write'); if (await show(ghost())) setOpen(true, 1.8); $(wide.matches ? 'f-to' : 'write').focus?.({ preventScroll: true }); }
const nav = (h) => { if (location.hash.slice(1) === h) route(); else location.hash = h; };

// ---------- viết thư ----------
const ghost = () => normalize({ ...draft, day: today() });
const option = (name, key, label, look) => { const l = document.createElement('label'), i = document.createElement('input'); i.type = 'radio'; i.name = name; i.value = key; i.id = `r-${name}-${key}`; i.setAttribute('aria-label', label); l.title = label; l.append(i, look); return l; };
const swatch = (c) => { const i = document.createElement('i'); i.style.background = c; return i; };
$('hands').append(...Object.keys(HAND).slice(0, 4).map((k) => { const b = document.createElement('b'); b.textContent = 'Thương nhớ'; b.style.font = `${HAND[k].size * 0.42}px/46px "${HAND[k].family}", cursive`; return option('hand', k, HAND[k].name, b); }));
$('inks').append(...Object.keys(INK).map((k) => option('ink', k, INK[k].name, swatch(INK[k].color))));
$('envs').append(...Object.keys(ENV).map((k) => option('env', k, ENV[k].name, swatch(ENV[k].paper))));

const form = $('write');
function fill() { for (const k of ['to', 'from', 'body']) form.elements[k].value = draft[k]; for (const k of ['hand', 'ink', 'env']) { const r = $(`r-${k}-${draft[k]}`); if (r) r.checked = true; } $('f-body').classList.remove('bad'); }
let wait = 0;
form.addEventListener('input', (e) => {
  draft[e.target.name] = e.target.value; keep(); $('f-body').classList.remove('bad');
  const end = e.target.id === 'f-body' && e.target.selectionEnd === e.target.value.length;
  clearTimeout(wait); wait = setTimeout(async () => { if (view === 'write' && (await show(ghost())) && end) scene?.scrollBy(1e5); }, e.target.type === 'radio' ? 0 : 160);
});
let sending = false;
form.addEventListener('submit', async (e) => {
  e.preventDefault(); const l = ghost();
  if (!l.body) { $('f-body').classList.add('bad'); $('f-body').focus(); return; }
  if (sending) return; sending = true; $('b-make').disabled = true; clearTimeout(wait);
  try { $('link').value = await shorten(encode(l)); } finally { sending = false; $('b-make').disabled = false; } $('b-copy').textContent = 'Chép link';
  await show(l); go('sent'); setOpen(false); $('b-copy').focus({ preventScroll: true });
});
$('b-peek').onclick = () => { document.activeElement?.blur(); go('write', true); if (!scene) flat(); };
$('b-back').onclick = () => { go('write'); if (!scene) flat(); };

// ---------- gửi ----------
$('b-share').hidden = !navigator.share || !matchMedia('(pointer: coarse)').matches;
$('b-share').onclick = () => navigator.share({ url: $('link').value }).catch(() => {});
$('b-copy').onclick = async () => {
  try { await navigator.clipboard.writeText($('link').value); } catch { $('link').focus(); $('link').select(); if (!document.execCommand?.('copy')) return; }
  $('b-copy').textContent = 'Đã chép'; setTimeout(() => { $('b-copy').textContent = 'Chép link'; }, 1800);
};
$('b-edit').onclick = () => compose();
document.querySelectorAll('.close').forEach((a) => a.addEventListener('click', () => { if (view === 'sent') { draft = { ...EMPTY, from: draft.from, hand: draft.hand, ink: draft.ink, env: draft.env }; keep(); } }));

// ---------- ấn vào thư ----------
const canPress = () => view === 'read' || view === 'sent';
function tap(x, y) { // giấy hay phong bì thì mở hoặc gấp, mặt bàn thì tung bụi vàng
  if (!scene) return; if (isOpen() ? canPress() && scene.hitPaper(x, y) : scene.hit(x, y)) press(); else if (view !== 'write') { sound.start(); sound.play('dust', 0.5); if (!calm) scene.sparkle(); }
}
function press() { if (view === 'home') nav('viet'); else if (canPress()) { sound.start(); setOpen(!isOpen()); } }
let drag = null;
stage.addEventListener('pointerdown', (e) => { if (e.button) return; drag = { id: e.pointerId, y: e.clientY, x: e.clientX, moved: 0, v: 0, at: e.timeStamp, lens: isOpen() && scene?.grab(e.clientX, e.clientY) }; stage.setPointerCapture(e.pointerId); });
stage.addEventListener('pointermove', (e) => {
  if (drag?.id === e.pointerId) {
    const dy = e.clientY - drag.y; drag.moved += Math.abs(dy) + Math.abs(e.clientX - drag.x); const dt = Math.max(1, e.timeStamp - drag.at); drag.v = drag.v * 0.6 + (dy / dt) * 0.4; drag.y = e.clientY; drag.x = e.clientX; drag.at = e.timeStamp;
    if (drag.lens) scene.drag(e.clientX, e.clientY); else if (isOpen()) scene?.scrollBy(-dy, true);
  } else if (e.pointerType === 'mouse' && scene) {
    scene.lookGoal.set((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1); if (!calm) scene.wake?.();
    stage.classList.toggle('can', view !== 'write');
  }
});
stage.addEventListener('pointerup', (e) => {
  if (drag?.id !== e.pointerId) return; const d = drag; drag = null;
  if (d.lens) return; if (d.moved < 10) tap(e.clientX, e.clientY); else if (isOpen() && !calm && e.timeStamp - d.at < 60) scene?.scrollBy(-d.v * 260);
});
stage.addEventListener('pointercancel', () => { drag = null; });
stage.addEventListener('wheel', (e) => { e.preventDefault(); if (isOpen()) scene?.scrollBy(e.deltaMode ? e.deltaY * 32 : e.deltaY); }, { passive: false });
$('flat').addEventListener('click', press);
addEventListener('keydown', (e) => {
  if (/^(INPUT|TEXTAREA|BUTTON|A)$/.test(e.target.tagName)) return;
  if (e.target === stage && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); press(); return; }
  if (!isOpen()) return;
  const step = { ArrowDown: 80, ArrowUp: -80, PageDown: innerHeight * 0.8, PageUp: -innerHeight * 0.8, Home: -1e5, End: 1e5 }[e.key];
  if (step) { e.preventDefault(); scene?.scrollBy(step); } else if (e.key === 'Escape' && canPress()) setOpen(false);
});

// ---------- khởi động ----------
// Tự chuyển màn thay vì để trình duyệt theo link, để chạy đúng cả khi trang bị nhúng trong khung khác.
document.addEventListener('click', (e) => { const a = e.target.closest?.('a[href^="#"]'); if (!a || e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); nav(a.getAttribute('href').slice(1)); });
addEventListener('hashchange', route); document.addEventListener('visibilitychange', () => sound.pause(document.hidden)); addEventListener('resize', fit); window.visualViewport?.addEventListener('resize', fit); if (window.ResizeObserver) new ResizeObserver(fit).observe(stage); wide.addEventListener('change', fit); document.fonts.ready.then(fit);
// Tải thư và nét chữ song song với phần 3D, không chờ nhau.
const soon = ID && !location.hash ? fetchLetter(ID) : null, first = decode(location.hash.slice(1)); (soon || Promise.resolve(first)).then((l) => loadHand((l || FIRST).hand)).catch(() => {});
try { const { LetterScene } = await import('./scene.js'); scene = new LetterScene(stage, { calm, lite: matchMedia('(pointer: coarse)').matches }); scene.onStep = hear; fit(); scene.setLetter(normalize(EMPTY)); prime = scene.ready(); } catch (e) { console.warn('Không dựng được 3D, chuyển sang bản phẳng.', e); scene = null; }
await route(); scene?.run(); scene?.warm(); setTimeout(() => sound.prep(), 300);
