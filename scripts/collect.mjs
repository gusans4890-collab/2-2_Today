// 서울시 공식 공개 데이터(공공누리 1유형, 출처표시)에서 무료 행사를 모으고
// 직접 확인한 브랜드 혜택과 합쳐 public/feed.json 을 만든다.
import { readFile, writeFile, mkdir, rename } from 'node:fs/promises';
import { booking } from './book.mjs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { applyChecked, canAsk, fixKnown } from './checked.mjs';
import { culture } from './culture.mjs';
import { readKey } from './key.mjs';
import { publicData } from './public-data.mjs';
import { addWeather, toAreas } from './weather.mjs';
import { cost } from './cost.mjs';
import { twins } from './twin.mjs';
import { tour } from './tour.mjs';
import { addThumbs } from './thumbs.mjs';
import { whoWith } from './with.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PAGE = 'https://data.seoul.go.kr/dataList/dataView.do';
const ROWS = 1000;
const PAGES = 5; // 최근 등록된 5,000건
const AHEAD_DAYS = 30;

export const seoulDate = (d = new Date()) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul' }).format(d);

const addDays = (ymd, n) =>
  new Date(Date.parse(`${ymd}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10);

const clean = (v) => (!v || v === 'null' ? '' : String(v).replace(/\s+/g, ' ').trim());
const httpUrl = (v) => (/^https?:\/\//.test(clean(v)) ? clean(v) : '');

// 응답은 따옴표 없는 키를 쓰는 옛 형식이라 표준 JSON으로 바꿔 읽는다.
export function parseRows(text) {
  const start = text.indexOf('list:[');
  if (start < 0) throw new Error('데이터 형식이 바뀌었습니다');
  const body = text
    .slice(start + 5, text.lastIndexOf(']') + 1)
    .replace(/([{,])([A-Z_]+):"/g, '$1"$2":"')
    .replace(/,\s*\]$/, ']')
    .replace(/[\u0000-\u001f]/g, ' ');
  return JSON.parse(body);
}

const DAYS = '일월화수목금토';
const TOKEN = /(?<![가-힣\d])([일월화수목금토])(?:요일)?(?![가-힣])(?:\s*([-~])\s*([일월화수목금토])(?:요일)?(?![가-힣]))?/g;
function daysIn(text) {
  const out = new Set();
  for (const m of text.matchAll(TOKEN)) {
    let d = DAYS.indexOf(m[1]);
    const end = m[3] ? DAYS.indexOf(m[3]) : d;
    for (; ; d = (d + 1) % 7) { out.add(d); if (d === end) break; }
  }
  return out;
}
// 쉬는 요일(0=일)을 읽는다. 쉰다고 적힌 요일과, 여는 요일이 적혀 있을 때 빠진 요일이다.
export function closedDays(time) {
  let t = clean(time)
    .replace(/(?:\d+\.\s*)+(?:\([일월화수목금토]\))?/g, ' ') // 날짜는 요일이 아니다
    .replace(/\d+\s*월(?:\s*\d+\s*일)?/g, ' ')
    .replace(/휴관일\s*:?\s*([^/※()\d]*)/g, '$1 휴관 ')
    .replace(/공휴일/g, ' ').replace(/평일|주중/g, '월-금').replace(/주말/g, '토,일');
  if (/상이|별도|격주|매일/.test(t)) return [];
  const closed = new Set();
  t = t.replace(/[^()\/※|｜\d]*(?:휴관|휴무|휴실)/g, (part) => {
    daysIn(part.replace(/및/g, ' ')).forEach((d) => closed.add(d));
    return ' ';
  });
  const open = /연장|야간개|참고|참조/.test(t) ? new Set() : daysIn(t);
  if (open.size) for (let d = 0; d < 7; d++) if (!open.has(d)) closed.add(d);
  return closed.size === 7 ? [] : [...closed].sort();
}

// 원본에 위도와 경도가 바뀌어 들어온 행이 있어 값의 범위로 구분한다.
export function point(r) {
  const v = [Number(r.LAT), Number(r.LOT)];
  const lat = v.find((x) => x > 33 && x < 39);
  const lon = v.find((x) => x > 124 && x < 132);
  return lat && lon ? { lat: +lat.toFixed(5), lon: +lon.toFixed(5) } : {};
}

// 목록에서 읽기 쉬운 짧은 이름과 장소. 원래 제목은 상세 화면에 그대로 보여 준다.
const HOST = /(?:재단|본부|구|구청|서울시|위원회|공단)$/;
export function shortName(title) {
  const venue = title.match(/^\[([^\]]+)\]\s*/);
  const rest = venue ? title.slice(venue[0].length).trim() : title;
  if (!rest) return title;
  if (rest.length > 32) {
    // 긴 제목은 괄호로 묶인 행사 고유 이름만 쓴다.
    const names = [...rest.matchAll(/\[([^\[\]]+)\]|《([^《》]+)》|〈([^〈〉]+)〉|「([^「」]+)」/g)].map((m) => m[1] ?? m[2] ?? m[3] ?? m[4]);
    const name = names.reverse().find((n) => n.length >= 5 && n.length <= 34);
    if (name) return name.trim();
  }
  return /^\[[^\[\]]+\]$/.test(rest) ? rest.slice(1, -1) : rest;
}
export function shortPlace(place, title) {
  const venue = title.match(/^\[([^\]]+)\]/)?.[1] ?? '';
  const trim = (x) => x.replace(/\([^)]*\)?/g, ' ').split(/,|·|\s(?:지하\s*)?B?\d+(?:~\d+)?층|\sB\d/)[0].replace(/^서울시립\s+/, '').replace(/\s+/g, ' ').trim();
  const p = trim(place);
  const bad = !p || /^\d|\d:\d\d|^지하|^B\d/.test(p);
  // 주최한 곳과 실제로 열리는 곳이 다르면 열리는 곳을 쓴다.
  if (!bad && /디자인플라자|전시관|시청|대학교/.test(p) && !p.includes(trim(venue))) return p;
  if (venue && (bad || !HOST.test(venue))) return trim(venue);
  return bad ? place : p;
}

/** 아이폰은 https 사진만 연다. */
export const photo = (v) => httpUrl(v).replace(/^http:/, 'https:');
export function toEvent(r) {
  const link = httpUrl(r.HMPG_ADDR) || httpUrl(r.ORG_LINK);
  const e = {
    id: 'seoul-' + ((r.HMPG_ADDR || '').match(/cultcode=(\d+)/)?.[1] ?? clean(r.TITLE) + clean(r.STRTDATE)),
    title: clean(r.TITLE),
    name: shortName(clean(r.TITLE)),
    spot: shortPlace(clean(r.PLACE), clean(r.TITLE)),
    kind: clean(r.CODENAME).replace(/^축제-.*/, '축제'),
    gu: clean(r.GUNAME),
    place: clean(r.PLACE),
    starts: clean(r.STRTDATE).slice(0, 10),
    ends: clean(r.END_DATE).slice(0, 10),
    time: clean(r.PRO_TIME),
    who: clean(r.USE_TRGT),
    added: clean(r.RGSTDATE).slice(0, 10),
    closed: closedDays(r.PRO_TIME),
    holidayOff: /공휴일[^\/\d]*(?:휴관|휴무|휴실)/.test(clean(r.PRO_TIME)),
    link,
    ...booking(httpUrl(r.ORG_LINK)),
    sido: '서울',
    addr: '',
    fee: clean(r.USE_FEE).replace(/^null$/, '') || (reallyFree(r) ? '무료' : ''),
    ...cost(clean(r.USE_FEE), reallyFree(r)),
    host: clean(r.ORG_NAME),
    // 개인 휴대전화로 보이는 번호는 싣지 않는다.
    phone: clean(r.INQUIRY).match(/(?<!\d)0(?!1)\d{1,2}-\d{3,4}-\d{4}(?!\d)/)?.[0] ?? '',
    about: [...new Set([clean(r.PROGRAM), clean(r.ETC_DESC)])].filter((x) => x.length > 5).join('\n\n').slice(0, 1500),
    ...(clean(r.PLAYER).length > 1 ? { cast: clean(r.PLAYER).slice(0, 200) } : {}),
    img: photo(r.MAIN_IMG),
    ...point(r),
  };
  return { ...e, withs: whoWith(e, clean(r.THEMECODE)) };
}

// 무료로 표시돼 있어도 요금 칸에 금액이 있으면 뺀다.
export const reallyFree = (r) => r.IS_FREE === '무료' && !/[1-9][\d,]*\s*(?:천|만)?\s*원/.test(clean(r.USE_FEE));

/** quick는 전국 행사 상세를 새로 읽지 않고 목록부터 빨리 만든다. */
export async function collect({ quick = false } = {}) {
  const today = seoulDate();
  const limit = addDays(today, AHEAD_DAYS);
  const seen = new Map();
  let rowsRead = 0;
  for (let i = 0; i < PAGES; i++) {
    const q = new URLSearchParams({ onepagerow: ROWS, infId: 'OA-15486', srvType: 'S', serviceKind: 1, pageNo: 1 + i * 10, ibpage: 1 + i * 10 });
    const res = await fetch(`${PAGE}?${q}`, { signal: AbortSignal.timeout(60000) });
    if (!res.ok) throw new Error(`서울 열린데이터광장 응답 ${res.status}`);
    const rows = parseRows(await res.text());
    rowsRead += rows.length;
    for (const r of rows) {
      const e = toEvent(r);
      // 온라인으로만 하는 것은 갈 수 있는 행사가 아니다.
      if (/온라인|팟캐스트|연장 운영 안내/.test(e.title) || /온라인/.test(e.place)) continue;
      if (!e.title || !e.link || e.ends < today || e.starts > limit) continue;
      if (!seen.has(e.id)) seen.set(e.id, e);
    }
    await new Promise((r) => setTimeout(r, 800));
  }
  if (!seen.size) throw new Error('무료 행사가 0건이라 저장하지 않습니다');
  const { items, weekly } = JSON.parse(await readFile(path.join(root, 'data/brands.json'), 'utf8'));
  const open = await publicData(path.join(root, 'data/public.json'), today);
  const known = JSON.parse(await readFile(path.join(root, 'data/checked.json'), 'utf8'));
  open.shows = applyChecked(open.shows.filter(canAsk), known.shows);
  open.festivals = applyChecked(open.festivals.filter(canAsk), known.festivals);
  // 인증키가 있는 PC에서만 전국 행사를 더한다. 실패해도 나머지 목록은 만든다.
  const key = await readKey();
  const wide = key ? await culture(key, path.join(root, 'data/culture-cache.json'), today, limit, quick ? { most: 0 } : {}).then((l) => fixKnown(l, { ...known.festivals, ...known.shows })).catch((e) => { console.error('[전국 행사]', e.message); return []; }) : [];
  const live = (e) => e.ends >= today && e.starts <= addDays(today, 45);
  // 공공자료에 없는 큰 행사는 주최 측 발표나 보도로 확인한 것만 data/picks.json에 적는다.
  const picks = JSON.parse(await readFile(path.join(root, 'data/picks.json'), 'utf8')).map((e) => ({ closed: [], holidayOff: false, who: '', added: e.checked, host: '', phone: '', time: '', ...cost(e.fee, /^무료/.test(e.fee)), ...(e.fee ? {} : { cost: '요금 확인' }), ...e }));
  // 서울은 두 자료에 다 있는 행사가 많다. 앞말과 기호를 뗀 이름이 겹치고 날짜도 겹치면 서울시 자료만 남긴다.
  const core = (e) => e.title.replace(/^\s*(?:\[[^\]]*\]\s*(?=\S))+/, '').replace(/연극|뮤지컬|콘서트|전시|대학로|내한공연|앵콜|20\d\d/g, '').replace(/[^가-힣a-z0-9]/gi, '').toLowerCase();
  const mine = [...picks, ...seen.values()].filter((e) => e.sido === '서울').map((e) => [core(e), e]);
  const first = [...picks, ...seen.values()];
  const twice = (e) => { const c = core(e); return first.some((x) => twins(x, e)) || e.sido === '서울' && c.length >= 2 && mine.some(([m, x]) => (m === c || (Math.min(m.length, c.length) >= 4 && (m.includes(c) || c.includes(m)))) && x.starts <= e.ends && e.starts <= x.ends); };
  const same = new Set();
  const events = [...picks, ...seen.values(), ...wide, ...open.shows].filter((e) => {
    const k = `${e.sido}|${e.name.replace(/[^가-힣a-z0-9]/gi, '')}|${e.starts}`;
    // 날짜를 확인하지 못한 행사(sure가 false)는 싣지 않는다.
    return live(e) && e.sure !== false && (/^(?:seoul|pick)-/.test(e.id) || (e.id.startsWith('kcisa-') ? !twice(e) : e.sido !== '서울')) && !same.has(k) && same.add(k);
  });
  // 같은 축제가 두 자료에 있으면 직접 확인한 것, 한국관광공사, 표준데이터 순서로 하나만 남긴다.
  const plainName = (e) => e.name.replace(/20\d\d년?|제\s*\d+회/g, '').replace(/[^가-힣a-z0-9]/gi, '');
  // 포스터가 없으면 손으로 고른 장소 사진을 넣는다. 찍은 사람과 이용 조건은 상세 화면에 적는다.
  const spots = JSON.parse(await readFile(path.join(root, 'data/places.json'), 'utf8'));
  for (const e of [...events, ...open.festivals]) {
    const p = e.img ? null : spots.find((x) => x.spot === e.spot);
    if (p) Object.assign(e, { img: `/place/${p.out}.webp`, thumb: `/place/${p.out}.webp`, by: `${p.by}, ${p.license}, 위키미디어 공용. 크기를 줄이고 잘랐어요`, byLink: `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(p.file)}`, venue: true });
  }
  const bare = [...events, ...open.festivals].filter((e) => !e.img);
  const fests = fixKnown(key ? await tour(key, path.join(root, 'data/tour-cache.json'), today, bare, quick ? { most: 0, photos: 0 } : {}) : [], known.festivals);
  // 이름이 같고 지역도 같거나 한쪽에 지역이 없으면 같은 축제다. 버리는 쪽에만 사진이 있으면 사진은 남긴다.
  const kept = [...events], festivals = [];
  for (const e of [...open.festivals, ...fests].filter((e) => e.sure !== false && live(e))) {
    // 해맞이는 자료마다 이름이 달라, 같은 날 같은 구에서 하면 같은 행사로 본다.
    const sun = (x) => /해맞이|일출/.test(x.name) && x.starts === x.ends;
    const twin = kept.find((x) => (plainName(x) === plainName(e) && (!x.sido || !e.sido || x.sido === e.sido)) || twins(x, e) || (e.gu && sun(x) && sun(e) && x.gu === e.gu && x.sido === e.sido && x.starts === e.starts));
    if (!twin) { kept.push(e); festivals.push(e); continue; }
    if (e.img && (!twin.img || twin.venue)) { delete twin.venue; delete twin.byLink; Object.assign(twin, { img: e.img, thumb: e.thumb, by: e.by, ...(e.whole ? { whole: true } : {}) }); }
    if (!twin.sido) Object.assign(twin, { sido: e.sido, gu: e.gu });
  }
  const areas = toAreas([...events, ...open.markets, ...festivals]);
  if (key) await addWeather(key, areas).catch((e) => console.error('[날씨]', e.message));
  const feed = {
    generatedAt: new Date().toISOString(),
    source: '서울특별시 문화행사 정보(서울 열린데이터광장, 공공누리 1유형), 전국공연행사정보표준데이터(공공데이터포털)' + (wide.length ? ', 한눈에보는문화정보(한국문화정보원)' : '') + (fests.length ? ', 국문 관광정보(한국관광공사)' : ''),
    brands: items.filter((b) => !b.ends || b.ends >= today),
    weekly,
    events: events.map((e) => ({ ...cost(e.fee, /^(?:전석\s*)?무료/.test(e.fee ?? '')), ...e, withs: e.withs ?? whoWith(e) })).sort((a, b) => a.ends.localeCompare(b.ends)),
    festivals: festivals.map((e) => ({ ...cost(e.fee, /^무료/.test(e.fee ?? '')), ...(/무료|원/.test(e.fee ?? '') ? {} : { cost: '요금 확인' }), ...e, withs: e.withs ?? whoWith(e) })).sort((a, b) => a.starts.localeCompare(b.starts)),
    markets: open.markets,
    areas,
  };
  if (!quick) await addThumbs([...feed.events, ...feed.festivals], path.join(root, 'public/thumb')).catch((e) => console.error('[사진]', e.message));
  await mkdir(path.join(root, 'public'), { recursive: true });
  const out = path.join(root, 'public/feed.json');
  await writeFile(out + '.tmp', JSON.stringify(feed));
  await rename(out + '.tmp', out);
  console.log(`[수집] ${rowsRead}건을 읽어 행사 ${feed.events.length}건(무료 ${feed.events.filter((e) => e.free).length}건), 브랜드 혜택 ${feed.brands.length}건, 오일장 ${feed.markets.length}곳, 지역 축제 ${feed.festivals.length}건 저장`);
  return feed;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  collect().catch((e) => { console.error('[수집 실패]', e.message, '- 이전 목록을 그대로 둡니다'); process.exit(1); });
}
