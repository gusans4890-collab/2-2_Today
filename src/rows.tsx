import Ionicons from '@expo/vector-icons/Ionicons';
import { useRef } from 'react';
import { Animated, Linking, StyleSheet, View } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import { brandArt, type ArtName } from './art';
import type { Brand, FreeEvent, Market } from './feed';
import { marketOn, nextMarketDays, plusDays } from './market';
import { naverMap, type Place } from './naver';
import { useApp } from './state';
import { type as size, useTheme } from './theme';
import { Art, bump, native, Press, Row, T, tick, u } from './ui';
import { brandState, distanceKm, eventToday, kmLabel, leftLabel, NEED, shortDate, urgency, type Now } from './when';

export const openLink = (url: string) => (native ? WebBrowser.openBrowserAsync(url).catch(() => Linking.openURL(url)) : Linking.openURL(url));
/** 네이버 지도 앱을 열고, 앱이 없으면 네이버 지도 웹을 연다. */
export const openMap = (p: Place) => {
  const m = naverMap(p);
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
      <Animated.View style={{ transform: [{ scale: v }] }}><Ionicons name={on ? 'heart' : 'heart-outline'} size={22} color={on ? t.accent : t.sub} /></Animated.View>
    </Press>
  );
}
export function BrandRow({ b }: { b: Brand }) {
  const { now, open } = useApp();
  return <Row art={brandArt(b.icon, b.title)} title={b.title} strong={brandLeft(b, now)} sub={b.need.length ? b.need.map((n) => NEED[n]).join(', ') : '누구나'}
    onPress={() => open({ kind: 'brand', id: b.id })} inset={20} side={<Heart id={b.id} name={b.title} />} />;
}

/** 이 행사 정보를 준 곳 */
export const sourceOf = (e: FreeEvent) => (e.id.startsWith('seoul-') ? '서울문화포털' : e.id.startsWith('kcisa-') ? '한눈에보는문화정보' : e.id.startsWith('fest-') ? '전국문화축제표준데이터' : '전국공연행사정보표준데이터');
export function eventLeft(e: FreeEvent, now: Now) {
  if (e.sure === false) return '날짜 확인 필요';
  if (e.ends < now.today) return '끝났어요';
  if (e.starts > now.today) return startLabel(e.starts);
  return eventToday(e, now) ? leftLabel(e.ends, now.today) : '오늘 쉬어요';
}
const useKm = (x: { lat?: number; lon?: number }) => { const { here } = useApp(); return here && x.lat != null ? kmLabel(distanceKm(here, x)) : ''; };
export function EventRow({ e }: { e: FreeEvent }) {
  const { now, open } = useApp();
  const km = useKm(e);
  const where = e.sido === '서울' ? e.gu : `${e.sido} ${e.gu}`;
  // 앞의 날짜 칸은 아직 시작 전이면 시작하는 날, 열리고 있으면 끝나는 날이다.
  const d = e.starts > now.today ? e.starts : e.ends;
  return <Row tile={[`${+d.slice(5, 7)}월`, `${+d.slice(8)}`]} more={e.host && e.host !== e.spot ? `주최 ${e.host}` : `출처 ${sourceOf(e)}`} title={e.name} strong={eventLeft(e, now)} sub={[km || where, e.spot].filter(Boolean).join(' ')} onPress={() => open({ kind: 'event', id: e.id })} inset={20} side={<Heart id={e.id} name={e.name} />} />;
}

export function marketNext(m: Market, now: Now) {
  if (marketOn(m.days, now.today) === 'yes') return '오늘 장날';
  if (marketOn(m.days, now.today) === 'maybe') return '오늘 확인 필요';
  if (marketOn(m.days, plusDays(now.today, 1)) === 'yes') return '내일 장날';
  const d = nextMarketDays(m.days, now.today, 1)[0];
  return d ? `${shortDate(d)} 장날` : '';
}
export function MarketRow({ m }: { m: Market }) {
  const { now, open } = useApp();
  const km = useKm(m);
  return <Row tile={m.days.slice(0, 2).join('·')} title={m.name} strong={marketNext(m, now)} sub={[km, m.sido, m.city].filter(Boolean).join(' ')} onPress={() => open({ kind: 'market', id: m.id })} inset={20} side={<Heart id={m.id} name={m.name} />} />;
}

export const WHO: [string, string, ArtName][] = [['all', '전체', 'all'], ['kid', '아이와', 'kid'], ['family', '가족', 'family'], ['couple', '커플', 'couple'], ['parents', '부모님', 'parents']];
/** 누구와 갈지 고르는 그림 버튼 한 줄 */
export function WhoPick({ value, onPick }: { value?: string; onPick: (k: string) => void }) {
  const t = useTheme();
  const { feed } = useApp();
  const show = WHO.filter(([k]) => k === 'all' || feed!.events.filter((e) => e.withs?.includes(k)).length >= 5);
  return (
    <View style={s.who}>
      {show.map(([k, l, art]) => (
        <View key={k} style={u.fill}>
          <Press role="radio" checked={value === k} label={l} scale={0.93} onPress={() => { tick(); onPick(k); }} style={s.whoItem}>
            <View style={[s.whoPic, { backgroundColor: value === k ? t.tint : t.card, borderColor: value === k ? t.accent : 'transparent' }]}><Art name={art} size={42} /></View>
            <T style={[size.small, { color: value === k ? t.hot : t.ink, fontWeight: value === k ? '700' : '500' }]}>{l}</T>
          </Press>
        </View>
      ))}
    </View>
  );
}
const s = StyleSheet.create({
  heart: { width: 44, height: 48, alignItems: 'center', justifyContent: 'center' },
  who: { flexDirection: 'row', marginHorizontal: 14 },
  whoItem: { alignItems: 'center', gap: 6 },
  whoPic: { width: 60, height: 60, borderRadius: 22, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5 },
});
