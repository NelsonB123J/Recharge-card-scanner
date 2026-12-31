const MAX = 1600;
export function draw(source, sx, sy, sw, sh, turn = 0) {
  const k = Math.min(1, MAX / Math.max(sw, sh)), w = Math.round(sw * k), h = Math.round(sh * k);
  const c = document.createElement('canvas'), side = turn % 180 !== 0;
  c.width = side ? h : w; c.height = side ? w : h;
  const x = c.getContext('2d');
  x.translate(c.width / 2, c.height / 2); x.rotate(turn * Math.PI / 180);
  x.drawImage(source, sx, sy, sw, sh, -w / 2, -h / 2, w, h);
  return c;
}
export function toJpeg(canvas) {
  // Mild contrast only: thresholding can destroy thin digit strokes.
  const c = document.createElement('canvas'); c.width = canvas.width; c.height = canvas.height;
  const x = c.getContext('2d'); x.filter = 'contrast(1.15)'; x.drawImage(canvas, 0, 0);
  return new Promise(r => c.toBlob(r, 'image/jpeg', 0.92));
}
