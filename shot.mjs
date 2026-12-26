import fs from 'fs';
const [,, url, w, h, out, mode, evalJs] = process.argv;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const base = 'http://127.0.0.1:9222';
async function j(p, m = 'GET') { const r = await fetch(base + p, { method: m }); return r.json(); }
let page = null;
for (let i = 0; i < 40 && !page; i++) {
  try { const list = await j('/json/list'); page = list.find(t => t.type === 'page'); } catch (e) {}
  if (!page) await sleep(250);
}
if (!page) { console.error('no page'); process.exit(1); }
const ws = new WebSocket(page.webSocketDebuggerUrl);
let id = 0; const pend = new Map();
const send = (method, params = {}) => new Promise((res, rej) => {
  const i = ++id; pend.set(i, { res, rej });
  ws.send(JSON.stringify({ id: i, method, params }));
});
await new Promise(r => { ws.onopen = r; });
ws.onmessage = e => {
  const m = JSON.parse(e.data);
  if (m.id && pend.has(m.id)) { const p = pend.get(m.id); pend.delete(m.id); m.error ? p.rej(new Error(JSON.stringify(m.error))) : p.res(m.result); }
};
await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', { width: +w, height: +h, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url });
await sleep(4200);
if (evalJs) { await send('Runtime.evaluate', { expression: evalJs, awaitPromise: true }); await sleep(1200); }
let clip;
if (mode === 'full') {
  const m = await send('Page.getLayoutMetrics');
  const cs = m.cssContentSize;
  clip = { x: 0, y: 0, width: +w, height: Math.min(Math.max(cs.height, +h), 14000), scale: 1 };
}
const shot = await send('Page.captureScreenshot', Object.assign({ format: 'png' }, clip ? { clip, captureBeyondViewport: true } : {}));
fs.writeFileSync(out, Buffer.from(shot.data, 'base64'));
const dims = await send('Runtime.evaluate', { expression: 'innerWidth+"x"+innerHeight+" doc="+document.documentElement.scrollHeight', returnByValue: true });
console.log(out, dims.result.value);
ws.close();
