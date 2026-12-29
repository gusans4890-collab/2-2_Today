// 문화가 있는 날은 매주 수요일이고, 영화 할인은 둘째와 마지막 수요일에만 한다(2026-12-29 확인).
const add = (d: string, n: number) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
/** 오늘이거나 다가오는 수요일. movie는 영화 할인이 있는 수요일인지 */
export function nextWednesday(today: string) {
  const date = add(today, (3 - new Date(`${today}T00:00:00Z`).getUTCDay() + 7) % 7), d = +date.slice(8);
  return { date, movie: (d >= 8 && d <= 14) || add(date, 7).slice(0, 7) !== date.slice(0, 7) };
}
