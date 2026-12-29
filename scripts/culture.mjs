// 한눈에보는문화정보(한국문화정보원, 이용허락범위 제한 없음)에서 전국의 행사와 공연을 모은다. 서울은 서울시 자료에 없는 것만 더한다.
// 목록에는 요금이 없어 행사마다 상세를 한 번씩 읽고, 읽은 것은 저장해 다시 묻지 않는다.
import { booking } from './book.mjs';
import { readFile, writeFile } from 'node:fs/promises';
import { cost } from './cost.mjs';
import { cityOf, sidoOf } from './public-data.mjs';

const API = 'https://apis.data.go.kr/B553457/cultureinfo';
const MAX_DETAILS = 2500; // 하루 한도 10,000번 안에서 여러 번 모을 수 있게 한다.
const GAP = 1200;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const NAMED = { lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', middot: '·', bull: '•', lsquo: "'", rsquo: "'", ldquo: '"', rdquo: '"', times: '×', ndash: '–', mdash: '—', hellip: '…', deg: '°', amp: '&', copy: '©', reg: '®', trade: '™', szlig: 'ß', oslash: 'ø', aelig: 'æ', eth: 'ð' };
const MARK = { uml: '\u0308', acute: '\u0301', grave: '\u0300', circ: '\u0302', tilde: '\u0303', cedil: '\u0327', ring: '\u030a' };
const unescape = (s) => s.replace(/^<!\[CDATA\[|\]\]>$/g, '')
  .replace(/&#(x[\da-f]+|\d+);/gi, (m, v) => { const c = v[0].toLowerCase() === 'x' ? parseInt(v.slice(1), 16) : +v; return c > 31 && c < 0x110000 ? String.fromCodePoint(c) : ' '; })
  .replace(/&([a-z])(uml|acute|grave|circ|tilde|cedil|ring);/gi, (m, c, k) => (c + MARK[k.toLowerCase()]).normalize('NFC'))
  .replace(/&([a-z]+);/gi, (m, k) => NAMED[k.toLowerCase()] ?? m);
// 꺾쇠는 글의 꾸밈(<br>)일 때도 있고 작품 이름(<불편한 편의점>)일 때도 있다. 꾸밈만 지우고 이름은 〈〉로 남긴다.
const TAG = /<!--[\s\S]*?-->|<\/?(?:a|b|i|u|p|br|hr|em|ol|ul|li|td|th|tr|h[1-6]|dl|dt|dd|div|img|span|font|table|tbody|thead|strong|style|script|center|iframe|o:p|col|colgroup|sup|sub|section|article|figure|small|strike|s)(?:\s[^>]*)?\/?>/gi;
export const plain = (s) => unescape(unescape(unescape(s ?? ''))).replace(TAG, ' ').replace(/<([^<>]+)>/g, '〈$1〉').replace(/\s+/g, ' ').trim();
export const parseItems = (xml) => [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].map(([, body]) =>
  Object.fromEntries([...body.matchAll(/<(\w+)>([\s\S]*?)<\/\1>/g)].map(([, k, v]) => [k, plain(v)])));
const one = (xml, tag) => plain(xml.match(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`))?.[1]);

const WHY = {
  30: '등록되지 않은 인증키입니다. 방금 신청했다면 30분쯤 뒤에 다시 해 보세요',
  23: '한꺼번에 너무 많이 물어 잠시 거절당했습니다',
  20: '이 자료에 대한 활용신청이 아직 승인되지 않았습니다', 22: '오늘 쓸 수 있는 횟수를 다 썼습니다', 31: '인증키 기한이 끝났습니다',
};
export async function call(key, op, params) {
  let res;
  try {
    res = await fetch(`${API}/${op}?${new URLSearchParams({ serviceKey: key, ...params })}`, { signal: AbortSignal.timeout(30000) });
  } catch { throw new Error('공공데이터포털에 연결하지 못했습니다'); } // 주소에 키가 있어 원래 오류는 남기지 않는다.
  const xml = await res.text();
  const code = one(xml, 'returnReasonCode') || one(xml, 'resultCode');
  if (res.status === 429 || +code === 23) throw Object.assign(new Error(WHY[23]), { busy: true });
  if (res.status === 401 || res.status === 403) throw new Error(WHY[30]);
  if (!res.ok || !/^0*$/.test(code)) throw new Error(WHY[+code] ?? `공공데이터포털 응답 ${res.status} ${code}`);
  return xml;
}

const ymd = (v) => (/^\d{8}$/.test(v ?? '') ? `${v.slice(0, 4)}-${v.slice(4, 6)}-${v.slice(6)}` : '');
export const isFree = (price = '') => /무료/.test(price) && !/[1-9][\d,]*\s*(?:천|만)?\s*원|유료/.test(price);

export function toCulture(d) {
  d = { ...d, title: plain(d.title), place: plain(d.place), contents1: plain(d.contents1), price: plain(d.price) }; // 예전에 저장한 것에는 &middot; 같은 기호가 남아 있다.
  const addr = d.placeAddr ?? '';
  const lat = +d.gpsY, lon = +d.gpsX;
  const starts = ymd(d.startDate), ends = ymd(d.endDate);
  if (!d.title || !starts || !ends || /온라인|19금|새끼|씨발|섹스/.test(`${d.title} ${d.place ?? ''}`)) return null;
  return {
    id: `kcisa-${d.seq}`, title: d.title, name: d.title.replace(/^\[[^\]]+\]\s*(?=\S)/, ''), kind: d.realmName || '행사',
    sido: sidoOf(addr) || sidoOf(d.area ?? ''), gu: cityOf(addr) || (d.sigungu ?? ''), place: d.place ?? '', spot: (d.place ?? '').replace(/\([^)]*\)/g, '').trim(), addr,
    starts, ends, time: '', who: '', fee: d.price || '', ...cost(d.price || '', isFree(d.price)), host: '', about: (d.contents1 ?? '').slice(0, 1500),
    phone: d.phone?.match(/(?<!\d)0(?!1)\d{1,2}-\d{3,4}-\d{4}(?!\d)/)?.[0] ?? '', added: d.firstSeen, closed: [], holidayOff: false,
    img: (/^https?:\/\//.test(d.imgUrl ?? '') ? d.imgUrl : /^https?:\/\//.test(d.thumbnail ?? '') ? d.thumbnail : '').replace(/^http:/, 'https:'),
    link: /^https?:\/\//.test(d.url ?? '') ? d.url : /^https?:\/\//.test(d.placeUrl ?? '') ? d.placeUrl : '',
    ...booking(d.url),
    ...(lat > 33 && lat < 39 && lon > 124 && lon < 132 ? { lat, lon } : {}),
  };
}

// 안내서의 쪽 번호 이름(PageNo)이 실제로 통하지 않으면 첫 쪽만 되풀이해서 온다. 그때는 흔히 쓰는 다른 이름으로 다시 묻는다.
const PAGING = [(p, n) => ({ PageNo: p, numOfrows: n }), (p, n) => ({ pageNo: p, numOfRows: n }), (p, n) => ({ cPage: p, rows: n })];
export async function listAll(ask, size = 100) {
  const list = new Map();
  let total = 0;
  for (const name of PAGING) {
    for (let page = 1; page <= 60; page++) {
      const xml = await ask(name(page, size));
      const items = parseItems(xml);
      const before = list.size;
      total = +one(xml, 'totalCount') || total;
      items.forEach((x) => x.seq && list.set(x.seq, x));
      if (!items.length || (list.size === before && page > 1) || (total && list.size >= total)) break;
    }
    if (!total || list.size >= total * 0.95) break;
  }
  console.log(`[전국 행사] 목록 ${total}건 중 ${list.size}건을 읽었습니다`);
  return list;
}

export async function culture(key, file, today, until, { most = MAX_DETAILS, wait = sleep } = {}) {
  let cache = {};
  try { cache = JSON.parse(await readFile(file, 'utf8')); } catch {}
  const now = today.replaceAll('-', '');
  let list;
  try {
    list = await listAll((params) => call(key, 'period2', { ...params, from: now, to: until.replaceAll('-', '') }));
  } catch (e) {
    // 연결이 끊겨도 받아 둔 행사는 끝날 때까지 계속 보여 준다.
    const kept = Object.values(cache).filter((d) => (d.endDate ?? '') >= now).map(toCulture).filter(Boolean);
    if (!kept.length) throw e;
    console.error(`[전국 행사] ${e.message} - 받아 둔 ${kept.length}건을 씁니다`);
    return kept;
  }
  const want = [...list.values()].filter((x) => x.seq);
  // 예전에 저장한 것에는 사진 주소가 없어 목록에 있는 것을 채운다.
  // 이름도 목록에 있는 것으로 새로 맞춘다. 예전에는 꺾쇠 안의 작품 이름이 지워진 채 저장됐다.
  for (const x of want) if (cache[x.seq]) { if (x.thumbnail) cache[x.seq].thumbnail ||= x.thumbnail; if (x.title) cache[x.seq].title = x.title; }
  const todo = want.filter((x) => !cache[x.seq]).slice(0, most);
  // 빨리 물으면 포털이 429로 거절하므로 하나씩 천천히 읽고, 거절당하면 더 오래 쉰다.
  const why = {};
  const save = () => writeFile(file, JSON.stringify(cache));
  let failed = 0, inRow = 0, read = 0;
  for (let x = todo.pop(); x && inRow < 8; x = todo.pop()) {
    for (let turn = 1; ; turn++) {
      await wait(GAP);
      try {
        const d = parseItems(await call(key, 'detail2', { seq: x.seq }))[0];
        if (d) cache[x.seq] = { ...x, ...d, thumbnail: x.thumbnail || d.thumbnail, firstSeen: today };
        inRow = 0;
        if (++read % 20 === 0) await save(); // 도중에 꺼져도 읽은 것은 남긴다.
        break;
      } catch (e) {
        if (turn < 4) { await wait(turn * (e.busy ? 15000 : 2000)); continue; }
        failed++; inRow++;
        why[e.message] = (why[e.message] ?? 0) + 1;
        break;
      }
    }
  }
  if (failed) console.error(`[전국 행사] 상세를 읽지 못한 것 ${failed}건, 다음에 읽을 것 ${todo.length}건:`, why);
  cache = Object.fromEntries(Object.entries(cache).filter(([, d]) => (d.endDate ?? '') >= now));
  await save();
  return want.map((x) => cache[x.seq] && toCulture(cache[x.seq])).filter(Boolean);
}
