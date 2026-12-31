import { NETWORKS, clean, valid, group, recent, remember, forget } from './config.js';
import { draw, toJpeg } from './image.js';
const $ = s => document.querySelector(s);
const video = $('#video'), view = $('#canvas');
let stream, cameras = [], cam = 0, photo, box, start, fromCamera;
const say = t => { $('#status').textContent = t; };
const stop = () => { stream?.getTracks().forEach(t => t.stop()); stream = null; };
const show = id => { for (const s of ['home', 'camera', 'edit']) $('#' + s).hidden = s !== id; if (id !== 'camera') stop(); };

async function openCamera(deviceId) {
  stop(); say(''); $('#result').hidden = true; show('camera');
  try {
    const size = { width: { ideal: 1920 }, height: { ideal: 1080 } };
    const s = await navigator.mediaDevices.getUserMedia({ video: deviceId ? { ...size, deviceId: { exact: deviceId } } : { ...size, facingMode: { ideal: 'environment' } } });
    if ($('#camera').hidden) return s.getTracks().forEach(t => t.stop());
    stream = video.srcObject = s; await video.play();
    cameras = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'videoinput');
    $('#switch').hidden = cameras.length < 2;
  } catch (e) {
    show('home');
    say(e.name === 'NotAllowedError' ? 'Camera permission was denied. Allow it in your browser settings, or upload an image.' : 'The camera is unavailable. Upload an image instead.');
  }
}
function paint() {
  view.width = photo.width; view.height = photo.height;
  const x = view.getContext('2d'); x.drawImage(photo, 0, 0);
  if (box) { x.strokeStyle = '#0b6b4f'; x.lineWidth = Math.max(3, photo.width / 150); x.strokeRect(...box); }
}
function setPhoto(c, camera) { photo = c; box = null; fromCamera = camera; show('edit'); paint(); }
$('#scan').onclick = () => openCamera();
$('#retake').onclick = () => fromCamera ? openCamera() : $('#file').click();
$('#switch').onclick = () => { cam = (cam + 1) % cameras.length; openCamera(cameras[cam].deviceId); };
document.querySelectorAll('.cancel').forEach(b => b.onclick = () => { photo = null; say(''); show('home'); });
$('#shoot').onclick = () => {
  const w = video.videoWidth, h = video.videoHeight;
  if (w) setPhoto(draw(video, w * .04, h * .32, w * .92, h * .36), true);
};
$('#file').onchange = async e => {
  const f = e.target.files[0]; e.target.value = '';
  if (!f) return;
  if (!/^image\/(jpeg|png|webp)$/.test(f.type)) return say('Use a JPEG, PNG or WebP image.');
  if (f.size > 15e6) return say('That image is too large. Use one under 15 MB.');
  try { const b = await createImageBitmap(f); setPhoto(draw(b, 0, 0, b.width, b.height), false); b.close(); say(''); $('#result').hidden = true; }
  catch { say('That image could not be opened.'); }
};
$('#rotate').onclick = () => { photo = draw(photo, 0, 0, photo.width, photo.height, 90); box = null; paint(); };
const point = e => { const r = view.getBoundingClientRect(); const at = (v, max) => Math.min(Math.max(v, 0), 1) * max; return [at((e.clientX - r.left) / r.width, view.width), at((e.clientY - r.top) / r.height, view.height)]; };
view.onpointerdown = e => { start = point(e); view.setPointerCapture(e.pointerId); };
view.onpointermove = e => { if (!start) return; const [x, y] = point(e); box = [Math.min(x, start[0]), Math.min(y, start[1]), Math.abs(x - start[0]), Math.abs(y - start[1])]; paint(); };
view.onpointerup = view.onpointercancel = () => { start = null; if (box && (box[2] < 40 || box[3] < 20)) { box = null; paint(); } };

async function scan(canvas) {
  const res = await fetch('/api/scan', { method: 'POST', headers: { 'Content-Type': 'image/jpeg' }, body: await toJpeg(canvas), signal: AbortSignal.timeout(35000) });
  const data = await res.json().catch(() => null);
  if (!data) throw new Error('The server sent an unexpected response. Try again.');
  if (!res.ok) throw new Error(data.reason);
  return data;
}
$('#read').onclick = async () => {
  const c = box ? draw(photo, ...box) : photo;
  $('#read').disabled = true; say('Reading the card…');
  try {
    let data = await scan(c);
    // One retry, upside down, only when nothing was read.
    if (!data.success) data = await scan(draw(c, 0, 0, c.width, c.height, 180));
    $('#result').hidden = false; $('#code').hidden = true;
    $('#pin').value = data.pin ? group(data.pin) : '';
    say(data.success ? 'PIN read. Verify it before use.' : 'PIN not detected clearly. Retake in better light, or type it below.');
  } catch (e) {
    say(e.name === 'TimeoutError' ? 'The scan timed out. Try again.' : e.name === 'TypeError' ? 'Network connection lost. Check it and try again.' : e.message);
  } finally { $('#read').disabled = false; }
};
function confirmed() {
  const pin = clean($('#pin').value);
  if (!valid(pin)) { say('That PIN looks incomplete. Check the digits.'); return null; }
  remember(pin); list(); return pin;
}
const copy = async (text, msg) => { try { await navigator.clipboard.writeText(text); say(msg); } catch { say('Copy failed. Select the text and copy it.'); } };
$('#copy').onclick = () => { const p = confirmed(); if (p) copy(p, 'PIN copied.'); };
$('#network').append(new Option('Choose network', ''), ...Object.keys(NETWORKS).map(n => new Option(n)));
$('#generate').onclick = () => {
  const t = NETWORKS[$('#network').value];
  if (!t) return say('Choose a network first.');
  const p = confirmed(); if (!p) return;
  const code = t.replace('{pin}', p);
  $('output').value = code; $('#code a').href = 'tel:' + code.replace(/#/g, '%23'); $('#code').hidden = false; say('');
};
$('#copycode').onclick = () => copy($('output').value, 'Code copied.');
$('#pin').oninput = $('#network').onchange = () => { $('#code').hidden = true; };
function list() {
  const pins = recent();
  $('#recent').replaceChildren(...pins.map(p => {
    const li = document.createElement('li'), b = document.createElement('button');
    b.textContent = 'Copy'; b.onclick = () => copy(p, 'PIN copied.'); li.append(group(p), b); return li;
  }));
  if (!pins.length) $('#recent').textContent = 'Nothing saved yet.';
  $('#clear').hidden = !pins.length;
}
$('#clear').onclick = () => { forget(); list(); };
addEventListener('pagehide', stop);
list();
