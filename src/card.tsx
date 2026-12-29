import { useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { eventArt } from './art';
import { dayName } from './calendar';
import type { FreeEvent } from './feed';
import { Icon, type IconName } from './icon';
import { eventLeft, Heart, useKm, WHO } from './rows';
import { useApp } from './state';
import { EDGE, useTheme } from './theme';
import { Art, isUrgent, Press, Sub, T } from './ui';
import { shortDate } from './when';

/** 행사 포스터. 사진이 없거나 열리지 않으면 종류에 맞는 그림을 보여 준다. */
export function Poster({ e, w, h, round = 14 }: { e: FreeEvent; w: number; h: number; round?: number }) {
  const t = useTheme();
  const [bad, setBad] = useState('');
  const ok = !!e.img && bad !== e.img;
  return (
    <View style={{ width: w, height: h, borderRadius: round, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: ok ? t.card : t.tint }}>
      {ok ? <Image source={{ uri: e.img }} onError={() => setBad(e.img!)} style={{ width: w, height: h }} resizeMode="cover" aria-hidden /> : <Art name={eventArt(e)} size={Math.min(w, h) * 0.56} />}
    </View>
  );
}
const KINDS: [string, RegExp][] = [['전시', /전시|미술/], ['공연', /공연|콘서트|클래식|국악|무용|연극|뮤지컬|음악|오페라/], ['축제', /축제/], ['체험', /체험|교육|강좌/], ['영화', /영화/]];
export const kindOf = (e: FreeEvent) => KINDS.find(([, r]) => r.test(e.kind))?.[0] ?? '기타';
/** 카운트다운, 불꽃놀이, 해맞이처럼 이맘때만 하는 것 */
export const isSeason = (e: FreeEvent) => /카운트다운|불꽃|타종|제야|해맞이|해넘이|일출/.test(e.title);
export const spanText = (e: FreeEvent) => (e.starts === e.ends ? dayName(e.starts) : `${shortDate(e.starts)} ~ ${shortDate(e.ends)}`);
const shortTime = (v: string) => v.match(/\d{1,2}:\d{2}(?:\s*[~-]\s*\d{1,2}:\d{2})?/)?.[0].replace(/\s/g, '') ?? '';

const Tag = ({ text, hot, strong }: { text: string; hot?: boolean; strong?: boolean }) => {
  const t = useTheme();
  return <View style={[s.tag, { backgroundColor: strong ? t.accent : hot ? t.tint : t.card }]}><T as="tiny" style={{ fontSize: 12, lineHeight: 16, color: strong ? t.onAccent : hot ? t.hot : t.sub, fontWeight: '700' }}>{text}</T></View>;
};
const Line = ({ icon, text }: { icon: IconName; text: string }) => { const t = useTheme(); return <View style={s.line}><Icon name={icon} size={14} color={t.mute} /><Sub numberOfLines={1} style={s.fill}>{text}</Sub></View>; };

/** 구인 앱의 공고처럼 한눈에 읽히는 행사 카드. 왼쪽은 포스터, 오른쪽은 마감, 제목, 장소, 날짜, 꼬리표. */
export function EventCard({ e }: { e: FreeEvent }) {
  const t = useTheme();
  const { now, open } = useApp();
  const km = useKm(e), left = eventLeft(e, now), time = shortTime(e.time);
  const where = [km || (e.sido === '서울' ? e.gu : `${e.sido} ${e.gu}`), e.spot].filter(Boolean).join(' · ');
  const tags = [e.fee ? '무료' : '요금 확인', ...WHO.filter(([k]) => k !== 'all' && e.withs?.includes(k)).map(([, l]) => l)].slice(0, 4);
  return (
    <View style={[s.card, { borderColor: t.line }]}>
      <Press onPress={() => open({ kind: 'event', id: e.id })} scale={0.98} label={`${e.name}, ${left}, ${where}`} style={s.in}>
        <Poster e={e} w={92} h={122} />
        <View style={s.text}>
          <View style={s.tags}><Tag text={left} strong={isUrgent(left)} hot={!isUrgent(left)} /><Tag text={kindOf(e)} /></View>
          <T as="row" numberOfLines={2} style={s.title}>{e.name}</T>
          <Line icon="pin" text={where} />
          <Line icon="calendar" text={[spanText(e), time].filter(Boolean).join('  ')} />
          <Sub numberOfLines={1} style={{ fontSize: 13, lineHeight: 18, color: t.hot, fontWeight: '600' }}>{tags.join(' · ')}</Sub>
        </View>
      </Press>
      <View style={s.heart}><Heart id={e.id} name={e.name} /></View>
    </View>
  );
}
/** 옆으로 넘겨 보는 포스터 */
export function PosterCard({ e }: { e: FreeEvent }) {
  const { now, open } = useApp();
  const left = eventLeft(e, now);
  return (
    <Press onPress={() => open({ kind: 'event', id: e.id })} label={`${e.name}, ${left}`} style={{ width: 118 }}>
      <Poster e={e} w={118} h={146} round={16} />
      <View style={s.badge}><Tag text={left} strong={isUrgent(left)} hot={!isUrgent(left)} /></View>
      <T as="small" numberOfLines={1} style={{ marginTop: 6, fontWeight: '600' }}>{e.name}</T>
      <Sub numberOfLines={1} style={{ fontSize: 13, lineHeight: 18 }}>{e.sido === '서울' ? e.gu : `${e.sido} ${e.gu}`}</Sub>
    </Press>
  );
}
const s = StyleSheet.create({
  fill: { flex: 1 },
  card: { marginHorizontal: EDGE, borderBottomWidth: StyleSheet.hairlineWidth },
  in: { flexDirection: 'row', gap: 14, paddingVertical: 14 },
  text: { flex: 1, justifyContent: 'center', gap: 3 },
  tags: { flexDirection: 'row', gap: 5, marginBottom: 1, paddingRight: 36 },
  tag: { borderRadius: 7, paddingHorizontal: 7, paddingVertical: 3 },
  title: { lineHeight: 23, fontWeight: '700' },
  line: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  heart: { position: 'absolute', right: -11, top: 4 },
  badge: { position: 'absolute', left: 8, top: 8 },
});
