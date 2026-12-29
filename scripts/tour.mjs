// 한국관광공사 국문 관광정보(이용허락범위 제한 없음, 사진은 공공누리 1유형과 3유형)에서 전국 축제와 장소 사진을 받는다.
// 개발계정은 하루 1,000번까지라 읽은 것은 저장해 두고 다시 묻지 않는다. 3유형 사진은 고칠 수 없어 주소 그대로 쓴다.
import { readFile, writeFile } from 'node:fs/promises';
import { cost } from './cost.mjs';
import { isFree } from './culture.mjs';
import { cityOf, sidoOf } from './public-data.mjs';

const API = 'https://apis.data.go.kr/B551011/KorService2';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const text = (v) => String(v ?? '').replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ').trim();
const ymd = (v) => (/^\d{8}$/.test(v ?? '') ? `${v.slice(0, 4)}-${v.slice(4, 6)}-${v.slice(6)}` : '');
const https = (v) => (/^https?:\/\//.test(v ?? '') ? v.replace(/^http:/, 'https:') : '');
const web = (v) => String(v ?? '').match(/https?:\/\/[^\s"'<>]+/)?.[0] ?? '';

async function call(key, op, params) {
  let res;
  try {
    res = await fetch(`${API}/${op}?${new URLSearchParams({ serviceKey: key, MobileOS: 'ETC', MobileApp: 'TodayFree', _type: 'json', ...params })}`, { signal: AbortSignal.timeout(30000) });
  } catch { throw new Error('한국관광공사 자료에 연결하지 못했습니다'); } // 주소에 키가 있어 원래 오류는 남기지 않는다.
  if (res.status === 401 || res.status === 403) throw new Error('관광정보 활용신청이 아직 되지 않았습니다. https://www.data.go.kr/data/15101578/openapi.do');
  if (res.status === 429) throw Object.assign(new Error('한꺼번에 너무 많이 물어 잠시 거절당했습니다'), { busy: true });
  let r;
  try { r = JSON.parse(await res.text()); } catch { throw new Error(`한국관광공사 응답 ${res.status}`); }
  if (r.response?.header?.resultCode !== '0000') throw new Error(`한국관광공사 응답 ${r.response?.header?.resultCode ?? r.resultCode ?? res.status}`);
  return { total: +r.response.body.totalCount || 0, items: [r.response.body.items?.item ?? []].flat() };
}

/** 목록의 한 줄과 소개, 개요를 합쳐 앱의 행사 모양으로 바꾼다. */
export function toTour(r, d = {}) {
  const starts = ymd(r.eventstartdate), ends = ymd(r.eventenddate), title = text(r.title), addr = text(r.addr1);
  if (!title || !starts || !ends || !sidoOf(addr)) return null;
  const fee = text(d.usetimefestival), lat = +r.mapy, lon = +r.mapx;
  const door = /^(?:입장료?|관람료?|축제\s*입장료?)?\s*[:은는]?\s*무료/.test(fee) && !isFree(fee);
  const shown = door ? { free: true, cost: '입장 무료' } : /무료|원/.test(fee) ? cost(fee, isFree(fee)) : { free: false, cost: '요금 확인' };
  return {
    id: `kto-${r.contentid}`, title, name: title, kind: '축제', starts, ends, time: text(d.playtime).slice(0, 60), who: text(d.agelimit), fee, ...shown,
    place: text(d.eventplace) || addr, spot: (text(d.eventplace) || text(r.addr2) || addr).replace(/\([^)]*\)/g, '').split(/,|\//)[0].trim().slice(0, 30), addr,
    sido: sidoOf(addr), gu: cityOf(addr), host: text(d.sponsor1), phone: text(r.tel || d.sponsor1tel).match(/(?<!\d)0(?!1)\d{1,2}-\d{3,4}-\d{4}(?!\d)/)?.[0] ?? '',
    link: web(d.eventhomepage) || web(d.homepage), about: text(d.overview).slice(0, 1500), added: ymd(String(r.createdtime ?? '').slice(0, 8)), closed: [], holidayOff: false, sure: true,
    ...(r.firstimage ? { img: https(r.firstimage), thumb: https(r.firstimage2 || r.firstimage), by: '한국관광공사', ...(r.cpyrhtDivCd === 'Type1' ? {} : { whole: true }) } : {}),
    ...(lat > 33 && lat < 39 && lon > 124 && lon < 132 ? { lat: +lat.toFixed(5), lon: +lon.toFixed(5) } : {}),
  };
}

/** 사진을 찾을 장소 이름. 층이나 홀은 빼고, 너무 흔한 말이면 찾지 않는다. */
export const placeWord = (e) => {
  const w = (e.spot || e.place || '').replace(/\([^)]*\)/g, '').replace(/\s*(?:및|일대|일원|앞|옆|지하|\d+층|대극장|소극장|대공연장|소공연장|전시실|기획전시실|야외무대|다목적홀|문화홀|\d+관).*$/, '').trim();
  return w.length >= 3 && !/온라인|전역|상이|시내$/.test(w) ? w : '';
};
const same = (a, b) => { const f = (s) => s.replace(/[^가-힣a-z0-9]/gi, ''); const x = f(a), y = f(b); return x === y || (y.startsWith(x) && y.length <= x.length + 6) || (x.startsWith(y) && y.length >= 4); };

/** 축제 목록을 돌려주고, 포스터가 없는 행사에는 그 장소의 사진을 넣는다. */
export async function tour(key, file, today, bare, { most = 300, photos = 200, wait = sleep } = {}) {
  let cache = {};
  try { cache = JSON.parse(await readFile(file, 'utf8')); } catch {}
  cache = { list: [], detail: {}, place: {}, ...cache };
  const now = today.replaceAll('-', '');
  // 끝나는 날을 비우면 그날 뒤로 등록된 것을 모두 준다. 이미 시작한 것은 석 달 전부터 찾는다.
  const from = new Date(Date.parse(today) - 120 * 864e5).toISOString().slice(0, 10).replaceAll('-', '');
  try {
    const list = [];
    for (let page = 1; page <= 5; page++) {
      const r = await call(key, 'searchFestival2', { eventStartDate: from, numOfRows: 500, pageNo: page, arrange: 'C' });
      list.push(...r.items);
      if (!r.items.length || list.length >= r.total) break;
    }
    if (!list.length) throw new Error('축제가 0건입니다');
    cache.list = list.filter((x) => (x.eventenddate ?? '') >= now);
    const save = () => writeFile(file, JSON.stringify(cache));
    const live = new Set(cache.list.map((x) => x.contentid));
    for (const id of Object.keys(cache.detail)) if (!live.has(id)) delete cache.detail[id];
    const todo = cache.list.filter((x) => cache.detail[x.contentid]?.at !== x.modifiedtime).sort((a, b) => a.eventstartdate.localeCompare(b.eventstartdate)).slice(0, most);
    let n = 0, bad = 0;
    for (const x of todo) {
      await wait(250);
      try {
        const [a, b] = await Promise.all([call(key, 'detailIntro2', { contentId: x.contentid, contentTypeId: 15 }), call(key, 'detailCommon2', { contentId: x.contentid })]);
        const { overview, homepage } = b.items[0] ?? {};
        cache.detail[x.contentid] = { ...a.items[0], overview, homepage, at: x.modifiedtime };
        if (++n % 20 === 0) await save();
        bad = 0;
      } catch (e) { if (++bad >= 5) { console.error('[축제] 상세:', e.message); break; } await wait(e.busy ? 5000 : 500); }
    }
    let asked = 0;
    for (const w of new Set(bare.map(placeWord).filter(Boolean))) {
      if (cache.place[w] || asked >= photos) continue;
      asked++;
      await wait(250);
      try {
        const r = await call(key, 'searchKeyword2', { keyword: w, numOfRows: 20, arrange: 'O' });
        const hit = r.items.find((x) => x.firstimage && x.cpyrhtDivCd === 'Type1' && x.contenttypeid !== '15' && same(w, text(x.title)));
        cache.place[w] = hit ? { img: https(hit.firstimage), thumb: https(hit.firstimage2 || hit.firstimage) } : { none: 1 };
      } catch (e) { console.error('[장소 사진]', e.message); break; }
    }
    await save();
  } catch (e) { console.error('[축제]', e.message, cache.list.length ? `- 받아 둔 ${cache.list.length}건을 씁니다` : ''); }
  let put = 0;
  for (const e of bare) { const p = cache.place[placeWord(e)]; if (p?.img) { Object.assign(e, p, { by: '한국관광공사', venue: true }); put++; } }
  const out = cache.list.map((x) => toTour(x, cache.detail[x.contentid])).filter((e) => e && e.ends >= today);
  console.log(`[축제] 한국관광공사 ${out.length}건, 장소 사진 ${put}건`);
  return out;
}
