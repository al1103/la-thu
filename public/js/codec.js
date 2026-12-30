// Gói một lá thư vào phần sau dấu # của đường link, và mở ngược lại.
// Phần sau dấu # không được trình duyệt gửi lên máy chủ, nên trang không giữ bản nào của thư.
import { deflateSync, inflateSync, strToU8, strFromU8 } from '../vendor/fflate.min.js';

export const LIMITS = { to: 40, from: 40, body: 2000 };
// KHÔNG đổi thứ tự ba danh sách này, chỉ thêm vào cuối: link đã gửi nhớ vị trí trong danh sách.
export const HANDS = ['viet-voi', 'hoc-tro', 'ngay-thuong', 'nghieng', 'but-sat', 'bay-buom'];
export const INKS = ['tim', 'xanh', 'den', 'nau'];
export const ENVELOPES = ['nga', 'do-ruou', 'xanh-ngoc', 'xanh-dem'];
export const FIRST = { hand: 'bay-buom', ink: 'nau', env: 'xanh-dem' }; // lựa chọn sẵn khi viết thư mới

// Từ điển giúp link ngắn hơn. KHÔNG sửa dòng này: link đã gửi đi cần đúng từ điển này để mở.
const DICT = strToU8('những người không được trong cũng nhiều chúng mình thương nhớ gửi yêu cảm ơn xin lỗi chúc mừng sinh nhật hạnh phúc ngày tháng năm hôm nay bây giờ vẫn luôn bên nhau em anh bạn mẹ bố con ông bà cô thầy thân mến của và là có một cho với như đã sẽ đang rất thật nhé ạ, mà thì để về đi lại này khi nào biết muốn nói viết thư\n\n');

const clean = (s, n) => [...String(s ?? '').normalize('NFC').replace(/\r\n?/g, '\n')
  .replace(/[\u0000-\u0009\u000b-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, ' ')].slice(0, n).join('');
const pick = (list, i) => list[Number.isInteger(i) && i >= 0 && i < list.length ? i : 0];

export function normalize(l) {
  return {
    to: clean(l.to, LIMITS.to).replace(/\n/g, ' ').trim(),
    from: clean(l.from, LIMITS.from).replace(/\n/g, ' ').trim(),
    body: clean(l.body, LIMITS.body).replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim(),
    hand: HANDS.includes(l.hand) ? l.hand : FIRST.hand,
    ink: INKS.includes(l.ink) ? l.ink : FIRST.ink,
    env: ENVELOPES.includes(l.env) ? l.env : FIRST.env,
    day: Number.isInteger(l.day) && l.day > 0 && l.day < 60000 ? l.day : today(),
  };
}

export const today = () => { const d = new Date(); return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5); };

export function encode(letter) {
  const l = normalize(letter);
  const raw = strToU8([1, l.day, HANDS.indexOf(l.hand), INKS.indexOf(l.ink), ENVELOPES.indexOf(l.env), l.to, l.from, l.body].join('\u0001'));
  const z = deflateSync(raw, { level: 9, dictionary: DICT });
  let s = '';
  for (const b of z) s += String.fromCharCode(b);
  return 'a' + btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

// Trả về null khi link hỏng hoặc bị cắt.
export function decode(code) {
  try {
    if (!/^a[\w-]{8,12000}$/.test(code)) return null;
    const bin = atob(code.slice(1).replace(/-/g, '+').replace(/_/g, '/'));
    const f = strFromU8(inflateSync(Uint8Array.from(bin, (c) => c.charCodeAt(0)), { dictionary: DICT })).split('\u0001');
    if (f.length !== 8 || f[0] !== '1' || !f[7].trim()) return null;
    return normalize({ day: +f[1], hand: pick(HANDS, +f[2]), ink: pick(INKS, +f[3]), env: pick(ENVELOPES, +f[4]), to: f[5], from: f[6], body: f[7] });
  } catch { return null; }
}
