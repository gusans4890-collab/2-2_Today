// 서로 다른 자료에 실린 같은 행사를 찾는다. 이름을 조금씩 다르게 적으므로 날짜와 장소가 맞는 것끼리만 이름을 견준다.
const strip = (v = '') => v.replace(/[^가-힣a-z0-9]/gi, '').toLowerCase();
// 이 말만 같은 것은 같은 행사라는 뜻이 아니다.
const COMMON = /신년음악회|송년음악회|정기연주회|카운트다운|기획공연|상설공연|상설|공연|콘서트|연주회|독주회|음악회|전시회|기획전|개인전|특별전|전시|축제|페스티벌|뮤지컬|연극|제\s*\d+\s*회|\d+\s*회|20\d\d년?|[[\]()〈〉《》]/g;
const core = (e) => strip(e.title.replace(/^\s*(?:\[[^\]]*\]\s*(?=\S))+/, '').replace(COMMON, ' '));
const pairs = (s) => { const m = new Map(); for (let i = 0; i < s.length - 1; i++) { const p = s.slice(i, i + 2); m.set(p, (m.get(p) ?? 0) + 1); } return m; };
/** 두 글이 닮은 정도. 1이면 같다. */
export function alike(a, b) {
  if (!a || !b) return 0;
  if (a === b) return 1;
  if (a.length < 2 || b.length < 2) return 0;
  const x = pairs(a), y = pairs(b);
  let both = 0;
  for (const [p, k] of x) both += Math.min(k, y.get(p) ?? 0);
  return (2 * both) / (a.length + b.length - 2);
}
const near = (a, b) => {
  if (a.lat && b.lat) return Math.hypot((a.lat - b.lat) * 111, (a.lon - b.lon) * 88) < 1;
  const [x, y] = [strip(a.spot || a.place), strip(b.spot || b.place)];
  return x.length > 1 && y.length > 1 && (x.includes(y) || y.includes(x) || alike(x, y) >= 0.5);
};
export function twins(a, b) {
  if (a.sido !== b.sido || a.starts > b.ends || b.starts > a.ends || !near(a, b)) return false;
  const [x, y] = [core(a), core(b)];
  const [short, whole] = x.length < y.length ? [x, y] : [y, x];
  if (short.length >= 4 && whole.includes(short)) return true;
  // 같은 곳에서 두 달 넘게 똑같은 날짜로 하면 이름이 많이 달라도 하나다.
  if (a.starts === b.starts && a.ends === b.ends && Date.parse(a.ends) - Date.parse(a.starts) > 60 * 864e5 && a.place && strip(a.place) === strip(b.place) && alike(x, y) >= 0.2) return true;
  // 날짜까지 똑같으면 이름이 반만 닮아도 같은 행사로 본다.
  return alike(x, y) >= (a.starts === b.starts && a.ends === b.ends ? 0.45 : 0.7);
}
