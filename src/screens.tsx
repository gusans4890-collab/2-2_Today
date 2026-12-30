import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Animated, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from './icon';
import { brandArt, type ArtName } from './art';
import type { Brand, FreeEvent } from './feed';
import { nextWednesday } from './culture-day';
import { Logo, NAME } from './logo';
import { marketOn, plusDays } from './market';
import type { Market } from './feed';
import { Calendar, weekdayOf } from './calendar';
import { EventCard, isSeason, isShow, groupOf, PosterCard, SHOW_CATS } from './card';
import { Rail } from './rail';
import { BrandRow, brandLeft, marketNext, MarketRow } from './rows';
import { placeAndSky, sorted, useApp, type Price, type Store } from './state';
import { EDGE, useTheme } from './theme';
import { Art, Chip, Foot, Head, isUrgent, native, Next, Press, Sub, T, tick } from './ui';
import { yearEnd, brandState, canGet, eventToday, isEnding, isNew, isStanding, NEED, seoulNow, shortDate } from './when';

export const updated = (iso: string) => {
  const n = seoulNow(new Date(iso));
  return `${shortDate(n.today)} ${Math.floor(n.minutes / 60)}:${String(n.minutes % 60).padStart(2, '0')}`;
};

/** 큰 제목이 있고, 내리면 위에 작은 제목이 나타나는 화면. list가 있으면 긴 목록으로 그린다. */
function Screen<X extends { id: string }>({ id, title, small, watch, plain, spare, top, action, children, list, row, empty, foot }: {
  id: string; title?: string; small?: string; /** 바뀌면 맨 위로 돌아가는 값 */ watch?: string; /** 큰 제목을 직접 그린다 */ plain?: boolean; /** 화면에 남는 높이를 알려 준다. 모자라면 음수 */ spare?: (h: number) => void; top: number; action?: ReactNode; children?: ReactNode; list?: X[]; row?: (x: X) => ReactNode; empty?: ReactNode; foot?: ReactNode;
}) {
  const t = useTheme();
  const app = useApp();
  const safe = useSafeAreaInsets();
  const inset = safe.bottom || (top > safe.top ? 26 : 0); // PC 미리보기의 틀에는 아래 여백이 따로 있다.
  const size = useRef({ all: 0, used: 0 }).current;
  const under = plain ? 74 + Math.max(0, inset - 8) : 96 + inset;
  const tell = () => { if (size.all && size.used) spare?.(Math.floor(size.all - size.used - under - top - 12)); };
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
    contentContainerStyle: { paddingTop: top + 12, paddingBottom: under }, scrollEventThrottle: 16, alwaysBounceVertical: !!list, showsVerticalScrollIndicator: false,
    onScroll: Animated.event([{ nativeEvent: { contentOffset: { y } } }], { useNativeDriver: native }),
    refreshControl: <RefreshControl refreshing={app.loading} onRefresh={app.load} tintColor={t.sub} progressViewOffset={top} />,
  };
  const header = <View onLayout={spare && ((e) => { size.used = e.nativeEvent.layout.height; tell(); })}>{!plain && <View style={s.titleLine}><T as="title" style={[s.title, s.fill]} accessibilityRole="header">{title}</T>{action}</View>}{children}</View>;
  return (
    <View style={s.fill} onLayout={spare && ((e) => { size.all = e.nativeEvent.layout.height; tell(); })}>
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

const SeeAll = ({ text, label, onPress }: { text: string; label: string; onPress: () => void }) => (
  <View style={s.sec}><T as="row" style={{ fontWeight: '700', fontSize: 18 }} accessibilityRole="header">{text}</T><Press label={label} onPress={onPress} style={s.all}><Sub>모두 보기</Sub><Next /></Press></View>
);
/** 지금 받을 수 있거나 곧 열리는 쿠폰. 새로 나왔거나 곧 끝나는 것이 먼저다. */
export function useCoupons() {
  const { feed, now, mine, got, region } = useApp();
  const all = feed!.brands.filter((b) => b.area === '전국' || !region || b.area === region);
  const live = (mine.length ? all.filter((b) => canGet(b, mine)) : all).filter((b) => !got.includes(b.id) && !isStanding(b, now));
  const openNow = live.filter((b) => brandState(b, now) === 'open').sort((a, b) => (a.ends || '9').localeCompare(b.ends || '9'));
  const fresh = openNow.filter((b) => isNew(b, now) || isEnding(b, now));
  return [...fresh, ...openNow.filter((b) => !fresh.includes(b)), ...live.filter((b) => brandState(b, now) === 'soon').sort((a, b) => a.starts.localeCompare(b.starts))];
}
/** 첫 화면. 맨 위에 오늘 갈 수 있는 무료 행사와 공연을 크게 놓고, 나머지는 한 줄씩만 둔다. */
export function Today({ top, goEvents, goShows, goMarkets }: { top: number; goEvents: () => void; goShows: () => void; goMarkets: () => void }) {
  const t = useTheme();
  const app = useApp();
  const { feed, now, offline, open, setDay, setCat } = app;
  const coupons = useCoupons(), coupon = coupons[0];
  const { place, sky } = placeAndSky(app);
  const today = sorted([...feed!.events, ...feed!.festivals].filter((e) => e.free && !isShow(e) && eventToday(e, now)), app, app.here ? 'near' : 'end');
  // 포스터가 있고 다 함께 가기 좋은 것부터 보여 준다.
  const posters = [...today].sort((a, b) => +!!(b.img && b.withs?.length) - +!!(a.img && a.withs?.length)).slice(0, 10);
  // 무료 공연은 날마다 있지 않아 곧 하는 것까지 이어서 보여 준다.
  const plays = [...feed!.events].filter((e) => e.free && isShow(e) && e.ends >= now.today).sort((a, b) => +eventToday(b, now) - +eventToday(a, now) || a.starts.localeCompare(b.starts));
  const [row, setRow] = useState<'events' | 'shows'>('events');
  const todayAll = today.length + plays.filter((e) => eventToday(e, now)).length;
  const list = (row === 'events' ? posters : plays).slice(0, 10);
  const locate = useHere('events');
  const go = (cat: string) => { setDay(''); setCat(cat); app.setPrice('free'); goEvents(); };
  const wed = nextWednesday(now.today);
  // 포스터의 높이를 남는 자리에 맞춘다. 어느 휴대폰에서도 스크롤도 빈 곳도 생기지 않는다.
  const [ph, setPh] = useState(180);
  const fit = useCallback((h: number) => { if (Math.abs(h) > 1) setPh((x) => Math.max(92, Math.min(480, x + h))); }, []);
  return (
    <Screen id="today" top={top} small={NAME} plain spare={fit}>
      <View style={[s.field, { paddingTop: top + 10, marginTop: -(top + 12), backgroundColor: t.brand }]}>
        <View style={s.brandLine}>
          <Logo />
          <Press onPress={() => (app.here ? open({ kind: 'filter', of: 'events' }) : locate())} label={place ? `지역 ${place}, 바꾸기` : '현위치 켜기'} style={[s.place, { backgroundColor: t.brandSoft }]}>
            <Icon name="pin" size={15} color={t.ink} /><T as="small" style={{ fontWeight: '700' }}>{[place || '현위치', sky].filter(Boolean).join(' ')}</T>
          </Press>
        </View>
        <T as="title" accessibilityRole="header" style={s.title}>{`오늘 갈 수 있는 공짜 ${todayAll}곳`}</T>
        <View style={s.sec}>
          <View style={s.heads}>{([['events', '행사'], ['shows', '공연']] as const).map(([k, l]) => { const on = row === k; return <Press key={k} role="tab" selected={on} label={`무료 ${l}`} onPress={() => { tick(); setRow(k); }} style={[s.headTab, { backgroundColor: on ? t.ink : t.bg }]}><T as="small" style={{ fontWeight: '700', color: on ? t.bg : t.ink }}>{`무료 ${l}`}</T></Press>; })}</View>
          <Press label={row === 'events' ? '무료 행사 모두 보기' : '무료 공연 모두 보기'} onPress={() => { if (row === 'events') return go('전체'); setDay(''); app.setUntil(plusDays(now.today, 30)); app.setShowCat('전체'); app.setShowPrice('free'); goShows(); }} style={[s.all, { backgroundColor: t.bg }]}><T as="small" style={{ fontWeight: '700' }}>모두 보기</T><Icon name="next" size={16} color={t.ink} /></Press>
        </View>
        {list.length ? <Rail key={row} gap={12}>{list.map((e) => <PosterCard key={e.id} e={e} w={Math.round(Math.min(ph * 0.78, 310))} h={ph} plate />)}</Rail> : <View style={{ height: ph + 48 }}><Empty title={row === 'events' ? '오늘은 무료 행사가 없어요' : '예정된 무료 공연이 없어요'} text="모두 보기에서 다른 날을 골라 보세요." /></View>}
      </View>
      {offline && <Foot>연결이 끊겨 저장된 목록을 보여 드리고 있어요.</Foot>}
      <View style={s.tiles}>
        <Tile art="kid" title="아이와" onPress={() => go('아이와')} />
        <Tile art="party" title="축제" onPress={() => go('축제')} />
        <Tile art="market" title="오늘 장날" onPress={goMarkets} />
      </View>
      <Line art="museum" title={`${wed.date === now.today ? '오늘은' : wed.date === plusDays(now.today, 1) ? '내일은' : `${shortDate(wed.date)}은`} 문화가 있는 날`} sub="덕수궁, 창경궁, 조선왕릉이 무료예요" onPress={() => open({ kind: 'wed' })} />
      <Line art={coupon ? brandArt(coupon.icon, coupon.title) : 'card'} title={coupon ? `${coupon.brand} ${coupon.title}` : '쿠폰과 혜택'} sub={coupon ? `${brandLeft(coupon, now)}${coupons.length > 1 ? ` · 쿠폰 ${coupons.length - 1}개 더 있어요` : ''}` : '회원이면 받는 것과 요일마다 무료인 곳'} onPress={() => open({ kind: 'standing' })} />
    </Screen>
  );
}
/** 첫 화면 아래의 한 줄 안내 */
const Line = ({ art, title, sub, onPress }: { art: ArtName; title: string; sub: string; onPress: () => void }) => {
  const t = useTheme();
  return (
    <View style={s.pad}><Press onPress={onPress} label={`${title}, ${sub}`} style={[s.lineCard, { backgroundColor: t.card }]}>
      <Art name={art} size={40} />
      <View style={s.fill}><T as="row" numberOfLines={1} style={{ fontWeight: '700' }}>{title}</T><Sub numberOfLines={1}>{sub}</Sub></View>
      <Next />
    </Press></View>
  );
};
const Tile = ({ art, title, onPress }: { art: ArtName; title: string; onPress: () => void }) => {
  const t = useTheme();
  return <View style={s.fill}><Press onPress={onPress} label={title} style={[s.tile, { backgroundColor: t.card }]}><Art name={art} size={34} /><T as="small" numberOfLines={1} style={{ fontWeight: '700', marginTop: 4 }}>{title}</T></Press></View>;
};

type Look = { cat?: string; price?: Price; shows?: boolean };
/** 고른 날에 여는 행사나 공연. 축제만 날짜에 상관없이 다가오는 것을 다 보여 준다. */
export function pickEvents(app: Store, { shows = false, cat = shows ? app.showCat : app.cat, price = shows ? app.showPrice : app.price }: Look = {}): FreeEvent[] {
  const { feed, now, day, until } = app, all = [...feed!.events, ...feed!.festivals];
  const okPrice = (e: FreeEvent) => price === 'all' || (price === 'free' ? !!e.free : !e.free);
  if (!shows && cat === '축제') {
    // 새해 첫날까지는 카운트다운, 타종, 해맞이처럼 이맘때만 하는 것을 맨 위에 둔다.
    const soon = (e: FreeEvent) => +(e.starts <= yearEnd(now.today) && isSeason(e));
    const next = all.filter((e) => e.ends >= now.today && okPrice(e) && !isShow(e) && groupOf(e) === cat && (!app.fest || e.sido === app.fest));
    return next.sort((a, b) => soon(b) - soon(a) || +b.id.startsWith('pick-') - +a.id.startsWith('pick-') || a.starts.localeCompare(b.starts));
  }
  const kid = !shows && cat === '아이와';
  return sorted(all.filter((e) => (kid ? !!e.withs?.includes('kid') : isShow(e) === shows && (cat === '전체' || groupOf(e) === cat)) && onDays(e, day, until) && okPrice(e)), app);
}
/** 고른 기간에 하루라도 여는지. 쉬는 요일은 이레 안에 되풀이되므로 겹치는 날 가운데 이레만 보면 된다. */
const onDays = (e: FreeEvent, from: string, until: string) => {
  if (!until) return onDay(e, from);
  if (e.starts > until || e.ends < from) return false;
  const a = e.starts > from ? e.starts : from, b = e.ends < until ? e.ends : until;
  for (let d = a, n = 0; d <= b && n < 7; d = plusDays(d, 1), n++) if (onDay(e, d)) return true;
  return false;
};
const onDay = (e: FreeEvent, d: string) => eventToday(e, { today: d, minutes: 0, weekday: weekdayOf(d) });
export const whereText = (a: Store) => (a.here && a.sort === 'near' ? '현위치에서' : [a.region || '전국', a.gu].filter(Boolean).join(' '));

/** 목록 바로 위 한 줄: 왼쪽은 개수나 요금, 오른쪽은 지역과 순서를 고르는 버튼 하나 */
const Bar = ({ text, of, bare, children }: { text: string; of: 'events' | 'shows' | 'markets'; /** 지역을 따로 고르는 화면 */ bare?: boolean; children?: ReactNode }) => {
  const app = useApp();
  const on = app.here ? '현위치' : app.gu || app.region;
  return (
    <>
      <View style={s.bar}>
        {children}
        <Sub style={s.fill} numberOfLines={1}>{text}</Sub>
        {!bare && <Chip icon="filter" text={on || '지역'} on={!!on} label={`지역과 순서 고르기${on ? `, 지금 ${on}` : ''}`} onPress={() => app.open({ kind: 'filter', of })} />}
      </View>
      {!bare && !!app.whereMsg && <Foot>{app.whereMsg}</Foot>}
    </>
  );
};

const CATS = ['전시', '축제', '체험'];
/** 행사 탭과 공연 탭. 달력, 무료와 유료, 종류를 고르면 아래에 카드가 나온다. */
export function Events({ top, shows = false }: { top: number; shows?: boolean }) {
  const app = useApp();
  const t = useTheme();
  const { feed, now, day } = app;
  const cat = shows ? app.showCat : app.cat, setCat = shows ? app.setShowCat : app.setCat;
  const price = shows ? app.showPrice : app.price, setPrice = shows ? app.setShowPrice : app.setPrice;
  const deps = [app.feed, now.today, day, app.until, cat, price, app.fest, app.here, app.region, app.gu, app.sort];
  const shown = useMemo(() => pickEvents(app, { shows, cat }), deps);
  const sums = useMemo(() => ({ free: pickEvents(app, { shows, cat, price: 'free' }).length, paid: pickEvents(app, { shows, cat, price: 'paid' }).length }), deps);
  const cats = useMemo(() => (shows ? SHOW_CATS : CATS).filter((c) => [...feed!.events, ...feed!.festivals].some((e) => isShow(e) === shows && groupOf(e) === c)), [feed, shows]);
  const special = !shows && cat === '축제';
  // 축제가 있는 지역과 개수. 무료와 유료를 바꿔도 자리가 움직이지 않게 둘을 합한 수로 줄 세우고, 이 화면에 들어올 때 이미 골라 둔 곳은 맨 앞에 둔다.
  const picked = useMemo(() => app.fest, [special]);
  const places = useMemo(() => {
    if (!special) return [];
    const open = { ...app, fest: '' }, both: Record<string, number> = picked ? { [picked]: 0 } : {}, n: Record<string, number> = {};
    for (const e of pickEvents(open, { cat, price: 'all' })) if (e.sido) both[e.sido] = (both[e.sido] ?? 0) + 1;
    const now = pickEvents(open, { cat });
    for (const e of now) if (e.sido) n[e.sido] = (n[e.sido] ?? 0) + 1;
    const order = Object.keys(both).sort((a, b) => +(b === picked) - +(a === picked) || both[b] - both[a]);
    return [['', now.length] as const, ...order.map((k) => [k, n[k] ?? 0] as const)];
  }, [special, app.feed, now.today, price, picked]);
  return (
    <Screen id={shows ? 'shows' : 'events'} watch={[day, app.until, cat, price, app.fest, app.sort, whereText(app)].join()} top={top} title={shows ? '공연' : '행사'} list={shown} row={(e) => <EventCard e={e} />}
      action={<Press label="행사 검색" onPress={() => app.open({ kind: 'find', of: 'events' })} style={s.find}><Icon name="search" size={25} color={t.ink} /></Press>}
      empty={<Empty title={`${special ? (app.fest ? `${app.fest}에는 ` : '') : app.until ? '이 기간에는 ' : '이날은 '}${price === 'free' ? '무료' : '유료'} ${shows ? '공연이' : special ? '축제가' : '행사가'} 없어요`} text={price === 'free' && sums.paid ? `유료 ${sums.paid}개를 보거나 다른 ${special ? '지역' : '날'}을 골라 보세요.` : special ? '다른 지역을 골라 보세요.' : '다른 날이나 종류를 골라 보세요.'} />}
      foot={<Foot>{`요금은 자료에 적힌 값이라 예매할 때 다를 수 있어요. 예약이 필요한지도 상세 안내에서 확인해 주세요.${cat === '축제' ? ' 날짜를 확인하지 못한 축제는 싣지 않아요.' : ''}`}</Foot>}>
      <View style={s.gap10} />
      {!special && <Calendar of={shows ? 'shows' : 'events'} value={day} onChange={app.setDay} />}
      <Rail gap={22} style={s.cats}>
        {['전체', ...(shows ? [] : ['아이와']), ...cats].map((c) => {
          const on = c === cat;
          return <Press key={c} role="tab" selected={on} label={c} onPress={() => { tick(); setCat(c); }} style={[s.cat, { borderColor: on ? t.ink : 'transparent' }]}><T as="row" style={{ color: on ? t.ink : t.sub, fontWeight: on ? '700' : '500' }}>{c}</T></Press>;
        })}
      </Rail>
      <View style={[s.rule, { backgroundColor: t.line }]} />
      <Bar of={shows ? 'shows' : 'events'} text={special ? '날짜와 상관없이 모두' : ''} bare={special}>
        <View style={[s.prices, { backgroundColor: t.card }]}>{([['free', '무료'], ['paid', '유료']] as const).map(([k, l]) => {
          const on = price === k;
          return <Press key={k} role="radio" checked={on} label={`${l} ${sums[k]}개`} onPress={() => { tick(); setPrice(k); }} style={[s.price, on && { backgroundColor: t.ink }]}><T as="small" style={{ color: on ? t.bg : t.sub, fontWeight: '700' }}>{`${l} ${sums[k]}`}</T></Press>;
        })}</View>
      </Bar>
      {special && <Rail gap={6} style={s.places}>{places.map(([k, n]) => <Chip key={k} text={`${k || '전국'} ${n}`} on={app.fest === k} onPress={() => app.setFest(k)} />)}</Rail>}
    </Screen>
  );
}

/** 두 날 사이에 하루라도 장이 서는 시장 */
export function marketsIn(list: Market[], from: string, to: string) {
  const days: string[] = [];
  for (let x = from; x <= to && days.length < 31; x = plusDays(x, 1)) days.push(x);
  return list.filter((m) => days.some((x) => marketOn(m.days, x) !== 'no'));
}
export function Markets({ top }: { top: number }) {
  const app = useApp();
  const t = useTheme();
  const { feed, now, day, until } = app;
  const on = useCallback((d: string, to = d) => marketsIn(feed!.markets, d, to), [feed]);
  const list = useMemo(() => sorted(on(day, until || day), app), [on, day, until, app.here, app.region, app.gu, app.sort]);
  const asOf = feed!.markets[0]?.asOf;
  const locate = useHere('markets');
  return (
    <Screen id="markets" watch={[day, until, app.sort, whereText(app)].join()} top={top} title="장날" action={<Press label="시장 검색" onPress={() => app.open({ kind: 'find', of: 'markets' })} style={s.find}><Icon name="search" size={25} color={t.ink} /></Press>} list={list}
      row={(m) => <MarketRow m={m} from={day} />}
      empty={<Empty title={`${until ? '이 기간에는' : '이날은'} 서는 장이 없어요`} text={until ? '다른 지역을 골라 보세요.' : '위에서 일주일을 누르면 다음 장날이 나와요.'} />}
      foot={<Foot>{`명절이나 날씨에 따라 장이 쉴 수 있어요. ${asOf ? shortDate(asOf) + ' 기준, ' : ''}출처: 전국전통시장표준데이터(소상공인시장진흥공단).`}</Foot>}>
      <View style={s.gap10} />
      <Calendar of="markets" value={day} onChange={app.setDay} />
      {!app.here && <View style={s.pad}><Press label="현위치 켜고 거리 보기" onPress={locate} style={[s.near, { backgroundColor: t.tint }]}><Icon name="pin" size={18} color={t.hot} /><T as="small" style={{ color: t.hot, fontWeight: '700' }}>현위치 켜고 거리 보기</T></Press></View>}
      <Bar of="markets" text={`${list.length}곳에 장이 서요`} />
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
      <T as="tiny" style={[s.source, { color: t.sub }]}>{`${sources}`}</T>
      <View style={s.legal}>
        {([['privacy', '개인정보처리방침'], ['terms', '이용 안내'], ['license', '오픈소스']] as const).map(([of, name]) => <Press key={of} onPress={() => open({ kind: 'legal', of })} label={name} style={s.legalOne}><T as="tiny" style={{ color: t.sub, textDecorationLine: 'underline' }}>{name}</T></Press>)}
      </View>
    </Screen>
  );
}

const s = StyleSheet.create({
  places: { marginTop: 4, marginBottom: 4 },
  fill: { flex: 1 },
  center: { textAlign: 'center' },
  titleLine: { flexDirection: 'row', alignItems: 'center' },
  find: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center', marginRight: 10 },
  title: { paddingHorizontal: EDGE, marginTop: 4 },
  small: { position: 'absolute', top: 0, left: 0, right: 0, alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 10, borderBottomWidth: StyleSheet.hairlineWidth },
  field: { paddingBottom: 16, borderBottomLeftRadius: 28, borderBottomRightRadius: 28 },
  brandLine: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: EDGE, marginBottom: 2 },
  place: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 34, borderRadius: 17, paddingHorizontal: 12 },
  pad: { paddingHorizontal: EDGE, marginTop: 4 },
  heads: { flexDirection: 'row', gap: 6 },
  headTab: { height: 34, borderRadius: 17, paddingHorizontal: 14, justifyContent: 'center' },
  lineCard: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 20, paddingVertical: 8, paddingLeft: 14, paddingRight: 12, marginTop: 4 },
  near: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, height: 44, borderRadius: 14, marginTop: 8 },
  sec: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingLeft: EDGE, paddingRight: EDGE, marginTop: 10, marginBottom: 10 },
  all: { flexDirection: 'row', alignItems: 'center', height: 34, borderRadius: 17, paddingLeft: 13, paddingRight: 8 },
  tiles: { flexDirection: 'row', gap: 8, paddingHorizontal: EDGE, marginTop: 12 },
  tile: { borderRadius: 20, alignItems: 'center', paddingVertical: 9, paddingHorizontal: 6 },
  mini: { width: 118, height: 122, borderRadius: 16, padding: 12, justifyContent: 'space-between' },
  noSaved: { flexDirection: 'row', alignItems: 'center', gap: 10, marginHorizontal: EDGE, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 14 },
  prices: { flexDirection: 'row', height: 38, borderRadius: 19, padding: 3, marginRight: 4 },
  price: { height: 32, borderRadius: 16, paddingHorizontal: 15, justifyContent: 'center' },
  gap10: { height: 10 },
  cats: { marginTop: 10 },
  cat: { height: 44, justifyContent: 'center', borderBottomWidth: 2.5 },
  rule: { height: StyleSheet.hairlineWidth },
  two: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: EDGE - 4 },
  half: { width: '50%', padding: 4 },
  member: { height: 50, borderRadius: 16, borderWidth: 1.5, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  legal: { flexDirection: 'row', paddingHorizontal: EDGE, gap: 18 },
  legalOne: { height: 44, justifyContent: 'center' },
  source: { paddingHorizontal: EDGE, marginTop: 14, fontWeight: '500', lineHeight: 16 },
  bar: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: EDGE, marginTop: 10, marginBottom: 2 },
  empty: { alignItems: 'center', gap: 6, paddingHorizontal: 40, paddingTop: 48 },
  none: { alignItems: 'center', paddingTop: 60 },
});
