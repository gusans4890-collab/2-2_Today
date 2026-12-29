import { memo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { eventArt } from './art';
import { dayName } from './calendar';
import { beside, type FreeEvent } from './feed';
import { Icon, type IconName } from './icon';
import { Photo } from './photo';
import { eventLeft, Heart, useKm } from './rows';
import { useApp, type Page } from './state';
import { EDGE, useTheme } from './theme';
import { Art, isUrgent, Press, Sub, T } from './ui';
import { shortDate } from './when';

/** 행사 포스터. 사진이 없거나 열리지 않으면 종류에 맞는 그림을 보여 준다. */
export function Poster({ e, w, h, round = 14, big }: { e: FreeEvent; w: number; h: number; round?: number; /** 상세 화면의 선명한 사진 */ big?: boolean }) {
  const t = useTheme();
  const [bad, setBad] = useState('');
  const [first, setFirst] = useState(true);
  // 줄인 사진이 열리지 않으면 원래 사진을 한 번 더 받아 본다.
  const uri = beside((big || !first ? e.img : e.thumb || e.img) ?? '');
  const ok = !!uri && bad !== uri;
  return (
    <View style={{ width: w, height: h, borderRadius: round, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: ok ? t.card : t.tint }}>
      {ok && big && !!e.thumb && e.thumb !== e.img && <View style={StyleSheet.absoluteFill}><Photo uri={beside(e.thumb)} w={w} h={h} whole={e.whole} onBad={() => {}} /></View>}
      {ok ? <Photo uri={uri} w={w} h={h} whole={e.whole} onBad={() => (first && !big && e.thumb && e.thumb !== e.img ? setFirst(false) : setBad(uri))} /> : <Art name={eventArt(e)} size={Math.min(w, h) * 0.56} />}
      {ok && e.venue && <View style={s.venue}><T as="tiny" style={{ color: '#FFFFFF', fontWeight: '600' }}>장소 사진</T></View>}
    </View>
  );
}
/** 포스터를 자르지 않고 화면 가득 보여 준다. 시간, 출연, 예매 안내가 포스터에만 적힌 행사가 많다. */
export function PosterView({ id }: { id: string }) {
  const { feed } = useApp();
  const t = useTheme();
  const [box, setBox] = useState({ w: 0, h: 0 });
  const [bad, setBad] = useState(false);
  const e = feed!.events.find((x) => x.id === id) ?? feed!.festivals.find((x) => x.id === id);
  return (
    <View style={s.view} onLayout={(x) => setBox({ w: x.nativeEvent.layout.width, h: x.nativeEvent.layout.height - 34 })}>
      {!!e?.img && !bad && box.w > 0 && <Photo uri={beside(e.img)} w={box.w} h={box.h} whole onBad={() => setBad(true)} />}
      {bad && <T style={{ color: t.sub, textAlign: 'center', marginTop: 80 }}>지금은 사진을 불러올 수 없어요</T>}
    </View>
  );
}
const KINDS: [string, RegExp][] = [['연극', /연극/], ['뮤지컬', /뮤지컬|오페라/], ['무용', /무용|발레/], ['국악', /국악/], ['클래식', /클래식|독주|독창/], ['콘서트', /콘서트|음악|대중/], ['어린이', /아동/], ['공연', /공연/], ['전시', /전시|미술/], ['축제', /축제/], ['팝업', /팝업/], ['체험', /체험|교육|강좌/], ['영화', /영화/]];
export const kindOf = (e: FreeEvent) => KINDS.find(([, r]) => r.test(e.kind))?.[0] ?? '기타';
/** 공연 탭에 모으는 것 */
export const SHOW = ['연극', '뮤지컬', '콘서트', '클래식', '국악', '무용', '어린이', '공연'];
export const isShow = (e: FreeEvent) => SHOW.includes(kindOf(e));
/** 화면에서 고르는 묶음. 자료마다 콘서트와 클래식을 섞어 적어 음악 하나로 묶고, 몇 개 없는 종류(기타)는 전체에서만 보여 준다. */
export const SHOW_CATS = ['연극', '뮤지컬', '음악'];
const GROUP: Record<string, string> = { 콘서트: '음악', 클래식: '음악', 국악: '음악', 팝업: '체험', 무용: '기타', 어린이: '기타', 공연: '기타', 영화: '기타' };
export const groupOf = (e: FreeEvent) => { const k = kindOf(e); return GROUP[k] ?? k; };
/** 카운트다운, 불꽃놀이, 해맞이처럼 이맘때만 하는 것 */
export const isSeason = (e: FreeEvent) => /카운트다운|불꽃|타종|제야|해맞이|해넘이|일출/.test(e.name);
export const spanText = (e: FreeEvent) => (e.starts === e.ends ? dayName(e.starts) : `${shortDate(e.starts)} ~ ${shortDate(e.ends)}`);
const shortTime = (v: string) => v.match(/\d{1,2}:\d{2}(?:\s*[~-]\s*\d{1,2}:\d{2})?/)?.[0].replace(/\s/g, '') ?? '';

const Tag = ({ text, on, hot }: { text: string; on?: boolean; hot?: boolean }) => {
  const t = useTheme();
  return <View style={[s.tag, { backgroundColor: on ? t.accent : hot ? t.tint : t.card }]}><T as="tiny" style={{ fontSize: 12, lineHeight: 16, color: on ? t.onAccent : hot ? t.hot : t.sub, fontWeight: '700' }}>{text}</T></View>;
};
/** 무료는 살구색, 유료는 검은 바탕에 금액. 어디서나 같은 모양으로 보여 준다. */
export const Cost = ({ e }: { e: FreeEvent }) => {
  const t = useTheme();
  return <View style={[s.tag, { backgroundColor: e.free ? t.accent : e.cost === '요금 확인' ? t.card : t.ink }]}><T as="tiny" style={{ fontSize: 12, lineHeight: 16, fontWeight: '800', color: e.free ? t.onAccent : e.cost === '요금 확인' ? t.sub : t.bg }}>{e.cost || '요금 확인'}</T></View>;
};
const Line = ({ icon, text }: { icon: IconName; text: string }) => { const t = useTheme(); return <View style={s.line}><Icon name={icon} size={14} color={t.mute} /><Sub numberOfLines={1} style={s.fill}>{text}</Sub></View>; };

/** 구인 앱의 공고처럼 한눈에 읽히는 행사 카드. 왼쪽은 포스터, 오른쪽은 마감, 제목, 장소, 날짜, 꼬리표. */
export function EventCard({ e, later }: { e: FreeEvent; later?: boolean }) {
  const { now, open, day, until } = useApp();
  return <EventBody e={e} km={useKm(e)} left={eventLeft(e, now, later ?? (!!until || day !== now.today))} open={open} />;
}
// 찜이나 시계처럼 이 카드와 상관없는 것이 바뀔 때는 다시 그리지 않는다.
const EventBody = memo(function EventBody({ e, km, left, open }: { e: FreeEvent; km: string; left: string; open: (p: Page) => void }) {
  const t = useTheme();
  const time = shortTime(e.time);
  const where = [km || (e.sido === '서울' ? e.gu : `${e.sido} ${e.gu}`), e.spot].filter(Boolean).join(' · ');
  return (
    <View style={[s.card, { borderColor: t.line }]}>
      <Press onPress={() => open({ kind: 'event', id: e.id })} scale={0.98} label={`${e.name}, ${e.cost || '요금 확인'}, ${left}, ${where}`} style={s.in}>
        <Poster e={e} w={92} h={122} />
        <View style={s.text}>
          <View style={s.tags}><Cost e={e} /><Tag text={left} hot={isUrgent(left)} /></View>
          <T as="row" numberOfLines={2} style={s.title}>{e.name}</T>
          <Line icon="pin" text={where} />
          <Line icon="calendar" text={[spanText(e), time].filter(Boolean).join('  ')} />
        </View>
      </Press>
      <View style={s.heart}><Heart id={e.id} name={e.name} /></View>
    </View>
  );
});
/** 옆으로 넘겨 보는 포스터 */
export function PosterCard({ e, w = 118, h = 146, plate }: { e: FreeEvent; w?: number; h?: number; /** 색 바탕 위에서 글자가 또렷하도록 흰 판에 올린다 */ plate?: boolean }) {
  const t = useTheme();
  const { now, open } = useApp();
  const left = eventLeft(e, now);
  return (
    <Press onPress={() => open({ kind: 'event', id: e.id })} label={`${e.name}, ${left}`} style={[{ width: w }, plate && { backgroundColor: t.bg, borderRadius: 18, overflow: 'hidden' }]}>
      <Poster e={e} w={w} h={h} round={plate ? 0 : 16} />
      {!plate && <View style={s.badge}><Cost e={e} /></View>}
      <View style={plate && s.plate}>
      <T as="small" numberOfLines={1} style={{ marginTop: plate ? 0 : 6, fontWeight: '700' }}>{e.name}</T>
      <Sub numberOfLines={1} style={{ fontSize: 13, lineHeight: 18 }}>{`${left} · ${e.sido === '서울' ? e.gu : e.sido}`}</Sub>
      </View>
    </Press>
  );
}
const s = StyleSheet.create({
  view: { flex: 1, paddingBottom: 34 },
  fill: { flex: 1 },
  card: { marginHorizontal: EDGE, borderBottomWidth: StyleSheet.hairlineWidth },
  in: { flexDirection: 'row', gap: 14, paddingVertical: 14 },
  text: { flex: 1, justifyContent: 'center', gap: 3 },
  tags: { flexDirection: 'row', gap: 5, marginBottom: 1, paddingRight: 36 },
  tag: { borderRadius: 7, paddingHorizontal: 7, paddingVertical: 3 },
  title: { lineHeight: 23, fontWeight: '700' },
  line: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  heart: { position: 'absolute', right: -11, top: 4 },
  venue: { position: 'absolute', right: 6, bottom: 6, borderRadius: 6, paddingHorizontal: 5, paddingVertical: 1, backgroundColor: '#00000099' },
  plate: { paddingHorizontal: 12, paddingTop: 9, paddingBottom: 11 },
  badge: { position: 'absolute', left: 8, top: 8 },
});
