import * as Location from 'expo-location';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import { loadFeed, readSet, readText, writeSet, writeText, type Feed } from './feed';
import { TOSS } from './host';
import { forget } from './keep';
import { tossLocate } from './toss';
import { order, type Point, type Sort } from './order';
import type { Mode } from './theme';
import { distanceKm, seoulNow } from './when';

export type Page = { kind: 'brand' | 'event' | 'market'; id: string } | { kind: 'standing' } | { kind: 'saved' } | { kind: 'legal'; of: 'privacy' | 'terms' | 'license' } | { kind: 'wed' } | { kind: 'poster'; id: string } | { kind: 'period'; of: 'events' | 'shows' | 'markets'; at: 'from' | 'to' } | { kind: 'find'; of: 'events' | 'markets' } | { kind: 'filter'; of: 'events' | 'shows' | 'markets' };
export type Price = 'all' | 'free' | 'paid';
export type Toast = { id: number; text: string; undo?: () => void };

function useSet(key: string) {
  const [v, set] = useState<string[]>([]);
  useEffect(() => { readSet(key).then(set); }, [key]);
  const toggle = useCallback((id: string) => set((old) => {
    const next = old.includes(id) ? old.filter((x) => x !== id) : [...old, id];
    writeSet(key, next);
    return next;
  }), [key]);
  return [v, toggle] as const;
}
function useText<S extends string>(key: string, first: S) {
  const [v, set] = useState<S>(first);
  useEffect(() => { readText(key).then((x) => x && set(x as S)); }, [key]);
  const put = useCallback((x: S) => { set(x); writeText(key, x); }, [key]);
  return [v, put] as const;
}

function useStore(open: (p: Page) => void, restart: () => void) {
  const [feed, setFeed] = useState<Feed | null>(null);
  const [offline, setOffline] = useState(false);
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [now, setNow] = useState(seoulNow);
  const [saved, toggleSaved] = useSet('saved');
  const [got, toggleGot] = useSet('got');
  const [mine, toggleMine] = useSet('mine');
  const [savedRegion, putRegion] = useText<string>('region', '');
  const region = REGIONS.includes(savedRegion) ? savedRegion : '';
  const [gu, setGu] = useText<string>('gu', '');
  // 달력에서 고른 날. 비어 있으면 오늘이고, 자정이 지나면 지난 날은 오늘로 돌아온다.
  const [picked, putDay] = useState('');
  const day = picked > now.today ? picked : now.today;
  // 기간을 고르면 day부터 until까지 하루라도 여는 것을 보여 준다. 비어 있으면 하루만 본다.
  const [untilDay, setUntil] = useState('');
  const until = untilDay > day ? untilDay : '';
  const setDay = useCallback((d: string) => { putDay(d); setUntil(''); }, []);
  const [cat, setCat] = useState('전체');
  // 축제만 보는 지역. 여행 갈 곳을 둘러볼 때 앱 전체의 지역이 바뀌지 않게 따로 둔다.
  const [fest, setFest] = useState('');
  const [showCat, setShowCat] = useState('전체');
  // 언제나 무료부터 보여 주고, 유료는 따로 모아 둔다.
  const [price, setPrice] = useState<Price>('free');
  const [showPrice, setShowPrice] = useState<Price>('free');
  const [sort, setSort] = useText<Sort>('sort', 'end');
  const [mode, setMode] = useText<Mode>('mode', 'auto');
  // 위치는 메모리에만 두고 저장하거나 보내지 않는다.
  const [here, setHere] = useState<Point | null>(null);
  const [whereMsg, setWhereMsg] = useState('');
  const [toast, setToast] = useState<Toast | null>(null);
  const [rise, setRise] = useState({ tab: '', n: 0 });
  // 처음 켰을 때만 안내를 보여 준다. null은 아직 읽는 중이다.
  const [welcomed, setWelcomed] = useState<boolean | null>(null);
  useEffect(() => { readText('welcomed').then((x) => setWelcomed(!!x)); }, []);
  const endWelcome = useCallback(() => { setWelcomed(true); writeText('welcomed', '1'); }, []);
  const say = useCallback((text: string, undo?: () => void) => setToast({ text, undo, id: Date.now() }), []);
  const hush = useCallback(() => setToast(null), []);
  const goTop = useCallback((tab: string) => setRise((x) => ({ tab, n: x.n + 1 })), []);
  /** 찜하고, 되돌릴 수 있는 짧은 알림을 띄운다. */
  const save = useCallback((id: string) => {
    toggleSaved(id);
    say(saved.includes(id) ? '찜에서 뺐어요' : '찜했어요', () => { toggleSaved(id); setToast(null); });
  }, [saved, toggleSaved, say]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await loadFeed();
      setFeed((old) => (old?.generatedAt === r.feed.generatedAt ? old : r.feed)); setOffline(r.offline); setFailed(false);
    } catch { setFailed(true); }
    setNow(seoulNow());
    setLoading(false);
  }, []);
  useEffect(() => {
    let at = Date.now(); // 목록은 하루 세 번 바뀌므로 잠깐 나갔다 올 때마다 다시 받지 않는다.
    load();
    const clock = setInterval(() => setNow(seoulNow()), 30e3);
    const again = setInterval(load, 60 * 60e3);
    const sub = AppState.addEventListener('change', (x) => { if (x === 'active' && Date.now() - at > 10 * 60e3) { at = Date.now(); load(); } });
    return () => { clearInterval(clock); clearInterval(again); sub.remove(); };
  }, [load]);

  // 현위치를 쓸지만 기억하고 위치 자체는 적어 두지 않는다. 한 번 허용하면 열 때마다 묻지 않고 다시 켠다.
  const leave = useCallback(() => { setHere(null); setWhereMsg(''); writeText('near', 'off'); }, []);
  const setRegion = useCallback((r: string) => { putRegion(r); setGu(''); leave(); }, [putRegion, setGu, leave]);
  /** 현위치를 켜고 가까운순으로 바꾼다. 거절하면 false를 돌려주어 지역을 고르게 한다. */
  const locate = useCallback(async () => {
    if (here) { setSort('near'); return true; }
    setWhereMsg('위치를 확인하는 중이에요');
    const denied = () => { setWhereMsg('위치 권한이 꺼져 있어요. 지역을 직접 골라 주세요.'); writeText('near', 'off'); return false; };
    try {
      if (TOSS) {
        const p = await tossLocate();
        if (!p) return denied();
        setHere(p); setWhereMsg(''); setSort('near'); writeText('near', 'on');
        return true;
      }
      const p = await Location.requestForegroundPermissionsAsync();
      if (!p.granted) return denied();
      const c = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      setHere({ lat: c.coords.latitude, lon: c.coords.longitude });
      setWhereMsg('');
      setSort('near');
      writeText('near', 'on');
      return true;
    } catch { setWhereMsg('지금은 위치를 확인할 수 없어요. 지역을 직접 골라 주세요.'); return false; }
  }, [here, setSort]);
  /** 스스로 끄거나 거절한 적이 없으면 현위치를 켠다. 처음 한 번만 휴대폰이 허용할지 묻는다. */
  const begun = useRef(false);
  const autoLocate = useCallback(async () => {
    if (begun.current) return;
    begun.current = true;
    if ((await readText('near')) !== 'off' && !(await locate())) setWhereMsg(''); // 스스로 켠 것이 안 되면 조용히 넘어간다.
  }, [locate]);
  useEffect(() => { if (welcomed) autoLocate(); }, [welcomed, autoLocate]);

  /** 저장한 것을 모두 지우고 처음 켰을 때로 돌아간다. */
  const wipe = useCallback(async () => { await forget(); restart(); }, [restart]);

  return { wipe, feed, offline, failed, loading, now, saved, save, toast, say, hush, rise, goTop, welcomed, endWelcome, got, toggleGot, mine, toggleMine, region, setRegion, gu, setGu, day, setDay, until, setUntil, cat, setCat, fest, setFest, showCat, setShowCat, price, setPrice, showPrice, setShowPrice, mode, setMode, here, whereMsg, locate, autoLocate, leave, sort, setSort, load, open };
}
export type Store = ReturnType<typeof useStore>;
const Ctx = createContext<Store | null>(null);
export function StoreProvider({ open, restart, children }: { open: (p: Page) => void; restart: () => void; children: (s: Store) => ReactNode }) {
  const s = useStore(open, restart);
  return <Ctx.Provider value={s}>{children(s)}</Ctx.Provider>;
}
export const useApp = () => useContext(Ctx)!;

export const REGIONS = ['서울', '경기', '인천', '강원', '대전', '세종', '충북', '충남', '전북', '전남광주', '대구', '경북', '부산', '울산', '경남', '제주'];

/** 지금 고른 지역과 정렬대로 늘어놓은 목록 */
export const sorted = <X extends Parameters<typeof order>[0][number]>(list: X[], s: Store, sort = s.sort): X[] =>
  order(list, { here: s.here, region: s.region, gu: s.gu, sort, areas: s.feed?.areas ?? [] });
const SKY: Record<string, string> = { S: '맑음', C: '구름 많음', O: '흐림', R: '비', M: '비나 눈', N: '눈' };
/** 첫 화면 날짜 옆에 쓰는 동네 이름과 날씨. 동네는 휴대폰 안에서 가장 가까운 대표 지점으로 정한다. */
export function placeAndSky(s: Store) {
  const areas = s.feed?.areas ?? [];
  let area = undefined as (typeof areas)[number] | undefined;
  if (s.here) {
    const by = [...areas].sort((a, b) => distanceKm(s.here!, a) - distanceKm(s.here!, b))[0];
    if (by && distanceKm(s.here, by) < 25) area = by;
  } else if (s.region) area = areas.find((a) => a.sido === s.region && (!s.gu || a.name === s.gu));
  const hour = s.now.today.replaceAll('-', '') + String(Math.floor(s.now.minutes / 60)).padStart(2, '0');
  return { place: s.here ? area?.name ?? '현위치' : s.gu || s.region, sky: SKY[area?.sky?.[hour] ?? ''] ?? '' };
}
