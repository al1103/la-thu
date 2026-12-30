# Lá thư tay

Trang tĩnh, kèm một Worker nhỏ để có link ngắn. Không cần bước build.

- `zilongdev.tech`: chỉ để tạo thư
- `foryou.zilongdev.tech/k7Qm2xPa`: một lá thư, chỉ có phong bì để ấn, không có chữ giao diện
- `thu.zilongdev.tech`: tên cũ, giữ để link đã gửi vẫn mở được

Ấn vào giấy: gấp lại. Kéo kính lúp trên tờ thư: phóng to chữ. Ấn ra mặt bàn: tung bụi vàng và lông vũ.

Các địa chỉ nằm trong `public/js/config.js` và `wrangler.jsonc`.

## Đưa lên Cloudflare

1. Mở terminal trong thư mục này, chạy `npx wrangler deploy`.
2. Trình duyệt mở ra để bạn đăng nhập Cloudflare và cho phép Wrangler.
3. Wrangler tự tạo kho thư `THU`, đưa trang lên và gắn các địa chỉ.

Nếu nó hỏi có thay bản ghi DNS đang có không thì dừng lại, trả lời `n` và xem bản ghi đó là gì đã. Không đụng tới MX, TXT, Email Routing và Worker của hệ thống mail. Kho thư là kho KV riêng, không dùng chung D1 của mail.

Chạy thử trên máy: `npx wrangler dev`.

## Thư nằm ở đâu

Nội dung thư nằm trong kho KV `THU` của tài khoản Cloudflare, dạng nén, không mã hoá.

- Ai có link đều đọc được. Người vào được tài khoản Cloudflare cũng đọc được.
- Thư ở đó đến khi bạn xoá. Muốn xoá một lá: Storage & Databases, Workers KV, kho của trang, xoá mã 8 ký tự ở cuối link.
- Kho không trả lời thì trang tạo link dài (`#a…`) chứa luôn nội dung thư. Link dài vẫn mở được, không nằm trong kho và không thu hồi được.
- Không sửa `DICT`, cũng không đổi thứ tự `HANDS`, `INKS`, `ENVELOPES` trong `public/js/codec.js` sau khi đã có người dùng: thư cũ sẽ hỏng hoặc sai kiểu.

## Các file

- `worker.js` cất và lấy thư theo mã ngắn
- `public/js/scene.js` cảnh 3D (Three.js), chuyển động mở và gấp
- `public/js/paper.js` vẽ giấy cổ, nét chữ, phong bì viền vàng, mặt bàn
- `public/js/codec.js` nén và mở nội dung thư
- `public/js/ornament.js` hoa văn, huy hiệu, bản đồ sao
- `public/js/props.js` đĩa thiên văn, chìa khoá, con dấu, kính lúp, bụi vàng, lông vũ
- `public/js/sound.js` nhạc hộp nhạc (tự soạn) và tiếng giấy, tạo bằng mã, không dùng file thu âm
- `public/js/sound-work.js` tạo sẵn các tiếng ở luồng riêng để lúc giấy mở không khựng
- `public/_headers` thời gian trình duyệt được giữ phông và thư viện
- `public/js/app.js` giao diện

## Bản quyền

Three.js và fflate: MIT (`public/vendor/`). Phông Ephesis, Great Vibes, Playwrite VN, Mynerve, Square Peg, Oooh Baby, Be Vietnam Pro: SIL OFL 1.1 (`public/fonts/OFL.txt`). Hình còn lại vẽ bằng mã trong dự án này.
