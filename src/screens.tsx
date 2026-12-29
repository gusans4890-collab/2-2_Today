import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Animated, RefreshControl, StyleSheet, View } from 'react-native';
import { brandArt } from './art';
import type { FreeEvent } from './feed';
import { Install } from './install';
import { Logo } from './logo';
import { marketOn, plusDays } from './market';
import { BrandRow, brandLeft, EventRow, MarketRow, WHO, WhoPick } from './rows';
import { placeAndSky, sorted, useApp, type Store, type When } from './state';
import type { Sort } from './order';
import { EDGE, useTheme, type Mode } from './theme';
import { Art, Big, Card, Chip, Foot, Head, isUrgent, native, Next, Press, Row, Segment, Sub, T, tick, Toggle } from './ui';
import { brandState, canGet, daysBetween, eventToday, isEnding, isNew, isStanding, NEED, seoulNow, shortDate } from './when';

const WEEK = '일월화수목금토';
export const updated = (iso: string) => {
  const n = seoulNow(new Date(iso));
  return `${shortDate(n.today)} ${Math.floor(n.minutes / 60)}:${String(n.minutes % 60).padStart(2, '0')}`;
};

/** 큰 제목이 있고, 내리면 위에 작은 제목이 나타나는 화면. list가 있으면 긴 목록으로 그린다. */
function Screen<X extends { id: string }>({ id, title, small, over, top, action, children, list, row, empty, foot }: {
  id: string; title: string; small?: string; over?: ReactNode; top: number; action?: ReactNode; children?: ReactNode; list?: X[]; row?: (x: X) => ReactNode; empty?: ReactNode; foot?: ReactNode;
}) {
  const t = useTheme();
  const app = useApp();
  const y = useRef(new Animated.Value(0)).current;
  const ref = useRef<{ scrollTo?: (o: object) => void; scrollToOffset?: (o: object) => void }>(null);
  // 보고 있는 탭을 다시 누르면 맨 위로 올라간다.
  const seen = useRef(app.rise.n);
  useEffect(() => {
    if (app.rise.n === seen.current) return;
    seen.current = app.rise.n;
    if (app.rise.tab !== id) return;
    if (list) ref.current?.scrollToOffset?.({ offset: 0, animated: true });
    else ref.current?.scrollTo?.({ y: 0, animated: true });
  }, [app.rise, id, list]);
  const bar = y.interpolate({ inputRange: [34, 62], outputRange: [0, 1], extrapolate: 'clamp' });
  const shared = {
    contentContainerStyle: { paddingTop: top + 12, paddingBottom: 130 }, scrollEventThrottle: 16, showsVerticalScrollIndicator: false,
    onScroll: Animated.event([{ nativeEvent: { contentOffset: { y } } }], { useNativeDriver: native }),
    refreshControl: <RefreshControl refreshing={app.loading} onRefresh={app.load} tintColor={t.sub} progressViewOffset={top} />,
  };
  const header = <View>{over}<View style={s.titleLine}><T as="title" style={[s.title, s.fill]} accessibilityRole="header">{title}</T>{action}</View>{children}</View>;
  return (
    <View style={s.fill}>
      {list ? (
        <Animated.FlatList ref={ref as never} {...shared} data={list as never[]} keyExtractor={(x) => (x as X).id} initialNumToRender={10} renderItem={({ item }) => <>{row!(item as X)}</>}
          ListHeaderComponent={header} ListEmptyComponent={<View>{empty}</View>} ListFooterComponent={<View>{foot}</View>} />
      ) : <Animated.ScrollView ref={ref as never} {...shared}>{header}{foot}</Animated.ScrollView>}
      <Animated.View pointerEvents="none" style={[s.small, { height: top + 44, opacity: bar, backgroundColor: t.bg, borderColor: t.line }]}>
        <T as="row" aria-hidden>{small ?? title}</T>
      </Animated.View>
    </View>
  );
}

const Empty = ({ title, text }: { title: string; text: string }) => (
  <View style={s.empty}><T as="row" style={s.center}>{title}</T><Sub style={s.center}>{text}</Sub></View>
);

/** 현위치를 켜고, 위치를 쓸 수 없으면 지역 고르기를 연다. */
export const useHere = (of: 'events' | 'markets') => { const a = useApp(); return async () => { if (!(await a.locate())) a.open({ kind: 'filter', of }); }; };

export function Today({ top, goSettings, goEvents, goMarkets }: { top: number; goSettings: () => void; goEvents: () => void; goMarkets: () => void }) {
  const t = useTheme();
  const app = useApp();
  const { feed, now, mine, got, region, offline, open, setWho, setWhen } = app;
  const all = feed!.brands.filter((b) => b.area === '전국' || !region || b.area === region);
  const usable = mine.length ? all.filter((b) => canGet(b, mine)) : all;
  const live = usable.filter((b) => !got.includes(b.id) && !isStanding(b, now));
  const openNow = live.filter((b) => brandState(b, now) === 'open').sort((a, b) => (a.ends || '9').localeCompare(b.ends || '9'));
  const front = openNow.filter((b) => isNew(b, now) || isEnding(b, now));
  const later = [...openNow.filter((b) => !front.includes(b)), ...live.filter((b) => brandState(b, now) === 'soon').sort((a, b) => a.starts.localeCompare(b.starts))];
  const last = front.filter((b) => b.ends === now.today);
  const lead = last.length ? last : front;
  const noun = lead.every((b) => b.how === '추첨') ? '무료 응모가' : '공짜가';
  const [first, ...rest] = front;
  const { place, sky } = placeAndSky(app);
  const events = sorted(feed!.events.filter((e) => eventToday(e, now) && e.withs?.length && daysBetween(e.starts, now.today) <= 45), app, app.here ? 'near' : 'end').slice(0, 4);
  const markets = feed!.markets.filter((m) => marketOn(m.days, now.today) === 'yes' && (!region || m.sido === region)).length;
  const locate = useHere('events');

  return (
    <Screen id="today" top={top} small="오늘의 공짜" title={lead.length ? `${last.length ? '오늘 끝나는' : '새로 나온'}\n${noun} ${lead.length}개 있어요` : '오늘은 새로 나온\n공짜가 없어요'} over={<>
      <View style={s.logo}><Logo /></View>
      <View style={s.dateLine}>
        <Sub>{`${shortDate(now.today)} ${WEEK[now.weekday]}요일`}</Sub>
        <Press onPress={() => (app.here ? open({ kind: 'filter', of: 'events' }) : locate())} label={place ? `지역 ${place}, 바꾸기` : '현위치 켜기'} style={s.place}>
          <Ionicons name="location" size={14} color={t.sub} /><Sub style={{ color: t.ink, fontWeight: '600' }}>{place || '현위치'}</Sub>
        </Press>
        {!!sky && <Sub>{sky}</Sub>}
      </View>
    </>}>
      {!!app.whereMsg && <Foot>{app.whereMsg}</Foot>}
      {offline && <Foot>연결이 끊겨 저장된 목록을 보여 드리고 있어요.</Foot>}
      {first ? (
        <Card style={s.hero}>
          <Press onPress={() => open({ kind: 'brand', id: first.id })} scale={0.98} label={`${first.brand} ${first.title}`} style={s.heroIn}>
            <View style={s.fill}>
              <Sub>{first.brand}</Sub>
              <T as="head" style={{ marginTop: 4 }} numberOfLines={3}>{first.title}</T>
              <T as="small" style={{ color: isUrgent(brandLeft(first, now)) ? t.hot : t.sub, fontWeight: '700', marginTop: 8 }}>{brandLeft(first, now)}</T>
            </View>
            <Art name={brandArt(first.icon, first.title)} size={124} />
          </Press>
          <Big text="받는 방법 보기" onPress={() => open({ kind: 'brand', id: first.id })} />
        </Card>
      ) : <Foot>새 혜택이 확인되면 여기에 가장 먼저 올라와요.</Foot>}
      {!!rest.length && <Card style={s.next}>{rest.map((b) => <BrandRow key={b.id} b={b} />)}</Card>}

      <Head text="누구와 갈까요?" sub="함께 가기 좋은 무료 행사를 골라 드려요" />
      <WhoPick onPick={(k) => { setWho(k); setWhen('today'); goEvents(); }} />

      {!!markets && (
        <Card style={s.wide}>
          <Press onPress={goMarkets} scale={0.98} label="오늘 서는 장 보기" style={s.banner}>
            <View style={s.fill}><T as="head">{`오늘 장이 서는 곳\n${region ? region + ' ' : '전국 '}${markets}곳`}</T><Sub style={{ marginTop: 6 }}>오일장과 지역 축제 보기</Sub></View>
            <Art name="market" size={104} />
          </Press>
        </Card>
      )}

      {!!events.length && <><Head text="오늘 갈 수 있는 무료 행사" />{events.map((e) => <EventRow key={e.id} e={e} />)}
        <Press onPress={goEvents} label="무료 행사 모두 보기" style={s.more}><T as="small" style={{ fontWeight: '600' }}>모두 보기</T><Next /></Press></>}
      {!!later.length && <><Head text="놓치기 전에 챙겨 두세요" /><Card>{later.map((b) => <BrandRow key={b.id} b={b} />)}</Card></>}
      <Card style={s.wide}>
        <Row title={mine.length ? '내 멤버십 혜택만 보는 중' : '내 통신사 고르기'} sub={mine.length ? `받을 수 없는 ${all.length - usable.length}개를 숨겼어요` : '받을 수 없는 혜택을 숨겨 드려요'} onPress={goSettings} inset={20} right={<Next />} />
        <Row title="늘 있는 혜택" sub="예전부터 계속되는 것만 모았어요" onPress={() => open({ kind: 'standing' })} inset={20} right={<Next />} />
      </Card>
      <Foot>브랜드 혜택은 공식 페이지에서 확인한 것만 올려요. 해당 브랜드와 제휴한 앱이 아니며 조건은 바뀔 수 있어요.</Foot>
    </Screen>
  );
}

export const WHEN: [When, string][] = [['today', '오늘'], ['last', '곧 끝나요'], ['new', '새로 올라온'], ['soon', '예정']];
export function pickEvents(app: Store): FreeEvent[] {
  const { feed, now, when, who } = app;
  const l = feed!.events.filter((e) => e.ends >= now.today && (who === 'all' || e.withs?.includes(who)));
  const by = {
    today: () => l.filter((e) => eventToday(e, now)),
    last: () => l.filter((e) => eventToday(e, now) && daysBetween(now.today, e.ends) <= 3),
    new: () => l.filter((e) => daysBetween(e.added, now.today) <= 7).sort((a, b) => b.added.localeCompare(a.added)),
    soon: () => l.filter((e) => e.starts > now.today).sort((a, b) => a.starts.localeCompare(b.starts)),
  };
  return sorted(by[when](), app);
}
export const whereText = (a: Store) => (a.here && a.sort === 'near' ? '현위치에서' : [a.region || '전국', a.gu].filter(Boolean).join(' '));

export const SORTS: [Sort, string, string][] = [['near', '가까운순', '현위치나 고른 지역의 가운데에서 가까운 곳부터'], ['new', '최신순', '새로 등록된 것부터'], ['end', '마감순', '곧 끝나는 것부터']];
const Bar = ({ text, of }: { text: string; of: 'events' | 'markets' }) => {
  const app = useApp();
  const sortName = of === 'markets' && app.sort !== 'near' ? '기본순' : SORTS.find(([k]) => k === app.sort)![1];
  return (
    <>
      <View style={s.bar}>
        <Sub style={s.fill} numberOfLines={1}>{text}</Sub>
        <Chip icon="swap-vertical" text={sortName} label={`정렬 ${sortName}, 바꾸기`} onPress={() => app.setSheet(of)} />
        <Chip icon="options-outline" text="필터" on={!!app.region} onPress={() => app.open({ kind: 'filter', of })} />
      </View>
      {!!app.whereMsg && <Foot>{app.whereMsg}</Foot>}
    </>
  );
};

export function Events({ top }: { top: number }) {
  const app = useApp();
  const shown = useMemo(() => pickEvents(app), [app.feed, app.now.today, app.when, app.who, app.here, app.region, app.gu, app.sort]);
  const guess = app.who === 'couple' || app.who === 'parents';
  return (
    <Screen key={app.who + app.when + app.sort + whereText(app)} id="events" top={top} title="무료 행사" list={shown} row={(e) => <EventRow e={e} />}
      empty={<Empty title="맞는 행사가 없어요" text="지역이나 날짜를 바꿔 보세요." />}
      foot={<Foot>{`${guess ? '커플과 부모님 추천은 행사 종류를 보고 고른 것이에요. ' : ''}예약이 필요한 행사도 있으니 상세 안내를 확인해 주세요.`}</Foot>}>
      <View style={s.whoWrap}><WhoPick value={WHO.some(([k]) => k === app.who) ? app.who : 'all'} onPick={app.setWho} /></View>
      <Bar of="events" text={`${WHEN.find(([k]) => k === app.when)![1]}, ${whereText(app)} ${shown.length}개`} />
    </Screen>
  );
}

type Tab = 'today' | 'next' | 'fest';
export function Markets({ top }: { top: number }) {
  const app = useApp();
  const t = useTheme();
  const [tab, setTab] = useState<Tab>('today');
  const { feed, now } = app;
  const day = tab === 'next' ? plusDays(now.today, 1) : now.today;
  const list = useMemo(() => (tab === 'fest'
    ? sorted(feed!.festivals.filter((e) => e.ends >= now.today), app)
    : sorted(feed!.markets.filter((m) => marketOn(m.days, day) !== 'no'), app)), [feed, now.today, tab, day, app.here, app.region, app.gu, app.sort]);
  const asOf = feed!.markets[0]?.asOf;
  return (
    <Screen key={tab + app.sort + whereText(app)} id="markets" top={top} title="장날과 축제" action={<Press label="시장 검색" onPress={() => app.open({ kind: 'find' })} style={s.find}><Ionicons name="search" size={25} color={t.ink} /></Press>} list={list as { id: string }[]}
      row={(x) => (tab === 'fest' ? <EventRow e={x as FreeEvent} /> : <MarketRow m={x as never} />)}
      empty={<Empty title={tab === 'fest' ? '예정된 축제가 없어요' : '이날은 서는 장이 없어요'} text="다른 날이나 다른 지역을 골라 보세요." />}
      foot={<Foot>{tab === 'fest' ? '축제는 요금이 있을 수 있어요. 날짜 확인 필요라고 적힌 것은 아직 확정된 날짜를 찾지 못한 것이에요. 출처: 전국문화축제표준데이터(공공데이터포털).'
        : `명절이나 날씨에 따라 장이 쉴 수 있어요. ${asOf ? shortDate(asOf) + ' 기준, ' : ''}출처: 전국전통시장표준데이터(소상공인시장진흥공단).`}</Foot>}>
      <View style={s.segWrap}><Segment items={[['today', '오늘 장날'], ['next', '내일 장날'], ['fest', '지역 축제']] as const} value={tab} onChange={setTab} /></View>
      <Bar of="markets" text={`${whereText(app)} ${list.length}곳`} />
    </Screen>
  );
}

export function Saved({ top }: { top: number }) {
  const { feed, now, saved, got } = useApp();
  const brands = feed!.brands.filter((b) => saved.includes(b.id) && brandState(b, now) !== 'over');
  const events = [...feed!.events, ...feed!.festivals].filter((e) => saved.includes(e.id) && e.ends >= now.today);
  const markets = feed!.markets.filter((m) => saved.includes(m.id));
  const done = feed!.brands.filter((b) => got.includes(b.id));
  const none = !brands.length && !events.length && !markets.length;
  return (
    <Screen id="saved" top={top} title="찜">
      {none && <View style={s.none}><Art name="couple" size={120} /><Empty title="아직 찜한 것이 없어요" text="목록에서 하트를 눌러 보세요. 기간이 끝나면 알아서 사라져요." /></View>}
      {!!brands.length && <><Head text="혜택" />{brands.map((b) => <BrandRow key={b.id} b={b} />)}</>}
      {!!events.length && <><Head text="행사" />{events.map((e) => <EventRow key={e.id} e={e} />)}</>}
      {!!markets.length && <><Head text="장날" />{markets.map((m) => <MarketRow key={m.id} m={m} />)}</>}
      {!!done.length && <><Head text="받은 혜택" />{done.map((b) => <BrandRow key={b.id} b={b} />)}</>}
    </Screen>
  );
}

export const CARRIERS = [['skt', NEED.skt], ['skt-vip', NEED['skt-vip']], ['kt-vip', NEED['kt-vip']], ['lgu', NEED.lgu]] as const;
export function Settings({ top }: { top: number }) {
  const { mine, toggleMine, mode, setMode, feed, open } = useApp();
  const app = useApp();
  return (
    <Screen id="settings" top={top} title="설정">
      <Head text="내 멤버십" sub="고르면 받을 수 없는 혜택을 숨겨요" />
      <Card>
        {CARRIERS.map(([id, label]) => (
          <Press key={id} scale={0.99} role="switch" label={label} checked={mine.includes(id)} onPress={() => { tick(); toggleMine(id); }} style={s.option}>
            <T>{label}</T><Toggle on={mine.includes(id)} />
          </Press>
        ))}
      </Card>
      <Head text="화면 색" />
      <Segment items={[['auto', '자동'], ['light', '흰색'], ['dark', '검은색']] as [Mode, string][]} value={mode} onChange={setMode} />
      <Head text="지역" />
      <Card><Row title={whereText(app)} sub="행사와 장날을 이 지역부터 보여 드려요" onPress={() => open({ kind: 'filter', of: 'markets' })} inset={20} right={<Next />} /></Card>
      <Install />
      <Head text="정보" />
      <Card><Row title="목록 갱신" sub={updated(feed!.generatedAt)} inset={20} /></Card>
      <Foot>{`행사: ${feed!.source}. 장날과 축제: 전국전통시장표준데이터, 전국문화축제표준데이터(공공데이터포털).${feed!.areas.some((a) => a.sky) ? ' 날씨: 기상청 단기예보.' : ''}`}</Foot>
      <Foot>현위치는 거리를 재는 데만 쓰고, 저장하거나 밖으로 보내지 않아요.</Foot>
    </Screen>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  center: { textAlign: 'center' },
  titleLine: { flexDirection: 'row', alignItems: 'center' },
  find: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center', marginRight: 10 },
  title: { paddingHorizontal: EDGE, marginTop: 4 },
  small: { position: 'absolute', top: 0, left: 0, right: 0, alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 10, borderBottomWidth: StyleSheet.hairlineWidth },
  logo: { paddingHorizontal: EDGE, marginBottom: 18 },
  dateLine: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: EDGE, marginBottom: 6 },
  place: { flexDirection: 'row', alignItems: 'center', gap: 2, minHeight: 32 },
  hero: { marginTop: 24, padding: 20, paddingVertical: 20 },
  heroIn: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 18, minHeight: 128 },
  next: { marginTop: 12 },
  wide: { marginTop: 40 },
  banner: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 12 },
  more: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 2, height: 48 },
  whoWrap: { marginTop: 20 },
  segWrap: { marginTop: 20 },
  bar: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: EDGE, marginTop: 20, marginBottom: 8 },
  empty: { alignItems: 'center', gap: 6, paddingHorizontal: 40, paddingTop: 48 },
  none: { alignItems: 'center', paddingTop: 60 },
  option: { minHeight: 58, paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
});
