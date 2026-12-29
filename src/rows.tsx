import { memo, useRef } from 'react';
import { Animated, Linking, StyleSheet, View } from 'react-native';
import { Icon } from './icon';
import * as WebBrowser from 'expo-web-browser';
import { brandArt, type ArtName } from './art';
import type { Brand, FreeEvent, Market } from './feed';
import { marketOn, nextMarketDays, plusDays } from './market';
import { naverMap, type Place } from './naver';
import { useApp } from './state';
import { TOSS } from './host';
import { tossOpen } from './toss';
import { useTheme } from './theme';
import { Art, bump, native, Press, Row } from './ui';
import { brandState, distanceKm, eventToday, kmLabel, leftLabel, NEED, shortDate, urgency, type Now } from './when';

export const openLink = (url: string) => (TOSS ? tossOpen(url).catch(() => {}) : native ? WebBrowser.openBrowserAsync(url).catch(() => Linking.openURL(url)) : Linking.openURL(url));
/** 네이버 지도 앱을 열고, 앱이 없으면 네이버 지도 웹을 연다. */
export const openMap = (p: Place) => {
  const m = naverMap(p);
  if (TOSS) return tossOpen(m.web).catch(() => {});
  return native ? Linking.openURL(m.app).catch(() => Linking.openURL(m.web)) : Linking.openURL(m.web);
};
export const startLabel = (d: string) => `${shortDate(d)} 시작`;

export function brandLeft(b: Brand, now: Now) {
  const st = brandState(b, now);
  return st === 'soon' ? startLabel(b.starts) : st === 'over' ? '끝났어요' : urgency(b, now);
}
/** 목록에서 바로 찜하는 하트 */
export function Heart({ id, name }: { id: string; name: string }) {
  const t = useTheme();
  const { saved, save } = useApp();
  const on = saved.includes(id);
  const v = useRef(new Animated.Value(1)).current;
  const tap = () => {
    bump();
    save(id);
    if (on) return;
    v.setValue(0.6);
    Animated.spring(v, { toValue: 1, speed: 16, bounciness: 14, useNativeDriver: native }).start();
  };
  return (
    <Press label={`${name} ${on ? '찜 해제' : '찜하기'}`} selected={on} onPress={tap} style={s.heart}>
      <Animated.View style={{ transform: [{ scale: v }] }}><Icon name={on ? 'heart' : 'heartLine'} size={22} color={on ? t.accent : t.sub} /></Animated.View>
    </Press>
  );
}
export function BrandRow({ b }: { b: Brand }) {
  const { now, open } = useApp();
  return <Row art={brandArt(b.icon, b.title)} title={b.title} strong={brandLeft(b, now)} sub={b.need.length ? b.need.map((n) => NEED[n]).join(', ') : '누구나'}
    onPress={() => open({ kind: 'brand', id: b.id })} inset={20} side={<Heart id={b.id} name={b.title} />} />;
}

/** 이 행사 정보를 준 곳 */
export const sourceOf = (e: FreeEvent) => (e.id.startsWith('pick-') ? '주최 측 발표와 보도로 직접 확인' : e.id.startsWith('seoul-') ? '서울문화포털' : e.id.startsWith('kto-') ? '한국관광공사' : e.id.startsWith('kcisa-') ? '한눈에보는문화정보' : e.id.startsWith('fest-') ? '전국문화축제표준데이터' : '전국공연행사정보표준데이터');
export function eventLeft(e: FreeEvent, now: Now, /** 오늘이 아닌 날을 보고 있으면 오늘 쉬는지는 알리지 않는다 */ later = false) {
  if (e.sure === false) return '날짜 확인 필요';
  if (e.ends < now.today) return '끝났어요';
  if (e.starts > now.today) return startLabel(e.starts);
  return later || eventToday(e, now) ? leftLabel(e.ends, now.today) : '오늘 쉬어요';
}
export const useKm = (x: { lat?: number; lon?: number }) => { const { here } = useApp(); return here && x.lat != null ? kmLabel(distanceKm(here, x)) : ''; };
export function marketNext(m: Market, now: Now, /** 이날부터 센다 */ from = now.today) {
  if (from > now.today) {
    const d = nextMarketDays(m.days, from, 1)[0];
    return !d ? '' : d === plusDays(now.today, 1) ? '내일 장날' : `${shortDate(d)} 장날`;
  }
  if (marketOn(m.days, now.today) === 'yes') return '오늘 장날';
  if (marketOn(m.days, now.today) === 'maybe') return '오늘 확인 필요';
  if (marketOn(m.days, plusDays(now.today, 1)) === 'yes') return '내일 장날';
  const d = nextMarketDays(m.days, now.today, 1)[0];
  return d ? `${shortDate(d)} 장날` : '';
}
export const MarketRow = memo(function MarketRow({ m, from }: { m: Market; from?: string }) {
  const { now, open } = useApp();
  const km = useKm(m), next = marketNext(m, now, from);
  return <Row tile={m.days.slice(0, 2).join('·')} title={m.name} strong={km ? `현위치에서 ${km}` : next} sub={[km && `· ${next} ·`, m.sido, m.city].filter(Boolean).join(' ')} onPress={() => open({ kind: 'market', id: m.id })} inset={20} side={<Heart id={m.id} name={m.name} />} />;
});

const s = StyleSheet.create({
  heart: { width: 44, height: 48, alignItems: 'center', justifyContent: 'center' },
});
