import { spawn } from 'child_process';
const [,, url, w, h, expr] = process.argv;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const base = 'http://127.0.0.1:9223';
const j = async p => (await fetch(base + p)).json();
let page = null;
for (let i = 0; i < 40 && !page; i++) { try { const l = await j('/json/list'); page = l.find(t => t.type === 'page'); } catch (e) {} if (!page) await sleep(250); }
const ws = new WebSocket(page.webSocketDebuggerUrl);
let id = 0; const pend = new Map();
const send = (method, params = {}) => new Promise((res, rej) => { const i = ++id; pend.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method, params })); });
await new Promise(r => { ws.onopen = r; });
ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { const p = pend.get(m.id); pend.delete(m.id); m.error ? p.rej(new Error(JSON.stringify(m.error))) : p.res(m.result); } };
await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', { width: +w, height: +h, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url });
await sleep(4500);
const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
console.log(JSON.stringify(r.result.value, null, 1));
ws.close();
