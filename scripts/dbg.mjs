import { chromium } from 'playwright';
import fs from 'node:fs';
import { fetchClasskok } from './reviews/classkok.mjs';
const logs = [];
for (const k of ['log', 'error']) { const o = console[k]; console[k] = (...a) => { logs.push(a.join(' ')); o(...a); }; }
const b = await chromium.launch();
const rows = await fetchClasskok(b);
await b.close();
const have = JSON.parse(fs.readFileSync('src/data/reviews-auto.json', 'utf8')).items.map((r) => r.id);
const out = ['total ' + rows.length];
for (const store of ['suwon', 'unjeong']) {
  const rs = rows.filter((r) => r.store === store);
  out.push(`${store}: ${rs.length} rows`);
  for (const r of rs.slice(0, 14)) out.push(`  ${r.date} ${r.author} len=${r.body.length} rating=${r.rating} photos=${r.photoUrls.length} ${have.includes(r.id) ? 'ALREADY' : 'new'} ${r.title.slice(0, 20)}`);
}
fs.mkdirSync('rawdump', { recursive: true });
fs.writeFileSync('rawdump/dbg.txt', out.join('\n') + '\n--- logs\n' + logs.join('\n'));
