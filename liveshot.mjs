import fs from 'fs';
const [,, url, w, h, out, preload] = process.argv;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const base = 'http://127.0.0.1:9222';
const j = async p => (await fetch(base + p)).json();
let page = null;
for (let i = 0; i < 40 && !page; i++) { try { const l = await j('/json/list'); page = l.find(t => t.type === 'page'); } catch (e) {} if (!page) await sleep(250); }
const ws = new WebSocket(page.webSocketDebuggerUrl);
let id = 0; const pend = new Map();
const send = (m, p = {}) => new Promise((res, rej) => { const i = ++id; pend.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method: m, params: p })); });
await new Promise(r => { ws.onopen = r; });
ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { const p = pend.get(m.id); pend.delete(m.id); m.error ? p.rej(new Error(JSON.stringify(m.error))) : p.res(m.result); } };
await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', { width: +w, height: +h, deviceScaleFactor: 1, mobile: false });
if (preload === 'demo') {
  const src = "try{var x=new XMLHttpRequest();x.open('GET','preview/demo.js',false);x.send(null);(new Function(x.responseText))();}catch(e){}";
  await send('Page.addScriptToEvaluateOnNewDocument', { source: src });
}
await send('Page.navigate', { url });
await sleep(5000);
const shot = await send('Page.captureScreenshot', { format: 'png' });
fs.writeFileSync(out, Buffer.from(shot.data, 'base64'));
const d = await send('Runtime.evaluate', { expression: 'innerWidth+"x"+innerHeight+" doc="+document.documentElement.scrollHeight+" title="+document.title', returnByValue: true });
console.log(out, d.result.value);
ws.close();
