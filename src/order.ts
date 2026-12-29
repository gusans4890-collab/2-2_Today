import { distanceKm } from './when.ts';
export type Sort = 'near' | 'new' | 'end';
export type Point = { lat: number; lon: number };
type Item = { sido: string; lat?: number; lon?: number; gu?: string; city?: string; added?: string; sure?: boolean };
type By = { here: Point | null; region: string; gu: string; sort: Sort; areas: (Point & { sido: string; name: string })[] };

/** 거리를 재는 기준점. 현위치가 없으면 고른 지역의 가운데를 쓴다. */
export function origin({ here, region, gu, areas }: Omit<By, 'sort'>): Point | null {
  if (here) return here;
  const l = areas.filter((a) => region && a.sido === region && (!gu || a.name === gu));
  if (!l.length) return null;
  return { lat: l.reduce((n, a) => n + a.lat, 0) / l.length, lon: l.reduce((n, a) => n + a.lon, 0) / l.length };
}
/** 고른 지역만 남기고 고른 순서로 늘어놓는다. 현위치 가까운순이면 지역에 상관없이 가까운 곳부터 보여 준다. */
export function order<X extends Item>(list: X[], by: By): X[] {
  const from = by.sort === 'near' ? origin(by) : null;
  let l = by.here && from ? list : list.filter((x) => (!by.region || x.sido === by.region) && (!by.gu || (x.gu ?? x.city) === by.gu));
  // 좌표가 없어 거리를 모르는 곳은 빼지 않고 맨 뒤에 둔다.
  const far = (x: X) => (x.lat != null && x.lon != null ? distanceKm(from!, x) : 1e9);
  if (from) l = [...l].sort((a, b) => far(a) - far(b));
  if (by.sort === 'new') l = [...l].sort((a, b) => (b.added ?? '').localeCompare(a.added ?? ''));
  return [...l.filter((x) => x.sure !== false), ...l.filter((x) => x.sure === false)];
}
