import { clean, valid } from '../js/config.js';
const PROMPT = `This is a Nigerian recharge card label; it may be rotated or upside down. Find the recharge PIN: usually labelled "PIN", in large bold digits, often split by hyphens or spaces. It is NOT the serial (S/N), sequence (SEQ), phone number, date, price or dialling code. Never guess or fill in a digit. Reply with JSON only: {"pin":"digits","sure":true}. If any digit is unclear or the PIN is incomplete: {"pin":null,"sure":false}`;
const hits = new Map(); // best effort: resets per server instance
const reply = (status, body) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
const fail = (status, reason) => reply(status, { success: false, pin: null, needs_review: true, reason });

// To change provider, replace this one function.
async function readImage(dataUri) {
  const { CLOUDFLARE_ACCOUNT_ID: id, CLOUDFLARE_API_TOKEN: token } = process.env;
  const model = process.env.CLOUDFLARE_MODEL || '@cf/moondream/moondream3.1-9B-A2B';
  const input = model.includes('moondream')
    ? { task: 'query', image: dataUri, question: PROMPT, reasoning: false, temperature: 0, max_tokens: 100 }
    : { messages: [{ role: 'user', content: [{ type: 'text', text: PROMPT }, { type: 'image_url', image_url: { url: dataUri } }] }], temperature: 0, max_tokens: 300, chat_template_kwargs: { enable_thinking: false } };
  const res = await fetch(`https://api.cloudflare.com/client/v4/accounts/${id}/ai/run/${model}`, { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify(input), signal: AbortSignal.timeout(25000) });
  if (res.status === 429) throw Object.assign(new Error(), { quota: true });
  if (!res.ok) throw new Error('provider ' + res.status);
  const { result } = await res.json();
  return result.answer ?? result.choices?.[0]?.message?.content ?? result.response;
}
export function parse(text) {
  try {
    const d = typeof text === 'object' ? text : JSON.parse(text.match(/\{[\s\S]*\}/)[0]);
    const pin = clean(d.pin);
    return d.sure === true && typeof d.pin === 'string' && valid(pin) ? pin : null;
  } catch { return null; }
}
export default {
  async fetch(req) {
    if (req.method !== 'POST') return fail(405, 'Method not allowed.');
    const origin = req.headers.get('origin');
    if (!origin || new URL(origin).host !== req.headers.get('host')) return fail(403, 'Request not allowed.');
    const ip = req.headers.get('x-forwarded-for') || '', now = Date.now();
    const times = (hits.get(ip) || []).filter(t => now - t < 60000);
    if (times.length >= 8) return fail(429, 'Too many scans. Wait a minute.');
    hits.set(ip, [...times, now]);
    if (req.headers.get('content-type') !== 'image/jpeg') return fail(415, 'Unsupported image format.');
    if (Number(req.headers.get('content-length')) > 3e6) return fail(413, 'Image too large.');
    const bytes = Buffer.from(await req.arrayBuffer());
    if (bytes.length > 3e6) return fail(413, 'Image too large.');
    if (bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff) return fail(400, 'That is not a valid image.');
    try {
      const pin = parse(await readImage('data:image/jpeg;base64,' + bytes.toString('base64')));
      return reply(200, { success: !!pin, pin, needs_review: true, reason: pin ? null : 'Unable to confidently identify the complete PIN' });
    } catch (e) {
      return e.quota ? fail(429, 'The free scan limit is used up or busy. Try again later.') : fail(502, 'The AI service is unavailable. Try again shortly.');
    }
  }
};
