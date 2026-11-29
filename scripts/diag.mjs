import { chromium } from 'playwright';
import fs from 'node:fs';
const out = [];
const log = (...a) => { out.push(a.join(' ')); console.log(...a); };
const get = async (u) => { try { return await (await fetch(u)).text(); } catch (e) { return 'ERR ' + e.message; } };
log('runner ip info:', (await get('https://ipinfo.io/json')).replace(/\s+/g, ' ').slice(0, 400));
const UA_CHROME = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';
const UA_IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1';
for (const [name, ua] of [['node-default', undefined], ['chrome-ua', UA_CHROME], ['iphone-ua', UA_IPHONE]]) {
  try {
    const r = await fetch('https://www.classkok.com/', { headers: ua ? { 'user-agent': ua, 'accept-language': 'ko-KR,ko;q=0.9', accept: 'text/html,application/xhtml+xml' } : {}, redirect: 'manual' });
    const body = (await r.text()).replace(/\s+/g, ' ');
    log(`fetch[${name}] ${r.status} server=${r.headers.get('server')} via=${r.headers.get('via')} len=${body.length} body=${body.slice(0, 200)}`);
  } catch (e) { log(`fetch[${name}] ERR ${e.message}`); }
}
const browser = await chromium.launch();
for (const [name, opts] of [['pw-default', {}], ['pw-iphone', { userAgent: UA_IPHONE, isMobile: true, viewport: { width: 430, height: 932 }, locale: 'ko-KR' }]]) {
  const ctx = await browser.newContext(opts); const p = await ctx.newPage();
  const seen = [];
  p.on('response', (r) => { if (seen.length < 6) seen.push(`${r.status()} ${r.url().slice(0, 80)}`); });
  try {
    const r = await p.goto('https://www.classkok.com/', { waitUntil: 'domcontentloaded', timeout: 30000 });
    await p.waitForTimeout(3000);
    log(`${name}: status=${r && r.status()} title="${await p.title()}" hasStoreLink=${await p.locator('a', { hasText: '수원' }).count()} headers=${JSON.stringify(r && r.headers()).slice(0, 300)}`);
    log(`${name}: first responses: ${seen.join(' | ')}`);
    log(`${name}: body: ${(await p.evaluate(() => document.body.innerText)).replace(/\s+/g, ' ').slice(0, 160)}`);
  } catch (e) { log(`${name}: ERR ${e.message.slice(0, 150)}`); }
  await ctx.close();
}
await browser.close();
fs.mkdirSync('rawdump', { recursive: true });
fs.writeFileSync('rawdump/diag.txt', out.join('\n'));
