// 클래스콕 (classkok.com): for each store, find the 키즈와플 classes, then read the newest reviews.
// Every class of the program shares one review pool, so the first listed class is enough.
const STORES = [
  { key: 'suwon', label: '수원', place: '클래스콕 수원점' },
  { key: 'unjeong', label: '운정', place: '클래스콕 파주운정점' }
];
const KEYWORD = '키즈와플';
const PAGES = 4; // newest ~40 reviews per store are judged

const clean = (s) => String(s || '').replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
const fmtDate = (s) => { const d = String(s || '').replace(/\D/g, ''); return d.length >= 8 ? `${d.slice(0, 4)}.${d.slice(4, 6)}.${d.slice(6, 8)}` : ''; };


// The store picker is not always on the first screen (it can load late, or the site shows a different landing page),
// so try the home page, then the picker's own address, and say what the page looked like if it still fails.
async function chooseStore(page, store) {
  const link = page.locator('a', { hasText: store.label }).first();
  for (const url of ['https://www.classkok.com/', 'https://www.classkok.com/selectStore.do']) {
    const resp = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 45000 });
    if (resp && resp.status() === 417) throw new Error('BLOCKED: 클래스콕 방화벽이 이 서버의 접속을 거부했습니다 (417)');
    await page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {});
    try { await link.click({ timeout: 15000 }); await page.waitForLoadState('networkidle').catch(() => {}); return; }
    catch { console.error(`store link "${store.label}" not found on ${url} (page: ${page.url()} / "${await page.title().catch(() => '?')}")`); }
  }
  throw new Error('could not choose the store');
}

async function storeReviews(browser, store) {
  // look like an ordinary phone browser: the site's firewall sometimes refuses the default headless one (HTTP 417)
  const ctx = await browser.newContext({
    locale: 'ko-KR', timezoneId: 'Asia/Seoul', viewport: { width: 430, height: 932 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true,
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1',
    extraHTTPHeaders: { 'Accept-Language': 'ko-KR,ko;q=0.9,en-US;q=0.8,en;q=0.7' }
  });
  const page = await ctx.newPage();
  try {
    await chooseStore(page, store);
    await page.goto('https://www.classkok.com/', { waitUntil: 'networkidle' });
    // the home page opens a promo popup that covers the search button
    await page.evaluate(() => { document.querySelectorAll('.main-popup-wrap').forEach((e) => e.remove()); document.querySelector('#popLctrSrch').click(); });
    const input = page.locator('input#search:visible, input[placeholder*="검색"]:visible').first();
    await input.fill(KEYWORD, { timeout: 10000 });
    await input.press('Enter');
    await page.waitForLoadState('networkidle').catch(() => {});
    const lctrNo = await page.$eval('#ulViewThumbnail a[onclick*=fn_moveLctrDetail]', (a) => a.getAttribute('onclick').match(/L\d+/)[0]);
    // opens the class page (the site submits a form, so the page navigates)
    await Promise.all([
      page.waitForNavigation({ waitUntil: 'networkidle', timeout: 30000 }),
      page.evaluate((no) => fn_moveLctrDetail(no), lctrNo).catch(() => {})
    ]);
    const out = [];
    for (let p = 1; p <= PAGES; p++) {
      const res = await page.evaluate(async ({ no, p }) => {
        const r = await fetch('/mlt/selectLctrRvwList.do', {
          method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8', 'X-Requested-With': 'XMLHttpRequest' },
          body: new URLSearchParams({ currentPageNo: String(p), lctrNo: no, sortCd: '01', cstmrId: '' })
        });
        return r.json();
      }, { no: lctrNo, p });
      const list = (res && res.rvwList) || [];
      for (const r of list) {
        out.push({
          id: `classkok-${r.lctrNo}-${r.rvwSrnm}`, source: 'classkok', store: store.key, place: store.place,
          author: r.mshpNm || '', date: fmtDate(r.rgsttDt), title: clean(r.title), body: clean(r.cntnt), rating: Number(r.begAvg) || null,
          photoUrls: (r.rvwImgAtflList || []).map((i) => i && i.publicUrl).filter(Boolean)
        });
      }
      if (list.length === 0) break;
    }
    return out;
  } finally { await ctx.close(); }
}

export async function fetchClasskok(browser) {
  const all = [];
  for (const store of STORES) {
    // the site is sometimes slow or refuses a visit: try up to 3 times before giving up on a store
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        const rows = await storeReviews(browser, store);
        if (rows.length === 0) throw new Error('no reviews came back');
        rows.sort((a, b) => b.date.localeCompare(a.date));
        console.log(`classkok ${store.key}: ${rows.length} reviews, newest ${rows[0] && rows[0].date}`);
        all.push(...rows);
        break;
      } catch (e) {
        console.error(`classkok ${store.key} attempt ${attempt} failed: ${e.message}`);
        if (e.message.startsWith('BLOCKED')) break; // the same server will be refused again
        if (attempt < 3) await new Promise((r) => setTimeout(r, 8000 * attempt));
      }
    }
  }
  return all;
}
