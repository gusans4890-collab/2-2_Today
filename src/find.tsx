import { useMemo, useState } from 'react';
import { FlatList, StyleSheet, TextInput, View } from 'react-native';
import { Icon } from './icon';
import type { Market } from './feed';
import { marketOn, nextMarketDays } from './market';
import { origin } from './order';
import { findMarkets } from './search';
import { EventCard } from './card';
import { Heart } from './rows';
import { sorted, useApp } from './state';
import { EDGE, type, useTheme } from './theme';
import { Foot, Head, Press, Row, Sub, T } from './ui';
import { daysBetween, shortDate, type Now } from './when';

const WEEK = '일월화수목금토';
function nextText(m: Market, now: Now) {
  const d = marketOn(m.days, now.today) === 'yes' ? now.today : nextMarketDays(m.days, now.today, 2).find((x) => x > now.today);
  if (!d) return { when: '', date: '' };
  const n = daysBetween(now.today, d);
  return { when: n === 0 ? '오늘 장날' : n === 1 ? '내일' : `${n}일 뒤`, date: `${shortDate(d)} ${WEEK[new Date(`${d}T00:00:00Z`).getUTCDay()]}요일` };
}
function Found({ m }: { m: Market }) {
  const { now, open } = useApp();
  const { when, date } = nextText(m, now);
  const ends = m.days.map((d) => d % 10).join('·');
  return <Row tile={m.days.slice(0, 2).map((d) => d % 10).join('·')} title={m.name} strong={when} sub={`${when === '오늘 장날' ? '' : `${date}, `}끝자리 ${ends}일`} more={m.addr} onPress={() => open({ kind: 'market', id: m.id })} inset={EDGE} side={<Heart id={m.id} name={m.name} />} />;
}

function Box({ text, setText, hint, label }: { text: string; setText: (v: string) => void; hint: string; label: string }) {
  const t = useTheme();
  return (
      <View style={[s.box, { backgroundColor: t.card }]}>
        <Icon name="search" size={20} color={t.sub} />
        <TextInput value={text} onChangeText={setText} autoFocus placeholder={hint} placeholderTextColor={t.sub} accessibilityLabel={label} returnKeyType="search" autoCorrect={false}
          style={[type.row, s.input, { color: t.ink, fontWeight: '500' }]} />
        {!!text && <Press label="지우기" onPress={() => setText('')} style={s.clear}><Icon name="clear" size={20} color={t.sub} /></Press>}
      </View>
  );
}
/** 다가오는 무료 행사와 축제를 이름, 장소, 지역으로 찾는 화면 */
export function FindEvent() {
  const { feed, now } = useApp();
  const [text, setText] = useState('');
  const words = text.toLowerCase().split(/\s+/).filter(Boolean);
  const found = useMemo(() => (words.length ? [...feed!.events, ...feed!.festivals].filter((e) => {
    const all = [e.title, e.name, e.place, e.sido, e.gu, e.kind, e.host].join(' ').toLowerCase();
    return e.ends >= now.today && words.every((w) => all.includes(w));
  }) : []), [feed, now.today, text]);
  return (
    <View style={s.fill}>
      <Box text={text} setText={setText} hint="행사 이름, 장소, 지역" label="행사 검색" />
      <FlatList data={found} keyExtractor={(e) => e.id} renderItem={({ item }) => <EventCard e={item} />} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentContainerStyle={s.list} showsVerticalScrollIndicator={false}
        ListHeaderComponent={found.length ? <Sub style={s.count}>{`${found.length}개를 찾았어요`}</Sub> : <Foot>{words.length ? '찾는 행사가 없어요. 낱말을 짧게 써 보세요.' : '예: 불꽃, 카운트다운, 미술관, 부산'}</Foot>} />
    </View>
  );
}

/** 전국의 장을 이름이나 동네로 찾는 화면 */
export function FindMarket() {
  const app = useApp();
  const [text, setText] = useState('');
  const all = app.feed!.markets;
  const found = useMemo(() => findMarkets(all, text), [all, text]);
  const asked = !!text.trim();
  // 찾는 것이 없으면 가까운 곳이나 고른 지역의 장을 대신 보여 준다.
  const from = origin({ here: app.here, region: app.region, gu: app.gu, areas: app.feed!.areas });
  const near = from ? sorted(all, app, 'near').slice(0, 5) : [];
  const list = found.length ? found : near;
  return (
    <View style={s.fill}>
      <Box text={text} setText={setText} hint="시장 이름이나 동네" label="시장 검색" />
      <FlatList data={list} keyExtractor={(m) => m.id} renderItem={({ item }) => <Found m={item} />} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentContainerStyle={s.list} showsVerticalScrollIndicator={false}
        ListHeaderComponent={found.length ? <Sub style={s.count}>{`전국에서 ${found.length}곳을 찾았어요`}</Sub> : (
          <>
            {asked ? <View style={s.none}><T as="row" style={s.mid}>찾는 시장이 없어요</T><Sub style={s.mid}>이름을 짧게 쓰거나 동네 이름으로 찾아 보세요. 날마다 여는 상설 시장은 나오지 않아요.</Sub></View>
              : <Foot>이름의 일부나 동네, 첫소리로도 찾을 수 있어요. 예: 모란, 화천, ㅁㄹ</Foot>}
            {!!near.length && <Head text={app.here ? '가까운 장' : `${app.gu || app.region}에서 가까운 장`} />}
          </>
        )} />
    </View>
  );
}
const s = StyleSheet.create({
  fill: { flex: 1 },
  mid: { textAlign: 'center' },
  box: { flexDirection: 'row', alignItems: 'center', gap: 10, height: 52, borderRadius: 16, marginHorizontal: EDGE, marginTop: 4, paddingLeft: 16, paddingRight: 6 },
  input: { flex: 1, height: 52, minWidth: 0, padding: 0, ...({ outlineStyle: 'none' } as object) },
  clear: { width: 40, height: 44, alignItems: 'center', justifyContent: 'center' },
  list: { paddingBottom: 60 },
  count: { paddingHorizontal: EDGE, marginTop: 20, marginBottom: 4 },
  none: { gap: 6, paddingHorizontal: 32, paddingTop: 56 },
});
