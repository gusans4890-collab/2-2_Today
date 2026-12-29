import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Animated, RefreshControl, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from './icon';
import { brandArt, type ArtName } from './art';
import type { Brand, FreeEvent } from './feed';
import { nextWednesday } from './culture-day';
import { Logo } from './logo';
import { marketOn, plusDays } from './market';
import { Calendar, weekdayOf } from './calendar';
import { EventCard, isSeason, isShow, kindOf, PosterCard, SHOW } from './card';
import { Rail } from './rail';
import { BrandRow, brandLeft, marketNext, MarketRow, WHO } from './rows';
import { placeAndSky, sorted, useApp, type Price, type Store } from './state';
import type { Sort } from './order';
import { EDGE, useTheme } from './theme';
import { Art, Chip, Foot, Head, isUrgent, native, Next, Press, Segment, Sub, T, tick } from './ui';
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
  const inset = useSafeAreaInsets().bottom;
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
    contentContainerStyle: { paddingTop: top + 12, paddingBottom: plain ? 74 + Math.max(0, inset - 8) : 96 + inset }, scrollEventThrottle: 16, alwaysBounceVertical: !!list, showsVerticalScrollIndicator: false,
    onScroll: Animated.event([{ nativeEvent: { contentOffset: { y } } }], { useNativeDriver: native }),
    refreshControl: <RefreshControl refreshing={app.loading} onRefresh={app.load} tintColor={t.sub} progressViewOffset={top} />,
  };
  const header = <View>{!plain && <View style={s.titleLine}><T as="title" style={[s.title, s.fill]} accessibilityRole="header">{title}</T>{action}</View>}{children}</View>;
  return (
    <View style={s.fill}>
      {list ? (
        <Animated.FlatList ref={ref as never} {...shared} data={list as never[]} keyExtractor={(x) => (x as X).id} initialNumToRender={7} maxToRenderPerBatch={6} windowSize={7} removeClippedSubviews={native} renderItem={({ item }) => <>{row!(item as X)}</>}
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
function Coupon({ b, tight }: { b: Brand; tight?: boolean }) {
  const t = useTheme();
  const { now, open } = useApp();
  const left = brandLeft(b, now);
  return (
    <Press onPress={() => open({ kind: 'brand', id: b.id })} label={`${b.brand} ${b.title}, ${left}`} style={[s.coupon, tight && { height: 100, marginTop: 8 }, { backgroundColor: t.raised }]}>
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
const SeeAll = ({ text, label, onPress, tight }: { tight?: boolean; text: string; label: string; onPress: () => void }) => (
  <View style={[s.sec, tight && { marginTop: 8, marginBottom: 2 }]}><T as="row" style={{ fontWeight: '700', fontSize: 18 }} accessibilityRole="header">{text}</T><Press label={label} onPress={onPress} style={s.all}><Sub>모두 보기</Sub><Next /></Press></View>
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
  const today = sorted(feed!.events.filter((e) => e.free && eventToday(e, now)), app, app.here ? 'near' : 'end');
  // 포스터가 있고 다 함께 가기 좋은 것부터 보여 준다.
  const posters = [...today].sort((a, b) => +!!(b.img && b.withs?.length) - +!!(a.img && a.withs?.length)).slice(0, 10);
  const season = pickEvents(app, { cat: '연말연시' }).length;
  const markets = feed!.markets.filter((m) => marketOn(m.days, now.today) === 'yes' && (!region || m.sido === region)).length;
  const locate = useHere('events');
  const go = (cat: string) => { setDay(''); setWho('all'); setCat(cat); app.setPrice('free'); goEvents(); };
  const wed = nextWednesday(now.today);
  // 토스 안에서는 위쪽 막대만큼 화면이 낮다. 낮은 화면에서도 스크롤 없이 다 보이게 줄인다.
  const tight = useWindowDimensions().height < 800;
  return (
    <Screen id="today" top={top} small="오늘의 공짜" plain>
      <View style={[s.field, { paddingTop: top + 10, marginTop: -(top + 12), paddingBottom: tight ? 12 : 18, backgroundColor: t.brand }]}>
        <View style={[s.brandLine, tight && { marginBottom: 2 }]}>
          <Logo />
          <Press onPress={() => (app.here ? open({ kind: 'filter', of: 'events' }) : locate())} label={place ? `지역 ${place}, 바꾸기` : '현위치 켜기'} style={[s.place, { backgroundColor: t.brandSoft }]}>
            <Icon name="pin" size={15} color={t.ink} /><T as="small" style={{ fontWeight: '700' }}>{[place || '현위치', sky].filter(Boolean).join(' ')}</T>
          </Press>
        </View>
        <T as="title" accessibilityRole="header" style={s.title}>{coupons.length ? `오늘 담을 공짜 ${coupons.length}개` : '오늘은 새 쿠폰이 없어요'}</T>
        {coupons.length ? <Rail gap={10}>{coupons.map((b) => <Coupon key={b.id} b={b} tight={tight} />)}</Rail> : <T style={s.pad}>새 혜택이 확인되면 여기에 가장 먼저 올라와요.</T>}
      </View>
      {!!app.whereMsg && <Foot>{app.whereMsg}</Foot>}
      {offline && <Foot>연결이 끊겨 저장된 목록을 보여 드리고 있어요.</Foot>}
      {!!posters.length && <><SeeAll tight={tight} text={`오늘 무료 행사 ${today.length}개`} label="무료 행사 모두 보기" onPress={() => go('전체')} /><Rail gap={12}>{posters.map((e) => <PosterCard key={e.id} e={e} h={tight ? 116 : 146} />)}</Rail></>}
      <View style={[s.tiles, tight && { marginTop: 10 }]}>
        {season >= 3 && <Tile art="party" title="연말연시" sub={`행사 ${season}곳`} onPress={() => go('연말연시')} />}
        <Tile art="market" title="오늘 장날" sub={`${markets}곳`} onPress={goMarkets} />
        <Tile art="card" title="늘 있는 혜택" sub="회원, 요일" onPress={() => open({ kind: 'standing' })} />
      </View>
      <View style={s.pad}><Press onPress={() => open({ kind: 'wed' })} label="문화가 있는 날 혜택 보기" style={[s.wed, { backgroundColor: t.tint }]}>
        <Art name="ticket" size={46} />
        <View style={s.fill}>
          <T as="row" style={{ fontWeight: '700' }}>{`${wed.date === now.today ? '오늘은' : wed.date === plusDays(now.today, 1) ? '내일은' : `${shortDate(wed.date)}은`} 문화가 있는 날`}</T>
          <Sub numberOfLines={1}>{wed.movie ? '영화 1만 원, 덕수궁과 창경궁 무료' : '덕수궁, 창경궁, 국립현대미술관 무료'}</Sub>
        </View>
        <Next />
      </Press></View>
    </Screen>
  );
}
const Tile = ({ art, title, sub, onPress }: { art: ArtName; title: string; sub: string; onPress: () => void }) => {
  const t = useTheme();
  return <View style={s.fill}><Press onPress={onPress} label={`${title} ${sub}`} style={[s.tile, { backgroundColor: t.card }]}><Art name={art} size={34} /><T as="small" numberOfLines={1} style={{ fontWeight: '700', marginTop: 4 }}>{title}</T><Sub numberOfLines={1} style={{ fontSize: 13, lineHeight: 17 }}>{sub}</Sub></Press></View>;
};

type Look = { cat?: string; price?: Price; shows?: boolean };
/** 고른 날에 여는 행사나 공연. 연말연시 모음만 날짜와 요금에 상관없이 다가오는 것을 다 보여 준다. */
export function pickEvents(app: Store, { shows = false, cat = shows ? app.showCat : app.cat, price = shows ? app.showPrice : app.price }: Look = {}): FreeEvent[] {
  const { feed, now, day, who } = app, all = [...feed!.events, ...feed!.festivals];
  if (cat === '연말연시') return sorted(all.filter((e) => e.ends >= now.today && e.starts <= '2027-01-01' && isSeason(e)).sort((a, b) => +b.id.startsWith('pick-') - +a.id.startsWith('pick-') || a.starts.localeCompare(b.starts)), app, 'end');
  return sorted(all.filter((e) => (isShow(e) === shows || (!shows && who === 'kid')) && onDay(e, day) && (shows || who === 'all' || e.withs?.includes(who)) && (cat === '전체' || kindOf(e) === cat) && (price === 'all' || (price === 'free' ? e.free : !e.free))), app);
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

const PRICES: [Price, string][] = [['all', '전체'], ['free', '무료'], ['paid', '유료']];
const CATS = ['전시', '축제', '체험', '팝업', '영화', '기타'];
/** 행사 탭과 공연 탭. 달력, 무료와 유료, 종류를 고르면 아래에 카드가 나온다. */
export function Events({ top, shows = false }: { top: number; shows?: boolean }) {
  const app = useApp();
  const t = useTheme();
  const { feed, now, day, who } = app;
  const cat = shows ? app.showCat : app.cat, setCat = shows ? app.setShowCat : app.setCat;
  const price = shows ? app.showPrice : app.price, setPrice = shows ? app.setShowPrice : app.setPrice;
  const last = plusDays(now.today, 30); // 행사 자료는 한 달 뒤에 시작하는 것까지만 받는다.
  const deps = [app.feed, now.today, day, cat, who, price, app.here, app.region, app.gu, app.sort];
  const shown = useMemo(() => pickEvents(app, { shows }), deps);
  const season = useMemo(() => (shows ? 0 : pickEvents(app, { cat: '연말연시' }).length), deps);
  const cats = useMemo(() => (shows ? SHOW : CATS).filter((c) => [...feed!.events, ...feed!.festivals].some((e) => kindOf(e) === c)), [feed, shows]);
  const count = useCallback((d: string) => pickEvents({ ...app, day: d }, { shows }).length, deps);
  const guess = who === 'couple' || who === 'parents', special = cat === '연말연시';
  const word = day === now.today ? '오늘' : shortDate(day);
  return (
    <Screen id={shows ? 'shows' : 'events'} watch={[day, cat, who, price, app.sort, whereText(app)].join()} top={top} title={shows ? '공연' : '행사'} list={shown} row={(e) => <EventCard e={e} />}
      action={<Press label="행사 검색" onPress={() => app.open({ kind: 'find', of: 'events' })} style={s.find}><Icon name="search" size={25} color={t.ink} /></Press>}
      empty={<Empty title={price === 'free' ? `이날은 무료 ${shows ? '공연' : '행사'}이 없어요`.replace('행사이', '행사가') : `맞는 ${shows ? '공연이' : '행사가'} 없어요`} text={price === 'free' ? '유료까지 보거나 다른 날을 골라 보세요.' : '날짜나 지역을 바꿔 보세요.'} />}
      foot={<Foot>{`${!shows && guess ? '커플과 부모님 추천은 행사 종류를 보고 고른 것이에요. ' : ''}요금은 자료에 적힌 값이라 예매할 때 다를 수 있어요. 예약이 필요한지도 상세 안내에서 확인해 주세요.`}</Foot>}>
      <View style={s.gap10} />
      {!special && <Calendar value={day} onChange={app.setDay} last={last} count={count} />}
      <Rail gap={18} style={s.cats}>
        {['전체', ...(season >= 3 ? ['연말연시'] : []), ...cats].map((c) => {
          const on = c === cat;
          return <Press key={c} role="tab" selected={on} label={c} onPress={() => { tick(); setCat(c); }} style={[s.cat, { borderColor: on ? t.ink : 'transparent' }]}><T as="row" style={{ color: on ? t.ink : t.sub, fontWeight: on ? '700' : '500' }}>{c}</T></Press>;
        })}
      </Rail>
      <View style={[s.rule, { backgroundColor: t.line }]} />
      {!special && <Rail gap={7} style={s.whos}>
        {PRICES.map(([k, l]) => {
          const on = price === k;
          return <Press key={k} role="radio" checked={on} label={l} onPress={() => { tick(); setPrice(k); }} style={[s.whoChip, s.priceChip, { backgroundColor: on ? t.ink : t.card, borderColor: 'transparent' }]}><T as="small" style={{ color: on ? t.bg : t.ink, fontWeight: '700' }}>{l}</T></Press>;
        })}
        {!shows && <View style={[s.split, { backgroundColor: t.line }]} />}
        {!shows && WHO.slice(1).map(([k, l, art]) => {
          const on = who === k;
          return <Press key={k} role="switch" checked={on} label={l} onPress={() => { tick(); app.setWho(on ? 'all' : k); setPrice(!on && k === 'kid' ? 'all' : 'free'); }} style={[s.whoChip, { backgroundColor: on ? t.tint : t.card, borderColor: on ? t.accent : 'transparent' }]}><Art name={art} size={22} /><T as="small" style={{ color: on ? t.hot : t.ink, fontWeight: '600' }}>{l}</T></Press>;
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

/** 찜한 것과 받은 혜택. 끝난 것은 빠진다. */
function useSaved() {
  const { feed, now, saved, got } = useApp();
  return {
    brands: feed!.brands.filter((b) => saved.includes(b.id) && brandState(b, now) !== 'over'),
    events: [...feed!.events, ...feed!.festivals].filter((e) => saved.includes(e.id) && e.ends >= now.today),
    markets: feed!.markets.filter((m) => saved.includes(m.id)),
    done: feed!.brands.filter((b) => got.includes(b.id)),
  };
}
/** 마이에서 모두 보기를 누르면 열리는 찜 목록 */
export function SavedList() {
  const { brands, events, markets, done } = useSaved();
  const none = !brands.length && !events.length && !markets.length && !done.length;
  return (
    <ScrollView contentContainerStyle={{ paddingBottom: 40 }} showsVerticalScrollIndicator={false}>
      {none && <Empty title="아직 찜한 것이 없어요" text="목록에서 하트를 눌러 보세요." />}
      {!!events.length && <><Head tight text="행사와 공연" />{events.map((e) => <EventCard key={e.id} e={e} />)}</>}
      {!!brands.length && <><Head tight text="혜택" />{brands.map((b) => <BrandRow key={b.id} b={b} />)}</>}
      {!!markets.length && <><Head tight text="장날" />{markets.map((m) => <MarketRow key={m.id} m={m} />)}</>}
      {!!done.length && <><Head tight text="받은 혜택" />{done.map((b) => <BrandRow key={b.id} b={b} />)}</>}
    </ScrollView>
  );
}

export const CARRIERS = [['skt', NEED.skt], ['skt-vip', NEED['skt-vip']], ['kt-vip', NEED['kt-vip']], ['lgu', NEED.lgu]] as const;
/** 마이: 찜한 것, 멤버십, 지역을 한 화면에 모은다. */
export function My({ top }: { top: number }) {
  const app = useApp();
  const t = useTheme();
  const { mine, toggleMine, feed, now, open, say } = app;
  const { brands, events, markets, done } = useSaved();
  const n = brands.length + events.length + markets.length;
  const sources = `${feed!.source}. 큰 행사는 주최 측 발표와 보도로 확인했어요. 장날과 축제: 공공데이터포털.${feed!.areas.some((a) => a.sky) ? ' 날씨: 기상청.' : ''}`;
  const mini = (id: string, art: ArtName, name: string, sub: string, kind: 'brand' | 'market') => (
    <Press key={id} onPress={() => open({ kind, id })} label={`${name}, ${sub}`} style={[s.mini, { backgroundColor: t.card }]}><Art name={art} size={44} /><View><T as="small" numberOfLines={2} style={{ fontWeight: '600' }}>{name}</T><Sub numberOfLines={1} style={{ fontSize: 13, lineHeight: 18 }}>{sub}</Sub></View></Press>
  );
  return (
    <Screen id="my" top={top} title="마이">
      {n || done.length ? <SeeAll text={`찜 ${n}개`} label="찜 모두 보기" onPress={() => open({ kind: 'saved' })} /> : <Head tight text="찜" />}
      {n ? (
        <Rail gap={12}>
          {events.map((e) => <PosterCard key={e.id} e={e} h={122} />)}
          {brands.map((b) => mini(b.id, brandArt(b.icon, b.title), b.title, brandLeft(b, now), 'brand'))}
          {markets.map((m) => mini(m.id, 'market', m.name, marketNext(m, now), 'market'))}
        </Rail>
      ) : <View style={[s.noSaved, { backgroundColor: t.tint }]}><Icon name="heart" size={22} color={t.accent} /><T as="small" style={s.fill}>마음에 드는 행사의 하트를 누르면 여기에 모여요.</T></View>}
      <Head tight text="내 멤버십" />
      <View style={s.two}>
        {CARRIERS.map(([id, label]) => {
          const on = mine.includes(id);
          return <View key={id} style={s.half}><Press role="switch" label={label} checked={on} onPress={() => { tick(); toggleMine(id); }} style={[s.member, { backgroundColor: on ? t.tint : t.card, borderColor: on ? t.accent : 'transparent' }]}><T as="small" style={{ fontWeight: '600', color: on ? t.hot : t.ink }}>{label}</T><Icon name={on ? 'done' : 'doneLine'} size={20} color={on ? t.accent : t.mute} /></Press></View>;
        })}
      </View>
      <Head tight text="지역과 목록" />
      <View style={s.two}>
        {([[whereText(app), '이 지역부터 보여요', () => open({ kind: 'filter', of: 'markets' })], ['새로 받기', updated(feed!.generatedAt), () => { app.load(); say('목록을 새로 불러왔어요'); }]] as const).map(([a, b, go]) => (
          <View key={a} style={s.half}><Press label={`${a}, ${b}`} onPress={go} style={[s.member, { height: 60, backgroundColor: t.card, borderColor: 'transparent' }]}><View><T as="small" style={{ fontWeight: '600' }}>{a}</T><Sub style={{ fontSize: 13, lineHeight: 18 }}>{b}</Sub></View><Next /></Press></View>
        ))}
      </View>
      <T as="tiny" style={[s.source, { color: t.sub }]}>{`${sources} 현위치는 저장하지 않아요. 브랜드와 제휴한 앱이 아니에요.`}</T>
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
  tile: { borderRadius: 20, alignItems: 'center', paddingVertical: 9, paddingHorizontal: 6 },
  wed: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 20, paddingVertical: 9, paddingLeft: 14, paddingRight: 12, marginTop: 6 },
  mini: { width: 118, height: 122, borderRadius: 16, padding: 12, justifyContent: 'space-between' },
  noSaved: { flexDirection: 'row', alignItems: 'center', gap: 10, marginHorizontal: EDGE, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 14 },
  priceChip: { paddingLeft: 15, paddingRight: 15 },
  split: { width: 1, height: 22, alignSelf: 'center', marginHorizontal: 3 },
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
