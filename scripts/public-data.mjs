// 공공데이터포털 표준데이터(전통시장, 문화축제, 공연행사)를 앱에서 쓰는 모양으로 바꾼다.
// 1년에 한 번 또는 가끔 바뀌는 자료라 일주일에 한 번만 새로 받고, 실패하면 받아 둔 것을 쓴다.
import { readFile, writeFile } from 'node:fs/promises';

const SITE = 'https://www.data.go.kr/download';
const SIDO = [
  ['서울', '서울'], ['부산', '부산'], ['대구', '대구'], ['인천', '인천'], ['대전', '대전'], ['울산', '울산'], ['세종', '세종'],
  ['경기', '경기'], ['강원', '강원'], ['충청북도', '충북'], ['충청남도', '충남'], ['전북', '전북'], ['전라북도', '전북'],
  ['전남', '전남광주'], ['전라남도', '전남광주'], ['광주', '전남광주'], ['경상북도', '경북'], ['경상남도', '경남'], ['제주', '제주'],
  ['충북', '충북'], ['충남', '충남'], ['경북', '경북'], ['경남', '경남'],
];
export const sidoOf = (addr) => SIDO.find(([p]) => addr.startsWith(p))?.[1] ?? '';
export const cityOf = (addr) => {
  const w = addr.split(' ')[1] ?? '';
  return /[시군구]$/.test(w) ? w : '';
};
const text = (v) => String(v ?? '').replace(/\s+/g, ' ').trim();
const spot = (lat, lon) => {
  const a = +lat, b = +lon;
  return a > 33 && a < 39 && b > 124 && b < 132 ? { lat: +a.toFixed(5), lon: +b.toFixed(5) } : {};
};
const web = (v) => {
  const u = text(v).replace(/^(https?):\/+/, '$1://');
  return /^https?:\/\//.test(u) ? u : /^[\w-]+(\.[\w-]+)+/.test(u) ? `http://${u}` : '';
};
const phone = (v) => (/^0(?!1)\d{1,2}-\d{3,4}-\d{4}$/.test(text(v)) ? text(v) : '');
const day = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(text(v)) ? text(v) : '');
const span = (a, b) => (Date.parse(b) - Date.parse(a)) / 864e5;

/** "4일+9일" -> [4, 9]. 매일 여는 시장은 빈 배열. */
export const marketDays = (cycle) => [...text(cycle).matchAll(/(\d+)일/g)].map((m) => +m[1]).filter((d) => d >= 1 && d <= 10);

export function toMarket(r) {
  const addr = text(r.RDNMADR) || text(r.LNMADR);
  const days = marketDays(r.MRKT_ESTBL_CYCLE);
  if (!days.length || !addr) return null;
  const name = text(r.MRKT_NM).replace(/^\(유\)/, '').replace(/\s*\([^)]*\)$/, '');
  return {
    id: `jang-${name}-${addr.split(' ').slice(1, 3).join('-')}`, name, days, addr, sido: sidoOf(addr), city: cityOf(addr),
    always: /상설/.test(r.MRKT_TYPE), shops: +r.STOR_NUMBER || 0,
    sells: text(r.TRTMNT_PRDLST).split('+').filter((x) => x && !/기타|근린/.test(x)).map((x) => x.replace('음식점업', '음식점')),
    toilet: r.PBLIC_TOILET_YN === 'Y', parking: r.PRKPLCE_YN === 'Y', asOf: day(r.REFERENCE_DATE), ...spot(r.LATITUDE, r.LONGITUDE),
  };
}

const base = (r) => {
  const addr = text(r.RDNMADR) || text(r.LNMADR);
  return {
    place: text(r.OPAR), spot: text(r.OPAR).replace(/\([^)]*\)/g, '').split(/,|\+/)[0].trim(), addr,
    sido: sidoOf(addr) || sidoOf(text(r.INSTT_NM)), gu: cityOf(addr), host: text(r.MNNST_NM) || text(r.AUSPC_INSTT_NM), phone: phone(r.PHONE_NUMBER),
    link: web(r.HOMEPAGE_URL), added: day(r.REFERENCE_DATE), asOf: day(r.REFERENCE_DATE), closed: [], holidayOff: false, ...spot(r.LATITUDE, r.LONGITUDE),
  };
};
// 요금이 적혀 있지 않은 자료라 무료 행사와 섞지 않는다. 석 달 넘게 이어진다고 적힌 것은 실제 날짜를 알 수 없어 뺀다.
export function toFestival(r) {
  const starts = day(r.FSTVL_START_DATE), ends = day(r.FSTVL_END_DATE), title = text(r.FSTVL_NM);
  if (!title || !starts || !ends || span(starts, ends) > 92) return null;
  return { id: `fest-${title}-${starts}`, title, name: title, kind: '축제', starts, ends, time: '', who: '', fee: '', about: text(r.FSTVL_CO).split('+').join(', '), ...base(r) };
}
// 짧은 공연만 쓴다. 기간이 길면 어느 날 하는지 알 수 없다.
export function toShow(r) {
  const starts = day(r.EVENT_START_DATE), ends = day(r.EVENT_END_DATE), title = text(r.EVENT_NM);
  if (!title || !starts || !ends || span(starts, ends) > 14 || /교육/.test(title)) return null;
  const t = [text(r.EVENT_START_TIME), text(r.EVENT_END_TIME)].filter((x) => /^\d\d:\d\d$/.test(x));
  return { id: `show-${title}-${starts}`, title, name: title, kind: '공연', starts, ends, time: t.join('~'), who: text(r.ENTNC_AGE), fee: text(r.CHRGE_INFO), about: '', ...base(r) };
}

async function getAll(pk) {
  const get = async (url) => {
    const res = await fetch(url, { signal: AbortSignal.timeout(90000) });
    if (!res.ok) throw new Error(`공공데이터포털 응답 ${res.status}`);
    return res.json();
  };
  const h = await get(`${SITE}/columList.json?pk=${pk}&ext=JSON`);
  const rows = [];
  for (let page = 1; rows.length < h.totalCount && page <= 10; page++) {
    const q = new URLSearchParams({ publicDataPk: pk, totalCount: h.totalCount, svcTableNm: h.tableVO.svcTableNm, page });
    [h.tableVO.colNmList].flat().forEach((c) => q.append('colNmList', c));
    const got = Object.values(await get(`${SITE}/standard.json?${q}`)).filter((x) => x && typeof x === 'object');
    if (!got.length) break;
    rows.push(...got);
  }
  return rows;
}

export function build(raw, today, fetchedAt) {
  const uniq = (l) => [...new Map(l.filter(Boolean).map((x) => [x.id, x])).values()];
  const live = (e) => e && e.ends >= today;
  return {
    fetchedAt,
    markets: uniq(raw.markets.map(toMarket)),
    festivals: uniq(raw.festivals.map(toFestival).filter(live)),
    shows: uniq(raw.shows.map(toShow).filter(live)),
  };
}

export async function publicData(file, today) {
  let kept = null;
  try { kept = JSON.parse(await readFile(file, 'utf8')); } catch {}
  if (kept && span(kept.fetchedAt, today) < 7) return kept;
  try {
    const raw = { markets: await getAll('15012894'), festivals: await getAll('15013104'), shows: await getAll('15013106') };
    const next = build(raw, today, today);
    if (next.markets.length < 100) throw new Error('시장 수가 너무 적습니다');
    await writeFile(file, JSON.stringify(next));
    return next;
  } catch (e) {
    console.error('[공공데이터]', e.message, '- 받아 둔 목록을 씁니다');
    return kept ?? { fetchedAt: '', markets: [], festivals: [], shows: [] };
  }
}
