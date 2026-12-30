// Tạo mẫu âm thanh ở luồng riêng: việc này nặng, làm ở luồng chính thì lúc giấy mở sẽ khựng.
import { FX, tine, pad, room, score } from './sound.js';

const send = (key, ...d) => postMessage({ key, d }, d.map((a) => a.buffer));
self.onmessage = async ({ data: sr }) => {
  for (const k of ['lift', 'crack', 'flap', 'slide', 'fold1', 'fold2']) send(k, FX[k](sr));
  send('room', ...room(sr)); const done = new Set();
  for (const [, m, , kind] of score().notes) { const key = (kind ? 'p' : 'n') + m; if (!done.has(key)) { done.add(key); send(key, (kind ? pad : tine)(sr, m)); } } // theo đúng thứ tự bản nhạc
  send('shut', FX.shut(sr)); send('dust', FX.dust(sr)); send('end');
};
