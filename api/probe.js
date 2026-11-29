// Temporary: does 클래스콕 answer this server (region from vercel.json)? Fixed URL only, no parameters.
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1';
export default async function handler(req, res) {
  const out = [];
  for (const [name, headers] of [['default', {}], ['iphone', { 'user-agent': IPHONE, 'accept-language': 'ko-KR,ko;q=0.9' }]]) {
    try {
      const r = await fetch('https://www.classkok.com/', { headers, redirect: 'manual' });
      const t = await r.text();
      out.push({ name, status: r.status, len: t.length, hasStore: t.includes('스타필드'), head: t.slice(0, 100).replace(/\s+/g, ' ') });
    } catch (e) { out.push({ name, error: String(e) }); }
  }
  res.setHeader('cache-control', 'no-store');
  res.status(200).json({ region: process.env.VERCEL_REGION, out });
}
