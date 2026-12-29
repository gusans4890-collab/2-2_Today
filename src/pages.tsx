import { useState, type ReactNode } from 'react';
import { Linking, ScrollView, StyleSheet, View } from 'react-native';
import { Icon } from './icon';
import { brandArt, type ArtName } from './art';
import { marketOn, nextMarketDays } from './market';
import type { FreeEvent } from './feed';
import { hasPlace, mapQuery } from './naver';
import { BrandRow, brandLeft, eventLeft, marketNext, openLink, openMap, sourceOf } from './rows';
import { pickEvents, useCoupons } from './screens';
import { Cost, EventCard, isShow, Poster } from './card';
import { nextWednesday } from './culture-day';
import type { Sort } from './order';
import { REGIONS, sorted, useApp } from './state';
import { EDGE, useTheme } from './theme';
import { Art, Big, bump, Card, Choices, Foot, Head, isUrgent, Next, Press, Row, Sub, T, tick, Toggle } from './ui';
import { brandState, canGet, distanceKm, eventToday, isStanding, kmLabel, NEED, shortDate, type Now } from './when';

const WEEK = '일월화수목금토';

export function Standing() {
  const { feed, now, mine, region } = useApp();
  const coupons = useCoupons();
  const list = feed!.brands.filter((b) => isStanding(b, now) && brandState(b, now) !== 'over' && (b.area === '전국' || !region || b.area === region) && (!mine.length || canGet(b, mine)));
  return (
    <ScrollView contentContainerStyle={s.body} showsVerticalScrollIndicator={false}>
      {!!coupons.length && <><Head tight text="지금 챙길 쿠폰" />{coupons.map((b) => <BrandRow key={b.id} b={b} />)}</>}
      {!!list.length && <><Head text="회원이면 받아요" />{list.map((b) => <BrandRow key={b.id} b={b} />)}</>}
      <Head text="요일마다 무료로 들어가요" />
      {feed!.weekly.map((w) => (
        <Row key={w.id} art="museum" title={`${w.brand} ${w.title}`} strong={w.weekday === now.weekday ? '오늘' : `${WEEK[w.weekday]}요일`} sub={w.time ? w.time.replace('~', '부터 ') + '까지' : w.note} onPress={() => openLink(w.link)} inset={20} right={<Next />} />
      ))}
      <Foot>휴관일이나 특별 전시에는 달라질 수 있으니 가기 전에 확인해 주세요.</Foot>
    </ScrollView>
  );
}

/** 다가오는 수요일, 문화가 있는 날의 혜택 */
export function Wed() {
  const { feed, now, open } = useApp();
  const { date, movie } = nextWednesday(now.today);
  const free = feed!.weekly.filter((w) => w.weekday === 3);
  const special = [...feed!.events, ...feed!.festivals].filter((e) => e.starts <= date && e.ends >= date && /문화가\s*있는\s*날|문화요일/.test(e.title + e.about));
  const shows = feed!.events.filter((e) => isShow(e) && eventToday(e, { today: date, minutes: 0, weekday: 3 })).sort((a, b) => +!!b.free - +!!a.free);
  return (
    <ScrollView contentContainerStyle={s.body} showsVerticalScrollIndicator={false}>
      <T as="title" style={s.wedTitle}>{`${shortDate(date)} 수요일`}</T>
      <Sub style={s.wedSub}>매주 수요일은 문화가 있는 날이에요. 혜택은 곳마다 달라요.</Sub>
      {movie && <Row art="ticket" title="영화 1만 원" strong="오후 5시부터 9시 사이에 시작하는 영화" sub="" more="CGV, 롯데시네마, 메가박스. 청소년 8천 원" inset={20} />}
      {free.map((w) => <Row key={w.id} art="museum" title={`${w.brand} ${w.title}`} strong={w.time ? w.time.replace('~', '부터 ') + '까지' : '매주 수요일'} sub="" more={w.note} onPress={() => openLink(w.link)} inset={20} right={<Next />} />)}
      {!!special.length && <><Head text="이날 특별 행사" />{special.map((e) => <EventCard key={e.id} e={e} />)}</>}
      {!!shows.length && <><Head text="이날 볼 수 있는 공연" />{shows.slice(0, 12).map((e) => <EventCard key={e.id} e={e} />)}</>}
      <Foot>영화 할인은 매달 둘째와 마지막 수요일에만 하고 특별관은 빠질 수 있어요. 극장과 시설 사정에 따라 달라질 수 있어요.</Foot>
    </ScrollView>
  );
}

const PEOPLE = [['all', '상관없어요'], ['family', '가족'], ['couple', '커플'], ['parents', '부모님']] as const;
/** 지역, 함께 갈 사람, 순서를 한 곳에서 고른다. */
export function Filter({ of, close }: { of: 'events' | 'shows' | 'markets'; close: () => void }) {
  const app = useApp();
  const { feed, region, gu, here } = app;
  const src: { sido: string; gu?: string; city?: string }[] = of !== 'markets' ? feed!.events : [...feed!.markets];
  const gus = region ? [...new Set(src.filter((x) => x.sido === region).map((x) => x.gu ?? x.city ?? '').filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ko')) : [];
  const count = of !== 'markets' ? pickEvents(app, { shows: of === 'shows' }).length : sorted(feed!.markets, app).length;
  const t = useTheme();
  const sorts: (readonly [Sort, string])[] = [['end', of !== 'markets' ? '곧 끝나는 것부터' : '기본'], ...(of !== 'markets' ? [['new', '새로 나온 것부터'] as const] : []), ...(region ? [['near', '가까운 곳부터'] as const] : [])];
  return (
    <View style={s.fill}>
      <ScrollView contentContainerStyle={s.body} showsVerticalScrollIndicator={false}>
        <Head tight text="어디로 갈까요?" />
        <Card>
          <Press role="switch" checked={!!here} label="현위치에서 가까운 순" scale={0.99} onPress={() => { tick(); here ? app.leave() : app.locate(); }} style={s.option}>
            <View style={s.fill}><T as="row">현위치에서 가까운 순</T><Sub>{app.whereMsg || '위치는 휴대폰 밖으로 나가지 않아요'}</Sub></View><Toggle on={!!here} />
          </Press>
        </Card>
        <View style={s.gap} />
        <Choices items={['전국', ...REGIONS]} value={here ? '' : region || '전국'} onChange={(r) => app.setRegion(r === '전국' ? '' : r)} />
        {gus.length > 1 && !here && <><Head text={`${region} 어디쯤이에요?`} /><Choices items={['전체', ...gus]} value={gu || '전체'} onChange={(g) => app.setGu(g === '전체' ? '' : g)} /></>}
        {of !== 'markets' && <><Head text="누구와 가요?" /><Choices items={PEOPLE.map(([, l]) => l)} value={PEOPLE.find(([k]) => k === app.who)?.[1] ?? '상관없어요'} onChange={(l) => app.setWho(PEOPLE.find(([, x]) => x === l)![0])} /></>}
        {!here && <><Head text="어떤 순서로 볼까요?" /><Choices items={sorts.map(([, l]) => l)} value={sorts.find(([k]) => k === app.sort)?.[1] ?? sorts[0][1]} onChange={(l) => app.setSort(sorts.find(([, x]) => x === l)![0])} /></>}
      </ScrollView>
      <View style={[s.actions, { backgroundColor: t.bg }]}><View style={s.fill}><Big text={of !== 'markets' ? `${of === 'shows' ? '공연' : '행사'} ${count}개 보기` : `시장 ${count}곳에서 보기`} onPress={close} /></View></View>
    </View>
  );
}

/** 소개 글. 길면 네 줄만 보여 주고, 누르면 앱 안에서 다 펼친다. */
function About({ text }: { text: string }) {
  const t = useTheme();
  const [all, setAll] = useState(false);
  const long = text.length > 110 || text.split('\n').length > 4;
  return (
    <View style={{ marginTop: 16 }}>
      <T numberOfLines={long && !all ? 4 : undefined}>{text}</T>
      {long && <Press label={all ? '소개 접기' : '소개 더 보기'} onPress={() => { tick(); setAll(!all); }} style={s.more}><T as="small" style={{ color: t.hot, fontWeight: '700' }}>{all ? '접기' : '더 보기'}</T></Press>}
    </View>
  );
}
type Fact = [string, string, (() => void)?, string?];
/** 상세 화면의 공통 틀. 값이 없는 줄은 나오지 않는다. */
function Page({ poster, id, art, over, title, strong, text, facts, main, map, foot, extra }: {
  poster?: FreeEvent; id: string; art?: ArtName; over: string; title: string; strong: string; text?: string; facts: Fact[]; main?: [string, () => void]; map?: () => void; foot?: string; extra?: ReactNode;
}) {
  const t = useTheme();
  const { saved, save } = useApp();
  const on = saved.includes(id);
  return (
    <View style={s.fill}>
      <ScrollView contentContainerStyle={s.body} showsVerticalScrollIndicator={false}>
        <View style={s.hero}>
          <View style={s.lead}>
            <View style={s.fill}>
              {poster && <View style={s.cost}><Cost e={poster} /></View>}
              <Sub>{over}</Sub>
              <T as="head" style={{ marginTop: 4 }} accessibilityRole="header">{title}</T>
              <T as="row" style={{ color: isUrgent(strong) ? t.hot : t.sub, marginTop: 8 }}>{strong}</T>
            </View>
            {poster ? <Poster big e={poster} w={120} h={160} round={18} /> : art && <Art name={art} size={104} />}
          </View>
          {!!text && <About text={text} />}
        </View>
        <Card>
          {facts.filter((f) => f[1]).map(([k, v, go, hint]) => {
            const body = (
              <>
                <Sub style={s.key}>{k}</Sub>
                <View style={s.fill}><T>{v}</T>{!!hint && <T as="small" style={{ color: t.sub, marginTop: 2 }}>{hint}</T>}</View>
                {!!go && <View style={s.arrow}><Next /></View>}
              </>
            );
            return go ? <Press key={k} role="link" label={`${k} ${v} ${hint ?? ''}`} scale={0.99} onPress={go} style={s.fact}>{body}</Press> : <View key={k} style={s.fact}>{body}</View>;
          })}
        </Card>
        {!!foot && <Foot>{foot}</Foot>}
      </ScrollView>
      <View style={[s.actions, { backgroundColor: t.bg }]}>
        <Press label={on ? '찜 해제' : '찜하기'} selected={on} onPress={() => { bump(); save(id); }} style={[s.square, { backgroundColor: t.card }]}>
          <Icon name={on ? 'heart' : 'heartLine'} size={24} color={on ? t.accent : t.ink} />
        </Press>
        {extra}
        {!!map && <View style={s.fill}><Big text="네이버 지도" icon={main ? undefined : 'pin'} soft={!!main} onPress={map} /></View>}
        {!!main && <View style={{ flex: map ? 1.35 : 1 }}><Big text={main[0]} onPress={main[1]} /></View>}
      </View>
    </View>
  );
}

const day = (d: string) => `${shortDate(d)} ${WEEK[new Date(`${d}T00:00:00Z`).getUTCDay()]}요일`;
const closedText = (closed: number[], n: Now) => (closed.length ? `${closed.map((d) => WEEK[d]).join(', ')}요일${closed.includes(n.weekday) ? ' (오늘)' : ''}` : '');

export function Detail({ kind, id }: { kind: 'brand' | 'event' | 'market'; id: string }) {
  const t = useTheme();
  const { feed, now, got, toggleGot, here, say } = useApp();
  const away = (x: { lat?: number; lon?: number }) => (here && x.lat != null ? `현위치에서 ${kmLabel(distanceKm(here, x))}` : '');
  if (kind === 'brand') {
    const b = feed!.brands.find((x) => x.id === id);
    if (!b) return <Gone />;
    const done = got.includes(id);
    return <Page id={id} art={brandArt(b.icon, b.title)} over={b.brand} title={b.title} strong={brandLeft(b, now)} text={b.note} facts={[
      ['받는 방식', b.how === '공짜' ? '누구나 바로' : b.how === '추첨' ? '응모한 뒤 추첨' : '조건이 맞으면 받아요'],
      ['필요한 것', b.need.map((n) => NEED[n]).join(', ')],
      ['기간', b.starts && b.ends ? (b.starts === b.ends ? `${day(b.starts)}${b.time ? ` ${b.time.replace('~', '부터 ')}까지` : ''}` : `${shortDate(b.starts)}부터 ${shortDate(b.ends)}까지`) : '정해진 날이 없어요'],
      ['지역', b.area], ['확인한 날', shortDate(b.checked)],
    ]} main={['공식 페이지로 가기', () => openLink(b.link)]} extra={
      <Press label={done ? '받음 취소' : '받았어요'} selected={done} onPress={() => { bump(); toggleGot(id); say(done ? '받음을 취소했어요' : '받은 혜택으로 옮겼어요', () => { toggleGot(id); say('되돌렸어요'); }); }} style={[s.square, { backgroundColor: done ? t.tint : t.card }]}>
        <Icon name={done ? 'done' : 'doneLine'} size={25} color={done ? t.hot : t.ink} />
      </Press>
    } />;
  }
  if (kind === 'market') {
    const m = feed!.markets.find((x) => x.id === id);
    if (!m) return <Gone />;
    const map = () => openMap({ name: m.name, query: m.addr, lat: m.lat, lon: m.lon });
    return <Page id={id} art="market" over={`${m.sido} ${m.city}`} title={m.name} strong={marketNext(m, now)} facts={[
      ['장날', `날짜가 ${m.days.map((d) => d % 10).join(', ')}로 끝나는 날`],
      ['다음 장날', nextMarketDays(m.days, now.today, 4).map(shortDate).join(', ')],
      ['주소', m.addr, map, '네이버 지도에서 보기'], ['거리', away(m)],
      ['파는 것', m.sells.join(', ')], ['점포', m.shops ? `${m.shops}곳` : ''], ['화장실', m.toilet ? '있어요' : ''], ['주차장', m.parking ? '있어요' : ''],
      ['평소', m.always ? '장날이 아니어도 문을 여는 상설 시장이에요' : ''],
    ]} map={map} foot={`${marketOn(m.days, now.today) === 'maybe' ? '31일에는 쉬는 곳이 있으니 꼭 확인해 주세요. ' : ''}${shortDate(m.asOf)} 기준 자료예요. 명절이나 날씨에 따라 장이 쉴 수 있어요.`} />;
  }
  const e = feed!.events.find((x) => x.id === id) ?? feed!.festivals.find((x) => x.id === id);
  if (!e) return <Gone />;
  const paid = !e.fee; // 축제 자료에는 요금이 없다.
  const map = () => openMap({ name: e.spot || e.place, query: mapQuery(e), lat: e.lat, lon: e.lon });
  const real = hasPlace(e);
  // 예매하는 창이 있으면 그리로 바로 가고, 유료 공연인데 주소가 없으면 이름으로 예매처를 찾아 준다.
  const priced = !e.free && e.cost !== '요금 확인';
  const book: [string, () => void] | undefined = e.book && (e.bookAt === 'now' || priced) ? [e.free ? '예약하기' : '예매하기', () => openLink(e.book!)]
    : isShow(e) && priced ? ['예매처 찾기', () => openLink(`https://m.search.naver.com/search.naver?query=${encodeURIComponent(`${e.name.replace(/[\[\]《》〈〉]/g, ' ')} 예매`)}`)] : undefined;
  return <Page poster={e} id={id} over={[e.kind, `${e.sido} ${e.gu}`].join(', ')} title={e.name} strong={eventLeft(e, now)} text={e.about} facts={[
    [e.sure === false ? '등록된 날짜' : '날짜', e.starts === e.ends ? day(e.starts) : `${shortDate(e.starts)}부터 ${shortDate(e.ends)}까지`],
    ['시간', e.time], ['쉬는 날', closedText(e.closed, now)],
    ['장소', e.place, real ? map : undefined, real ? '네이버 지도에서 보기' : undefined],
    ['주소', e.addr, real && e.addr ? map : undefined], ['거리', away(e)],
    ['출연', e.cast ?? ''], ['대상', e.who], ['요금', paid ? '자료에 없어요. 가기 전에 확인해 주세요' : e.fee],
    ['안내', book && e.link ? '공식 안내 보기' : '', () => openLink(e.link)],
    ['주최', e.host], ['출처', `${sourceOf(e)}, ${shortDate(e.asOf || e.added)} 등록${e.checked && !e.id.startsWith('pick-') ? `. ${shortDate(e.checked)}에 날짜를 다시 확인했어요` : ''}`], ['문의', e.phone, e.phone ? () => Linking.openURL(`tel:${e.phone}`) : undefined],
    [e.venue ? '장소 사진' : '사진', e.by ?? '', e.byLink ? () => openLink(e.byLink!) : undefined],
    ['확인한 날', e.id.startsWith('pick-') ? shortDate(e.checked ?? '') : ''],
    ['전체 이름', e.title !== e.name ? e.title : ''],
  ]} main={book ?? (e.link ? [e.id.startsWith('pick-') && !/go\.kr|lwt|countdownbusan/.test(e.link) ? '안내 기사 보기' : '공식 안내 보기', () => openLink(e.link)] : undefined)} map={real ? map : undefined}
    foot={`${e.sure === false ? '오래전에 등록된 계획이라 날짜가 바뀌었거나 취소됐을 수 있어요. 가기 전에 꼭 확인해 주세요. ' : ''}${book ? '자리와 요금은 예매하는 곳에서 확인해 주세요.' : '예약이 필요할 수 있으니 공식 안내를 확인해 주세요.'}`} />;
}
const Gone = () => <View style={s.gone}><T as="row">이미 끝났어요</T></View>;

const s = StyleSheet.create({
  wedTitle: { paddingHorizontal: EDGE, marginTop: 4 },
  wedSub: { paddingHorizontal: EDGE, marginTop: 4, marginBottom: 10 },
  more: { height: 36, justifyContent: 'center', alignSelf: 'flex-start' },
  cost: { flexDirection: 'row', marginBottom: 8 },
  fill: { flex: 1 },
  body: { paddingBottom: 40 },
  gap: { height: 12 },
  hero: { paddingHorizontal: EDGE, paddingTop: 4, paddingBottom: 18 },
  lead: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  fact: { flexDirection: 'row', gap: 12, paddingHorizontal: 20, paddingVertical: 8 },
  key: { width: 64, lineHeight: 24 },
  arrow: { height: 24, justifyContent: 'center' },
  option: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingVertical: 12 },
  actions: { flexDirection: 'row', gap: 10, paddingHorizontal: EDGE, paddingTop: 12, paddingBottom: 34 },
  square: { width: 56, height: 56, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  gone: { alignItems: 'center', paddingTop: 80 },
});
