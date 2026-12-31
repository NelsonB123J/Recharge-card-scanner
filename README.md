# PinScan
## Deploy
1. Cloudflare dashboard, Workers AI, "Use REST API": copy the Account ID and create a token. Stay on Workers Free (no card; requests fail when the daily allowance ends).
2. `git init && git add . && git commit -m "PinScan"`, then push to a private GitHub repo.
3. Vercel, Add New Project, import it (preset: Other, no build command).
4. Settings, Environment Variables: add the three from `.env.example`. Redeploy.

Local: `npx vercel dev`.

## Model choice (checked 30 Dec 2026)
Both accept images; the free pool is 10,000 Neurons/day, shared, reset 00:00 UTC.
List price per million tokens (in/out): Moondream $0.30/$1.00, Qwen $0.45/$3.20.
Estimate only: Moondream about 50 Neurons a scan, Qwen about 120, more if it reasons. A retry doubles it. Check real use in the dashboard.
Moondream is the default on cost. Accuracy is untested: run `tests/benchmark.mjs`.

## Privacy and limits
Photos go to Cloudflare for reading; this app stores and logs none. Up to 3 PINs stay in the browser.
The in-code rate limit is per instance; add a Vercel Firewall rate limit on `/api/scan` for real protection.

## Test on the deployed site
Camera allow and deny, switch, upload, rotate, crop, wrong file type, offline, quota message.
