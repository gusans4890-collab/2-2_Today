import type { Brand, FreeEvent, Need, Weekly } from './feed';

// 모든 날짜 계산은 한국 시간 기준이다.
export function seoulNow(d = new Date()) {
  const s = new Date(d.getTime() + 9 * 3600e3);
  return { today: s.toISOString().slice(0, 10), minutes: s.getUTCHours() * 60 + s.getUTCMinutes(), weekday: s.getUTCDay() };
}
export type Now = ReturnType<typeof seoulNow>;

export const daysBetween = (a: string, b: string) =>
  Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 864e5);

const range = (time: string) => {
  const m = time.match(/^(\d{1,2}):(\d{2})~(\d{1,2}):(\d{2})$/);
  return m ? [+m[1] * 60 + +m[2], +m[3] * 60 + +m[4]] : null;
};

export type State = 'open' | 'soon' | 'over';

export function brandState(b: Brand, n: Now): State {
  if (b.ends && b.ends < n.today) return 'over';
  if (b.starts && b.starts > n.today) return 'soon';
  // 며칠 이상 참여해야 하는데 이제 시작해도 못 채우면 숨긴다.
  if (b.minDaysLeft && b.ends && daysBetween(n.today, b.ends) + 1 < b.minDaysLeft) return 'over';
  const r = range(b.time);
  if (r && b.ends === n.today && n.minutes > r[1]) return 'over';
  if (r && b.starts === n.today && n.minutes < r[0]) return 'soon';
  return 'open';
}

export function weeklyState(w: Weekly, n: Now): State {
  if (w.weekday !== n.weekday) return 'over';
  const r = range(w.time);
  if (r && n.minutes > r[1]) return 'over';
  if (r && n.minutes < r[0]) return 'soon';
  return 'open';
}

const HOLIDAYS = ['01-01', '03-01', '05-05', '06-06', '08-15', '10-03', '10-09', '12-25'];
export function eventToday(e: FreeEvent, n: Now) {
  if (e.starts > n.today || e.ends < n.today || e.closed.includes(n.weekday)) return false;
  return !(e.holidayOff && HOLIDAYS.includes(n.today.slice(5)));
}

export function leftLabel(ends: string, today: string) {
  if (!ends) return '상시';
  const d = daysBetween(today, ends);
  if (d === 0) return '오늘 끝';
  if (d === 1) return '내일 끝';
  return d <= 30 ? `${d}일 남음` : `${+ends.slice(5, 7)}월 ${+ends.slice(8)}일까지`;
}
export const shortDate = (d: string) => `${+d.slice(5, 7)}월 ${+d.slice(8)}일`;

export const NEED: Record<Need, string> = {
  skt: 'SKT 멤버십', 'skt-vip': 'SKT VIP', 'kt-vip': 'KT VIP', lgu: 'LG U+ 멤버십', signup: '가입 필요',
};
// VIP를 고르면 그 통신사의 일반 혜택도 받을 수 있다.
export function canGet(b: Brand, mine: string[]) {
  return b.need.every((x) => x === 'signup' || mine.includes(x) || (x === 'skt' && mine.includes('skt-vip')));
}

// 새로 나온 것: 시작한 지 7일 이내. 늘 있는 것: 시작일이 없거나 한 달 넘게 이어진 것.
export const isNew = (b: Brand, n: Now) => !!b.starts && b.starts <= n.today && daysBetween(b.starts, n.today) <= 7;
export const isStanding = (b: Brand, n: Now) => !b.starts || daysBetween(b.starts, n.today) > 31;
export const isEnding = (b: Brand, n: Now) => !!b.ends && daysBetween(n.today, b.ends) <= 3;

// 오늘 마감이면 남은 시간까지 보여 준다.
export function urgency(b: Brand, n: Now) {
  const r = range(b.time);
  if (b.ends === n.today && r) {
    const m = r[1] - n.minutes;
    if (m <= 0) return '마감';
    return m >= 60 ? `${Math.floor(m / 60)}시간 ${m % 60}분 남음` : `${m}분 남음`;
  }
  return leftLabel(b.ends, n.today);
}

export function distanceKm(a: { lat: number; lon: number }, b: { lat?: number; lon?: number }) {
  if (b.lat == null || b.lon == null) return Infinity;
  const r = Math.PI / 180;
  const h = Math.sin(((b.lat - a.lat) * r) / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((b.lon - a.lon) * r) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}
export const kmLabel = (k: number) => (k < 1 ? `${Math.max(1, Math.round(k * 10)) * 100}m` : `${k.toFixed(k < 10 ? 1 : 0)}km`);

/** 연말연시 묶음이 끝나는 날(새해 첫날). 12월 1일부터 새해 첫날까지만 있고, 그 밖에는 비어 있어 묶음이 사라진다. */
export const yearEnd = (today: string) => (today.slice(5, 7) === '12' ? `${+today.slice(0, 4) + 1}-01-01` : today.slice(5) === '01-01' ? today : '');
