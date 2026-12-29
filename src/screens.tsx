import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Animated, RefreshControl, StyleSheet, View } from 'react-native';
import { Icon } from './icon';
import { brandArt, type ArtName } from './art';
import type { Brand, FreeEvent } from './feed';
import { Install } from './install';
import { Logo } from './logo';
import { marketOn, plusDays } from './market';
import { Calendar, weekdayOf } from './calendar';
import { EventCard, isSeason, kindOf, PosterCard } from './card';
import { Rail } from './rail';
import { BrandRow, brandLeft, MarketRow, WHO } from './rows';
import { placeAndSky, sorted, useApp, type Store } from './state';
import type { Sort } from './order';
import { EDGE, useTheme, type Mode } from './theme';
import { Art, Big, Card, Chip, Foot, Head, isUrgent, native, Next, Press, Row, Segment, Sub, T, tick, Toggle } from './ui';
import { brandState, canGet, eventToday, isEnding, isNew, isStanding, NEED, seoulNow, shortDate } from './when';

export const updated = (iso: string) => {
  const n = seoulNow(new Date(iso));
  return `${shortDate(n.today)} ${Math.floor(n.minutes / 60)}:${String(n.minutes % 60).padStart(2, '0')}`;
};

/** 큰 제목이 있고, 내리면 위에 작은 제목이 나타나는 화면. list가 있으면 긴 목록으로 그린다. */
function Screen<X extends { id: string }>({ id, title, small, watch, plain, top, action, children, list, row, empty, foot }: {
  id: string; title?: string; small?: string; /** 바뀌면 맨 위로 돌아가는 값 */ watch?: string; /** 큰 제목을 직접 그린다 */ plain?: boolean; top: number; action?: ReactNode; children?: ReactNode; list?: X[]; row?: (x: X) => ReactNode; empty?: ReactNode; foot?: ReactNode;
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
  const old = useRef(watch);
  useEffect(() => { if (old.current !== watch) { old.current = watch; ref.current?.scrollToOffset?.({ offset: 0, animated: false }); } }, [watch]);
  const bar = y.interpolate({ inputRange: [34, 62], outputRange: [0, 1], extrapolate: 'clamp' });
  const shared = {
    contentContainerStyle: { paddingTop: top + 12, paddingBottom: 96 }, scrollEventThrottle: 16, alwaysBounceVertical: !!list, showsVerticalScrollIndicator: false,
    onScroll: Animated.event([{ nativeEvent: { contentOffset: { y } } }], { useNativeDriver: native }),
    refreshControl: <RefreshControl refreshing={app.loading} onRefresh={app.load} tintColor={t.sub} progressViewOffset={top} />,
  };
  const header = <View>{!plain && <View style={s.titleLine}><T as="title" style={[s.title, s.fill]} accessibilityRole="header">{title}</T>{action}</View>}{children}</View>;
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

/** 옆으로 넘기는 쿠폰 한 장. 가운데 점선과 양옆 홈이 이 앱의 모양이다. */
function Coupon({ b }: { b: Brand }) {
  const t = useTheme();
  const { now, open } = useApp();
  const left = brandLeft(b, now);
  return (
    <Press onPress={() => open({ kind: 'brand', id: b.id })} label={`${b.brand} ${b.title}, ${left}`} style={[s.coupon, { backgroundColor: t.raised }]}>
      <View style={s.couponText}>
        <Sub numberOfLines={1} style={{ fontSize: 13, lineHeight: 18 }}>{b.brand}</Sub>
        <T as="row" numberOfLines={2} style={{ fontWeight: '700' }}>{b.title}</T>
        <T as="small" style={{ color: isUrgent(left) ? t.hot : t.sub, fontWeight: '700' }}>{left}</T>
      </View>
      <View style={[s.dash, { borderColor: t.line }]} />
      <View style={s.couponArt}><Art name={brandArt(b.icon, b.title)} size={62} /></View>
      <View style={[s.notch, { top: -9, backgroundColor: t.brand }]} /><View style={[s.notch, { bottom: -9, backgroundColor: t.brand }]} />
    </Press>
  );
}
const SeeAll = ({ text, label, onPress }: { text: string; label: string; onPress: () => void }) => (
  <View style={s.sec}><T as="row" style={{ fontWeight: '700', fontSize: 18 }} accessibilityRole="header">{text}</T><Press label={label} onPress={onPress} style={s.all}><Sub>모두 보기</Sub><Next /></Press></View>
);
/** 첫 화면. 살구색 바탕에 쿠폰을 놓고, 아래에 오늘 갈 곳을 모아 한 화면에 담는다. */
export function Today({ top, goEvents, goMarkets }: { top: number; goEvents: () => void; goMarkets: () => void }) {
  const t = useTheme();
  const app = useApp();
  const { feed, now, mine, got, region, offline, open, setDay, setCat, setWho } = app;
  const all = feed!.brands.filter((b) => b.area === '전국' || !region || b.area === region);
  const live = (mine.length ? all.filter((b) => canGet(b, mine)) : all).filter((b) => !got.includes(b.id) && !isStanding(b, now));
  const openNow = live.filter((b) => brandState(b, now) === 'open').sort((a, b) => (a.ends || '9').localeCompare(b.ends || '9'));
  const fresh = openNow.filter((b) => isNew(b, now) || isEnding(b, now));
  const coupons = [...fresh, ...openNow.filter((b) => !fresh.includes(b)), ...live.filter((b) => brandState(b, now) === 'soon').sort((a, b) => a.starts.localeCompare(b.starts))];
  const { place, sky } = placeAndSky(app);
  const today = sorted(feed!.events.filter((e) => eventToday(e, now)), app, app.here ? 'near' : 'end');
  // 포스터가 있고 다 함께 가기 좋은 것부터 보여 준다.
  const posters = [...today].sort((a, b) => +!!(b.img && b.withs?.length) - +!!(a.img && a.withs?.length)).slice(0, 10);
  const season = pickEvents(app, '연말연시').length;
  const markets = feed!.markets.filter((m) => marketOn(m.days, now.today) === 'yes' && (!region || m.sido === region)).length;
  const locate = useHere('events');
  const go = (cat: string) => { setDay(''); setWho('all'); setCat(cat); goEvents(); };
  return (
    <Screen id="today" top={top} small="오늘의 공짜" plain>
      <View style={[s.field, { paddingTop: top + 10, marginTop: -(top + 12), backgroundColor: t.brand }]}>
        <View style={s.brandLine}>
          <Logo />
          <Press onPress={() => (app.here ? open({ kind: 'filter', of: 'events' }) : locate())} label={place ? `지역 ${place}, 바꾸기` : '현위치 켜기'} style={[s.place, { backgroundColor: t.brandSoft }]}>
            <Icon name="pin" size={15} color={t.ink} /><T as="small" style={{ fontWeight: '700' }}>{[place || '현위치', sky].filter(Boolean).join(' ')}</T>
          </Press>
        </View>
        <T as="title" accessibilityRole="header" style={s.title}>{coupons.length ? `오늘 담을 공짜 ${coupons.length}개` : '오늘은 새 쿠폰이 없어요'}</T>
        {coupons.length ? <Rail gap={10}>{coupons.map((b) => <Coupon key={b.id} b={b} />)}</Rail> : <T style={s.pad}>새 혜택이 확인되면 여기에 가장 먼저 올라와요.</T>}
      </View>
      {!!app.whereMsg && <Foot>{app.whereMsg}</Foot>}
      {offline && <Foot>연결이 끊겨 저장된 목록을 보여 드리고 있어요.</Foot>}
      {!!posters.length && <><SeeAll text={`오늘 갈 수 있는 행사 ${today.length}개`} label="무료 행사 모두 보기" onPress={() => go('전체')} /><Rail gap={12}>{posters.map((e) => <PosterCard key={e.id} e={e} />)}</Rail></>}
      <View style={s.tiles}>
        {season >= 3 && <Tile art="party" title="연말연시" sub={`카운트다운 ${season}곳`} onPress={() => go('연말연시')} />}
        <Tile art="market" title="오늘 장날" sub={`${markets}곳`} onPress={goMarkets} />
        <Tile art="card" title="늘 있는 혜택" sub="회원, 요일" onPress={() => open({ kind: 'standing' })} />
      </View>
    </Screen>
  );
}
const Tile = ({ art, title, sub, onPress }: { art: ArtName; title: string; sub: string; onPress: () => void }) => {
  const t = useTheme();
  return <View style={s.fill}><Press onPress={onPress} label={`${title} ${sub}`} style={[s.tile, { backgroundColor: t.card }]}><Art name={art} size={38} /><T as="small" numberOfLines={1} style={{ fontWeight: '700', marginTop: 4 }}>{title}</T><Sub numberOfLines={1} style={{ fontSize: 13, lineHeight: 17 }}>{sub}</Sub></Press></View>;
};

/** 고른 날에 여는 행사. 연말연시 모음만 날짜에 상관없이 다가오는 것을 다 보여 준다. */
export function pickEvents(app: Store, cat = app.cat): FreeEvent[] {
  const { feed, now, day, who } = app;
  if (cat === '연말연시') return sorted([...feed!.events, ...feed!.festivals].filter((e) => e.ends >= now.today && isSeason(e)).sort((a, b) => +b.id.startsWith('pick-') - +a.id.startsWith('pick-') || a.starts.localeCompare(b.starts)), app, 'end');
  return sorted(feed!.events.filter((e) => onDay(e, day) && (who === 'all' || e.withs?.includes(who)) && (cat === '전체' || kindOf(e) === cat)), app);
}
const onDay = (e: FreeEvent, d: string) => eventToday(e, { today: d, minutes: 0, weekday: weekdayOf(d) });
export const whereText = (a: Store) => (a.here && a.sort === 'near' ? '현위치에서' : [a.region || '전국', a.gu].filter(Boolean).join(' '));

export const SORTS: [Sort, string, string][] = [['near', '가까운순', '현위치나 고른 지역의 가운데에서 가까운 곳부터'], ['new', '최신순', '새로 등록된 것부터'], ['end', '마감순', '곧 끝나는 것부터']];
const Bar = ({ text, of }: { text: string; of: 'events' | 'markets' }) => {
  const app = useApp();
  const sortName = of === 'markets' && app.sort !== 'near' ? '기본순' : SORTS.find(([k]) => k === app.sort)![1];
  return (
    <>
      <View style={s.bar}>
        <Sub style={s.fill} numberOfLines={1}>{text}</Sub>
        <Chip icon="sort" text={sortName} label={`정렬 ${sortName}, 바꾸기`} onPress={() => app.setSheet(of)} />
        <Chip icon="filter" text="필터" on={!!app.region} onPress={() => app.open({ kind: 'filter', of })} />
      </View>
      {!!app.whereMsg && <Foot>{app.whereMsg}</Foot>}
    </>
  );
};

const CATS = ['전체', '전시', '공연', '축제', '체험', '영화', '기타'];
export function Events({ top }: { top: number }) {
  const app = useApp();
  const t = useTheme();
  const { feed, now, day, cat, who } = app;
  const last = plusDays(now.today, 14); // 행사 자료는 2주 뒤에 시작하는 것까지만 받는다.
  const deps = [app.feed, now.today, day, cat, who, app.here, app.region, app.gu, app.sort];
  const shown = useMemo(() => pickEvents(app), deps);
  const season = useMemo(() => pickEvents(app, '연말연시').length, deps);
  const cats = useMemo(() => CATS.filter((c) => c === '전체' || feed!.events.some((e) => kindOf(e) === c)), [feed]);
  const count = useCallback((d: string) => pickEvents({ ...app, day: d }).length, deps);
  const guess = who === 'couple' || who === 'parents', special = cat === '연말연시';
  const word = day === now.today ? '오늘' : shortDate(day);
  return (
    <Screen id="events" watch={[day, cat, who, app.sort, whereText(app)].join()} top={top} title="무료 행사" list={shown} row={(e) => <EventCard e={e} />}
      action={<Press label="행사 검색" onPress={() => app.open({ kind: 'find', of: 'events' })} style={s.find}><Icon name="search" size={25} color={t.ink} /></Press>}
      empty={<Empty title="맞는 행사가 없어요" text="날짜나 지역을 바꿔 보세요." />}
      foot={<Foot>{`${guess ? '커플과 부모님 추천은 행사 종류를 보고 고른 것이에요. ' : ''}예약이 필요한 행사도 있으니 상세 안내를 확인해 주세요.`}</Foot>}>
      <View style={s.gap10} />
      {!special && <Calendar value={day} onChange={app.setDay} last={last} count={count} />}
      <Rail gap={18} style={s.cats}>
        {(season >= 3 ? ['전체', '연말연시', ...cats.slice(1)] : cats).map((c) => {
          const on = c === cat;
          return <Press key={c} role="tab" selected={on} label={c} onPress={() => { tick(); app.setCat(c); }} style={[s.cat, { borderColor: on ? t.ink : 'transparent' }]}><T as="row" style={{ color: on ? t.ink : t.sub, fontWeight: on ? '700' : '500' }}>{c}</T></Press>;
        })}
      </Rail>
      <View style={[s.rule, { backgroundColor: t.line }]} />
      {!special && <Rail gap={7} style={s.whos}>
        {WHO.map(([k, l, art]) => {
          const on = who === k;
          return <Press key={k} role="radio" checked={on} label={l} onPress={() => { tick(); app.setWho(k); }} style={[s.whoChip, { backgroundColor: on ? t.tint : t.card, borderColor: on ? t.accent : 'transparent' }]}><Art name={art} size={22} /><T as="small" style={{ color: on ? t.hot : t.ink, fontWeight: '600' }}>{l}</T></Press>;
        })}
      </Rail>}
      <Bar of="events" text={special ? `다가오는 행사 ${shown.length}개` : `${word}, ${whereText(app)} ${shown.length}개`} />
    </Screen>
  );
}

type Tab = 'jang' | 'fest';
export function Markets({ top }: { top: number }) {
  const app = useApp();
  const t = useTheme();
  const [tab, setTab] = useState<Tab>('jang');
  const { feed, now, day } = app;
  const count = useCallback((d: string) => sorted(feed!.markets.filter((m) => marketOn(m.days, d) !== 'no'), app).length, [feed, app.here, app.region, app.gu]);
  const list = useMemo(() => (tab === 'fest'
    ? sorted(feed!.festivals.filter((e) => e.ends >= now.today), app)
    : sorted(feed!.markets.filter((m) => marketOn(m.days, day) !== 'no'), app)), [feed, now.today, tab, day, app.here, app.region, app.gu, app.sort]);
  const asOf = feed!.markets[0]?.asOf;
  return (
    <Screen id="markets" watch={[tab, day, app.sort, whereText(app)].join()} top={top} title="장날과 축제" action={<Press label="시장 검색" onPress={() => app.open({ kind: 'find', of: 'markets' })} style={s.find}><Icon name="search" size={25} color={t.ink} /></Press>} list={list as { id: string }[]}
      row={(x) => (tab === 'fest' ? <EventCard e={x as FreeEvent} /> : <MarketRow m={x as never} />)}
      empty={<Empty title={tab === 'fest' ? '예정된 축제가 없어요' : '이날은 서는 장이 없어요'} text="다른 날이나 다른 지역을 골라 보세요." />}
      foot={<Foot>{tab === 'fest' ? '축제는 요금이 있을 수 있어요. 날짜를 확인하지 못한 축제는 싣지 않아요. 출처: 전국문화축제표준데이터(공공데이터포털).'
        : `명절이나 날씨에 따라 장이 쉴 수 있어요. ${asOf ? shortDate(asOf) + ' 기준, ' : ''}출처: 전국전통시장표준데이터(소상공인시장진흥공단).`}</Foot>}>
      <View style={s.segWrap}><Segment items={[['jang', '장날'], ['fest', '지역 축제']] as const} value={tab} onChange={setTab} /></View>
      {tab === 'jang' && <Calendar value={day} onChange={app.setDay} last={plusDays(now.today, 60)} count={count} />}
      <Bar of="markets" text={`${tab === 'fest' ? '다가오는 축제' : day === now.today ? '오늘' : shortDate(day)}, ${whereText(app)} ${list.length}곳`} />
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
      {!!events.length && <><Head text="행사" />{events.map((e) => <EventCard key={e.id} e={e} />)}</>}
      {!!markets.length && <><Head text="장날" />{markets.map((m) => <MarketRow key={m.id} m={m} />)}</>}
      {!!done.length && <><Head text="받은 혜택" />{done.map((b) => <BrandRow key={b.id} b={b} />)}</>}
    </Screen>
  );
}

export const CARRIERS = [['skt', NEED.skt], ['skt-vip', NEED['skt-vip']], ['kt-vip', NEED['kt-vip']], ['lgu', NEED.lgu]] as const;
export function Settings({ top }: { top: number }) {
  const app = useApp();
  const t = useTheme();
  const { mine, toggleMine, mode, setMode, feed, open, say } = app;
  const sources = `행사: ${feed!.source}. 큰 행사는 주최 측 발표와 보도로 확인. 장날과 축제: 전국전통시장표준데이터, 전국문화축제표준데이터(공공데이터포털).${feed!.areas.some((a) => a.sky) ? ' 날씨: 기상청 단기예보.' : ''}`;
  return (
    <Screen id="settings" top={top} title="설정">
      <Head tight text="내 멤버십" sub="고르면 받을 수 없는 혜택을 숨겨요" />
      <View style={s.two}>
        {CARRIERS.map(([id, label]) => {
          const on = mine.includes(id);
          return <View key={id} style={s.half}><Press role="switch" label={label} checked={on} onPress={() => { tick(); toggleMine(id); }} style={[s.member, { backgroundColor: on ? t.tint : t.card, borderColor: on ? t.accent : 'transparent' }]}><T as="small" style={{ fontWeight: '600', color: on ? t.hot : t.ink }}>{label}</T><Icon name={on ? 'done' : 'doneLine'} size={20} color={on ? t.accent : t.mute} /></Press></View>;
        })}
      </View>
      <Head tight text="화면 색" />
      <Segment items={[['auto', '자동'], ['light', '흰색'], ['dark', '검은색']] as [Mode, string][]} value={mode} onChange={setMode} />
      <Head tight text="지역과 정보" />
      <Card>
        <Row title={whereText(app)} sub="행사와 장날을 이 지역부터 보여 드려요" onPress={() => open({ kind: 'filter', of: 'markets' })} inset={20} right={<Next />} />
        <Row title="목록 갱신" sub={updated(feed!.generatedAt)} inset={20} onPress={() => { app.load(); say('목록을 새로 불러왔어요'); }} right={<Next />} />
      </Card>
      <Install />
      <T as="tiny" style={[s.source, { color: t.sub }]}>{`${sources} 현위치는 거리를 재는 데만 쓰고 저장하지 않아요. 브랜드와 제휴한 앱이 아니에요.`}</T>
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
  field: { paddingBottom: 18, borderBottomLeftRadius: 34, borderBottomRightRadius: 34 },
  brandLine: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: EDGE, marginBottom: 10 },
  place: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 34, borderRadius: 17, paddingHorizontal: 12 },
  pad: { paddingHorizontal: EDGE, marginTop: 4 },
  coupon: { width: 268, height: 112, borderRadius: 20, flexDirection: 'row', alignItems: 'center', overflow: 'hidden', marginTop: 12 },
  couponText: { flex: 1, paddingLeft: 18, paddingRight: 8, gap: 3 },
  dash: { height: 76, width: 0, borderLeftWidth: 2, borderStyle: 'dashed' },
  couponArt: { width: 88, alignItems: 'center' },
  notch: { position: 'absolute', right: 80, width: 18, height: 18, borderRadius: 9 },
  sec: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingLeft: EDGE, paddingRight: 12, marginTop: 16, marginBottom: 8 },
  all: { flexDirection: 'row', alignItems: 'center', height: 36, paddingHorizontal: 6 },
  tiles: { flexDirection: 'row', gap: 10, paddingHorizontal: EDGE, marginTop: 16 },
  tile: { borderRadius: 20, alignItems: 'center', paddingVertical: 12, paddingHorizontal: 6 },
  gap10: { height: 10 },
  cats: { marginTop: 10 },
  cat: { height: 44, justifyContent: 'center', borderBottomWidth: 2.5 },
  rule: { height: StyleSheet.hairlineWidth },
  whos: { marginTop: 12 },
  whoChip: { flexDirection: 'row', alignItems: 'center', gap: 5, height: 38, borderRadius: 19, borderWidth: 1.5, paddingLeft: 9, paddingRight: 13 },
  segWrap: { marginTop: 12, marginBottom: 12 },
  two: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: EDGE - 4 },
  half: { width: '50%', padding: 4 },
  member: { height: 50, borderRadius: 16, borderWidth: 1.5, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  source: { paddingHorizontal: EDGE, marginTop: 14, fontWeight: '500', lineHeight: 16 },
  bar: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: EDGE, marginTop: 10, marginBottom: 2 },
  empty: { alignItems: 'center', gap: 6, paddingHorizontal: 40, paddingTop: 48 },
  none: { alignItems: 'center', paddingTop: 60 },
});
