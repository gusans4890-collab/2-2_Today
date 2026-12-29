import AsyncStorage from '@react-native-async-storage/async-storage';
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
  /** 포스터 주소 */ img?: string;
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
const URL = process.env.EXPO_PUBLIC_FEED_URL ?? (Platform.OS === 'web' ? '/feed.json' : host ? `http://${host}/feed.json` : '');
const KEY = 'feed-v2';

export async function loadFeed(): Promise<{ feed: Feed; offline: boolean }> {
  try {
    if (!URL) throw new Error('목록 주소가 없습니다');
    const res = await fetch(`${URL}?t=${Date.now()}`);
    if (!res.ok) throw new Error(String(res.status));
    const feed = (await res.json()) as Feed;
    AsyncStorage.setItem(KEY, JSON.stringify(feed)).catch(() => {});
    return { feed, offline: false };
  } catch (e) {
    const saved = await AsyncStorage.getItem(KEY);
    if (saved) return { feed: JSON.parse(saved), offline: true };
    throw e;
  }
}

export async function readSet(key: string): Promise<string[]> {
  try { return JSON.parse((await AsyncStorage.getItem(key)) ?? '[]'); } catch { return []; }
}
export const writeSet = (key: string, v: string[]) =>
  AsyncStorage.setItem(key, JSON.stringify(v)).catch(() => {});

export async function readText(key: string) {
  try { return await AsyncStorage.getItem(key); } catch { return null; }
}
export const writeText = (key: string, v: string) => AsyncStorage.setItem(key, v).catch(() => {});
