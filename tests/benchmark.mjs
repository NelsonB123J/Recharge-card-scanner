// node --env-file=.env tests/benchmark.mjs <folder>
// Folder: upright JPEGs plus truth.json {"a.jpg":"digits"}. Keep it out of git.
import { readFile } from 'node:fs/promises';
import handler from '../api/scan.js';
const dir = process.argv[2], truth = JSON.parse(await readFile(`${dir}/truth.json`));
for (const model of ['@cf/moondream/moondream3.1-9B-A2B', '@cf/qwen/qwen3.8-27b']) {
  process.env.CLOUDFLARE_MODEL = model;
  let exact = 0, wrong = 0, missed = 0, chars = 0, total = 0, ms = 0, n = 0;
  for (const [file, pin] of Object.entries(truth)) {
    const body = await readFile(`${dir}/${file}`), t = Date.now();
    const res = await handler.fetch(new Request('http://x/api/scan', { method: 'POST', headers: { origin: 'http://x', host: 'x', 'content-type': 'image/jpeg', 'x-forwarded-for': String(n++) }, body }));
    const d = await res.json(); ms += Date.now() - t;
    if (!res.ok) { console.log(file, d.reason); missed++; continue; }
    total += pin.length; chars += [...pin].filter((c, i) => d.pin?.[i] === c).length;
    d.pin === pin ? exact++ : d.pin ? wrong++ : missed++;
  }
  console.log({ model, images: n, exact, wrong, missed, charAccuracy: total ? chars / total : 0, avgMs: Math.round(ms / n) });
}
