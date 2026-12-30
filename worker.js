// Cất và lấy thư cho link ngắn. Mỗi thư là một dòng trong kho KV: mã 8 ký tự → nội dung đã nén.
// Kho này riêng, không dùng chung với hệ thống mail. Muốn xoá một lá thư: xoá mã đó trong kho.
const ABC = '23456789abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ'; // bỏ các ký tự dễ nhìn nhầm: 0 O 1 l I o
const CODE = /^a[\w-]{8,9000}$/, ID = /^[2-9a-zA-Z]{8}$/;
const say = (text, status = 200) => new Response(text, { status, headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'x-robots-tag': 'noindex' } });
const makeId = () => { let s = ''; while (s.length < 8) for (const b of crypto.getRandomValues(new Uint8Array(16))) if (b < 224 && s.length < 8) s += ABC[b % 56]; return s; };

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(request);
    if (!env.THU) return say('chưa gắn kho thư', 503);
    if (url.pathname === '/api/thu' && request.method === 'POST') {
      if (request.headers.get('origin') !== url.origin) return say('không nhận', 403);
      if (+request.headers.get('content-length') > 9100) return say('thư dài quá', 413);
      const code = await request.text(); if (!CODE.test(code)) return say('thư không hợp lệ', 400);
      const id = makeId(); // 56^8 mã, không lo trùng; hỏi kho trước sẽ khiến kho nhớ là "chưa có" trong một phút
      await env.THU.put(id, code); return say(id, 201);
    }
    const id = url.pathname.slice('/api/thu/'.length);
    if (request.method === 'GET' && url.pathname.startsWith('/api/thu/') && ID.test(id)) { const code = await env.THU.get(id, { cacheTtl: 300 }); return code ? say(code) : say('không có thư này', 404); }
    return say('không có', 404);
  },
};
