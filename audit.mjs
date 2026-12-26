import fs from 'fs';
const [,, url, widths] = process.argv;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const base = 'http://127.0.0.1:9222';
const j = async p => (await fetch(base + p)).json();
let page = null;
for (let i = 0; i < 40 && !page; i++) { try { const l = await j('/json/list'); page = l.find(t => t.type === 'page'); } catch (e) {} if (!page) await sleep(250); }
if (!page) { console.error('no page'); process.exit(1); }
const ws = new WebSocket(page.webSocketDebuggerUrl);
let id = 0; const pend = new Map();
const send = (m, p = {}) => new Promise((res, rej) => { const i = ++id; pend.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method: m, params: p })); });
await new Promise(r => { ws.onopen = r; });
ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { const p = pend.get(m.id); pend.delete(m.id); m.error ? p.rej(new Error(JSON.stringify(m.error))) : p.res(m.result); } };
await send('Page.enable');
const out = [];
for (const w of widths.split(',')) {
  await send('Emulation.setDeviceMetricsOverride', { width: +w, height: 900, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url });
  await sleep(4500);
  const r = await send('Runtime.evaluate', { returnByValue: true, awaitPromise: true, expression: `(async()=>{
    const sleep=ms=>new Promise(r=>setTimeout(r,ms));
    const screens=[...new Set([...document.querySelectorAll('#tabs button[data-screen]')].map(b=>b.getAttribute('data-screen')))];
    const res=[];
    for (const s of screens){
      try{ window.__ipcGo(s); }catch(e){}
      await sleep(90);
      const iw=window.innerWidth, dw=document.documentElement.scrollWidth;
      const over=[...document.querySelectorAll('.screen')].filter(x=>x.offsetParent).flatMap(sc=>[...sc.querySelectorAll('*')]).filter(e=>{const r=e.getBoundingClientRect();return r.width>0&&(r.right>iw+2||r.left<-2)}).slice(0,4).map(e=>({t:e.tagName.toLowerCase(),c:(e.className||'').toString().slice(0,36),id:e.id,r:Math.round(e.getBoundingClientRect().right)}));
      const inner=[...document.querySelectorAll('.screen')].filter(x=>x.offsetParent).flatMap(sc=>[...sc.querySelectorAll('*')]).filter(e=>{const cs=getComputedStyle(e);return e.scrollWidth>e.clientWidth+2&&(cs.overflowX==='visible'||cs.overflowX==='clip')&&e.clientWidth>0}).slice(0,3).map(e=>({t:e.tagName.toLowerCase(),c:(e.className||'').toString().slice(0,36),sw:e.scrollWidth,cw:e.clientWidth}));
      if(dw>iw+2||over.length||inner.length) res.push({s,dw,iw,over,inner});
    }
    return res;
  })()` });
  out.push({ w: +w, issues: r.result.value });
}
fs.writeFileSync('/tmp/audit.json', JSON.stringify(out, null, 1));
console.log('screens with issues per width:', out.map(o => o.w + ':' + o.issues.length).join(' '));
ws.close();
