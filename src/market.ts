// 장날은 날짜 끝자리로 정해진다. 끝자리 10은 10, 20, 30일이다.
// 1·6일장의 31일은 쉬는 곳과 서는 곳이 섞여 있어 '확인 필요'로 둔다.
export type OnDay = 'yes' | 'no' | 'maybe';
export function marketOn(days: number[], ymd: string): OnDay {
  const d = +ymd.slice(8);
  if (d === 31) return days.includes(1) ? 'maybe' : 'no';
  return days.includes(d % 10 || 10) ? 'yes' : 'no';
}
export const plusDays = (ymd: string, n: number) => new Date(Date.parse(`${ymd}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
/** 오늘을 포함해 확실한 장날을 n개 찾는다. */
export function nextMarketDays(days: number[], from: string, n: number) {
  const out: string[] = [];
  for (let i = 0; out.length < n && i < 60; i++) {
    const d = plusDays(from, i);
    if (marketOn(days, d) === 'yes') out.push(d);
  }
  return out;
}
