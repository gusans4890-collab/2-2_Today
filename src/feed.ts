import AsyncStorage from '@react-native-async-storage/async-storage';
import { TOSS } from './host';
import { getKept, keep } from './keep';
import Constants from 'expo-constants';
import { Platform } from 'react-native';

export type Need = 'skt' | 'skt-vip' | 'kt-vip' | 'lgu' | 'signup';
export type Brand = {
  id: string; brand: string; title: string; how: '공짜' | '추첨' | '조건';
  starts: string; ends: string; time: string; need: Need[]; note: string;
  link: string; checked: string; minDaysLeft?: number; icon: string; area: string;
};
export type Weekly = {
  id: string; brand: string; title: string; weekday: number; time: string;
  gu: string; note: string; link: string; checked: string;
};
export type FreeEvent = {
  id: string; title: string; kind: string; gu: string; place: string; starts: string;
  ends: string; time: string; who: string; added: string; closed: number[];
  holidayOff: boolean; link: string; lat?: number; lon?: number;
  name: string; spot: string; sido: string; addr: string; fee: string; host: string; phone: string; about: string;
  /** 포스터 주소. thumb는 목록에 쓰는 작은 것 */ img?: string; thumb?: string;
  /** 출연 */ cast?: string;
  /** 예매하는 주소. now면 바로 예매하는 창, page면 주최한 곳의 그 공연 안내 */ book?: string; bookAt?: 'now' | 'page';
  /** 사진을 준 곳. venue면 행사가 아니라 장소의 사진이다. */ by?: string; byLink?: string; venue?: boolean; /** 자를 수 없는 사진 */ whole?: boolean;
  /** 무료인지, 카드에 쓰는 요금 */ free?: boolean; cost?: string;
  withs?: string[]; asOf?: string;
  /** false면 날짜를 직접 확인하지 못한 행사. 오늘 열린다고 말하지 않는다. */
  sure?: boolean; checked?: string;
};
export type Market = {
  id: string; name: string; days: number[]; addr: string; sido: string; city: string; always: boolean; shops: number;
  sells: string[]; toilet: boolean; parking: boolean; asOf: string; lat?: number; lon?: number;
};
/** 동네의 대표 지점. sky는 '연월일시'마다 하늘 상태 한 글자이고 날씨를 못 받으면 없다. */
export type Area = { sido: string; name: string; lat: number; lon: number; sky?: Record<string, string> };
export type Feed = {
  generatedAt: string; source: string; brands: Brand[]; weekly: Weekly[]; events: FreeEvent[];
  festivals: FreeEvent[]; markets: Market[]; areas: Area[];
};

// 개발 중 아이폰에서는 앱을 보내 주는 PC에서 목록도 함께 받는다.
const host = Constants.expoConfig?.hostUri;
/** 날마다 새로 모은 목록이 올라오는 곳(.github/workflows/feed.yml) */
const DAILY = 'https://raw.githubusercontent.com/gusans4890-collab/2-2_Today/refs/heads/feed/feed.json';
const URL = process.env.EXPO_PUBLIC_FEED_URL ?? (TOSS ? DAILY : Platform.OS === 'web' ? '/feed.json' : host ? `http://${host}/feed.json` : '');
const KEY = 'feed-v2';

/** 줄인 사진처럼 목록과 같은 곳에 있는 파일의 주소 */
export const beside = (p: string) => (p.startsWith('/') ? URL.replace(/\/feed\.json.*$/, '') + p : p);
export async function loadFeed(): Promise<{ feed: Feed; offline: boolean }> {
  try {
    if (!URL) throw new Error('목록 주소가 없습니다');
    // 느린 곳에서도 8초 안에는 받아 둔 목록이라도 보여 준다.
    const stop = new AbortController(), id = setTimeout(() => stop.abort(), 8000);
    let feed: Feed;
    try {
      const res = await fetch(`${URL}?t=${Math.floor(Date.now() / 3e5)}`, { signal: stop.signal });
      if (!res.ok) throw new Error(String(res.status));
      feed = (await res.json()) as Feed;
    } finally { clearTimeout(id); }
    if (!feed.events?.length) throw new Error('목록이 비어 있습니다');
    AsyncStorage.setItem(KEY, JSON.stringify(feed)).catch(() => {});
    return { feed, offline: false };
  } catch (e) {
    const saved = await AsyncStorage.getItem(KEY);
    if (saved) return { feed: JSON.parse(saved), offline: true };
    // 토스판에는 만들 때의 목록이 함께 담겨 있다.
    if (TOSS && URL !== '/feed.json') return { feed: (await (await fetch('/feed.json')).json()) as Feed, offline: true };
    throw e;
  }
}

export async function readSet(key: string): Promise<string[]> {
  try { return JSON.parse((await getKept(key)) ?? '[]'); } catch { return []; }
}
export const writeSet = (key: string, v: string[]) =>
  keep(key, JSON.stringify(v));

export async function readText(key: string) {
  try { return await getKept(key); } catch { return null; }
}
export const writeText = (key: string, v: string) => keep(key, v);
