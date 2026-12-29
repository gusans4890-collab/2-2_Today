import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import {
  AccessibilityInfo, ActivityIndicator, Animated, Easing, Image, PanResponder, Platform, StyleSheet, useColorScheme, useWindowDimensions, View,
} from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useBack } from './src/back';
import { goalOf } from './src/goal';
import { DARK, TOSS } from './src/host';
import { tossEntry } from './src/toss';
import { Icon } from './src/icon';
import { FindEvent, FindMarket } from './src/find';
import { Detail, Filter, Standing, Wed } from './src/pages';
import { Period } from './src/period';
import { PosterView } from './src/card';
import { Events, Markets, My, SavedList, Today } from './src/screens';
import { StoreProvider, useApp, type Page } from './src/state';
import { shareOf, share } from './src/share';
import { ToastBar } from './src/toast';
import { Welcome } from './src/welcome';
import { ThemeCtx, themes, useTheme } from './src/theme';
import { Big, native, Press, T, tick } from './src/ui';

if (native) SplashScreen.preventAutoHideAsync().catch(() => {});

type Tab = 'today' | 'events' | 'shows' | 'markets' | 'my';
const TABS = [['today', '오늘', 'gift'], ['events', '행사', 'calendar'], ['shows', '공연', 'mask'], ['markets', '장날', 'store'], ['my', '마이', 'person']] as const;
const TITLE: Record<Page['kind'], string> = { brand: '', event: '', market: '', standing: '쿠폰과 혜택', poster: '포스터', filter: '지역과 순서', period: '기간 고르기', saved: '찜', wed: '문화가 있는 날', find: '찾기' };

export default function App() {
  const { width, height } = useWindowDimensions();
  const framed = Platform.OS === 'web' && width > 600;
  return (
    <SafeAreaProvider>
      {framed ? <Desk height={height} /> : <Root />}
    </SafeAreaProvider>
  );
}

/** PC 미리보기: 아이폰 크기의 틀 안에 앱을 보여 준다. */
function Desk({ height }: { height: number }) {
  const h = 852 + 24;
  const scale = Math.min(1, (height - 24) / h);
  return (
    <View style={s.desk}>
      <View style={[s.phone, { transform: [{ scale }] }]}>
        <View style={s.screen}><Root framed /></View>
        <View style={s.island} pointerEvents="none" />
      </View>
    </View>
  );
}

function Root({ framed = false }: { framed?: boolean }) {
  const system = useColorScheme();
  const [stack, setStack] = useState<Page[]>([]);
  const open = useCallback((p: Page) => { tick(); setStack((x) => [...x, p]); }, []);
  const pop = useCallback(() => setStack((x) => x.slice(0, -1)), []);
  return (
    <StoreProvider open={open}>
      {(st) => {
        const dark = DARK && (st.mode === 'auto' ? system === 'dark' : st.mode === 'dark');
        return (
          <ThemeCtx.Provider value={dark ? themes.dark : themes.light}>
            <StatusBar style={dark ? 'light' : 'dark'} />
            <Shell framed={framed} stack={stack} pop={pop} />
          </ThemeCtx.Provider>
        );
      }}
    </StoreProvider>
  );
}

function Shell({ framed, stack, pop }: { framed: boolean; stack: Page[]; pop: () => void }) {
  const t = useTheme();
  const { feed, failed, load, now, goTop, welcomed, open } = useApp();
  const inset = useSafeAreaInsets();
  const top = framed ? 54 : inset.top;
  const bottom = framed ? 26 : inset.bottom;
  const [tab, setTab] = useState<Tab>('today');
  const [w, setW] = useState(393);
  const under = useRef(new Animated.Value(0)).current; // 앞 화면이 들어온 정도
  const [still, setStill] = useState(false);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setStill).catch(() => {});
  }, []);

  useBack(tab !== 'today', () => setTab('today'));
  // 한 번 연 탭만 만들어 두고, 나머지는 첫 화면이 다 나온 뒤에 하나씩 준비한다.
  const [ready, setReady] = useState(1);
  useEffect(() => {
    if (!feed || ready >= TABS.length) return;
    const id = setTimeout(() => setReady((n) => n + 1), ready === 1 ? 1200 : 300);
    return () => clearTimeout(id);
  }, [feed, ready]);
  // 토스에서 공유한 주소로 열었으면 그 화면으로 간다.
  const came = useRef(false);
  useEffect(() => {
    if (!feed || came.current) return;
    came.current = true;
    const goal = goalOf(tossEntry());
    if (goal && 'tab' in goal) setTab(goal.tab);
    else if (goal) open(goal.page);
  }, [feed, open]);

  const visited = useRef(new Set<Tab>());
  visited.current.add(tab);
  if (!feed) {
    return (
      <View style={[s.fill, s.center, { backgroundColor: t.bg }]}>
        {failed ? (
          <View style={s.fail}>
            <T as="head" style={s.mid}>목록을 불러오지 못했어요</T>
            <T style={[s.mid, { color: t.sub }]}>인터넷 연결을 확인해 주세요.</T>
            <Big text="다시 불러오기" onPress={load} />
          </View>
        ) : <ActivityIndicator color={t.sub} />}
        <Splash done={failed} />
      </View>
    );
  }
  const show = (k: Tab, el: ReactNode) => (visited.current.has(k) || TABS.findIndex(([x]) => x === k) < ready) && <Pane key={k} on={tab === k} still={still}>{el}</Pane>;
  return (
    <View style={[s.fill, { backgroundColor: t.bg, overflow: 'hidden' }]} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
      <Animated.View aria-hidden={stack.length > 0} style={[s.fill, { transform: [{ translateX: under.interpolate({ inputRange: [0, 1], outputRange: [0, -w * 0.28] }) }] }]}>
        {show('today', <Today top={top} goEvents={() => setTab('events')} goShows={() => setTab('shows')} goMarkets={() => setTab('markets')} />)}
        {show('events', <Events top={top} />)}
        {show('shows', <Events top={top} shows />)}
        {show('markets', <Markets top={top} />)}
        {show('my', <My top={top} />)}
        <View style={[s.tabs, { paddingBottom: Math.max(bottom, 8), borderColor: t.line, backgroundColor: t.bar }]}>
          {TABS.map(([k, label, icon]) => (
            <View key={k} style={s.fill}>
              <Press role="tab" label={label} selected={tab === k} scale={0.9} onPress={() => { tick(); if (tab === k) goTop(k); else setTab(k); }} style={s.tab}>
                <Icon name={icon} size={26} color={tab === k ? t.ink : t.mute} />
                <T as="tiny" style={{ color: tab === k ? t.ink : t.sub }}>{label}</T>
              </Press>
            </View>
          ))}
        </View>
      </Animated.View>
      {stack.map((p, i) => (
        <Pushed key={i} page={p} top={top} w={w} still={still} under={i === 0 ? under : undefined} front={i === stack.length - 1} pop={pop} />
      ))}
      {welcomed === false && <Welcome top={top} bottom={bottom} />}
      <ToastBar bottom={stack.length ? bottom + 104 : bottom + 72} />
      {framed && (
        <View style={s.status} pointerEvents="none" aria-hidden>
          <T style={[s.clock, { color: t.ink }]}>{Math.floor(now.minutes / 60)}:{String(now.minutes % 60).padStart(2, '0')}</T>
          <View style={s.signals}>{[5, 8, 11].map((h) => <View key={h} style={{ width: 3, height: h, borderRadius: 1, backgroundColor: t.ink, alignSelf: 'flex-end' }} />)}<View style={[s.cell, { backgroundColor: t.ink }]} /></View>
        </View>
      )}
      {framed && <View style={[s.homeBar, { backgroundColor: t.ink }]} pointerEvents="none" />}
      <Splash done />
    </View>
  );
}

/** 탭 하나의 화면. 바꾸면 살짝 떠오르며 나타나고, 보던 자리는 그대로 남는다. */
function Pane({ on, still, children }: { on: boolean; still: boolean; children: ReactNode }) {
  const v = useRef(new Animated.Value(1)).current;
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (!on || still) return;
    v.setValue(0);
    Animated.timing(v, { toValue: 1, duration: 200, easing: Easing.out(Easing.cubic), useNativeDriver: native }).start();
  }, [on, still, v]);
  return <Animated.View style={[StyleSheet.absoluteFill, !on && s.hidden, { opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [8, 0] }) }] }]}>{children}</Animated.View>;
}

/** 오른쪽에서 밀려 들어오고, 오른쪽으로 밀면 닫히는 화면 */
function Pushed({ page, top, w, still, under, front, pop }: {
  page: Page; top: number; w: number; still: boolean; under?: Animated.Value; front: boolean; pop: () => void;
}) {
  const t = useTheme();
  const { feed, say } = useApp();
  const link = shareOf(page, feed!);
  const own = useRef(new Animated.Value(0)).current;
  const slide = under ?? own; // 0 = 화면 밖, 1 = 다 들어옴
  useEffect(() => {
    slide.setValue(0);
    Animated.timing(slide, { toValue: 1, duration: still ? 0 : 340, easing: Easing.bezier(0.2, 0.9, 0.3, 1), useNativeDriver: native }).start();
  }, [slide, still]);
  const leaving = useRef(false);
  const back = useCallback(() => {
    if (leaving.current) return;
    leaving.current = true;
    Animated.timing(slide, { toValue: 0, duration: still ? 0 : 240, easing: Easing.out(Easing.cubic), useNativeDriver: native }).start(() => pop());
  }, [pop, slide, still]);
  useBack(true, back);
  const latest = useRef({ back, w });
  latest.current = { back, w };
  const pan = useRef(PanResponder.create({
    onMoveShouldSetPanResponderCapture: (_, g) => g.dx > 12 && Math.abs(g.dy) < g.dx / 2,
    onPanResponderMove: (_, g) => slide.setValue(1 - Math.max(0, g.dx) / latest.current.w),
    onPanResponderRelease: (_, g) => {
      if (g.dx > latest.current.w * 0.35 || g.vx > 0.6) latest.current.back();
      else Animated.spring(slide, { toValue: 1, bounciness: 0, useNativeDriver: native }).start();
    },
    onPanResponderTerminate: () => Animated.spring(slide, { toValue: 1, bounciness: 0, useNativeDriver: native }).start(),
  })).current;
  return (
    <Animated.View {...pan.panHandlers} aria-hidden={!front} style={[StyleSheet.absoluteFill, s.push, { backgroundColor: t.bg, transform: [{ translateX: slide.interpolate({ inputRange: [0, 1], outputRange: [w, 0] }) }] }]}>
      <View style={[s.nav, { paddingTop: top }]}>
        {TOSS ? <View style={s.back} /> : <Press label="뒤로" onPress={back} style={s.back}><Icon name="back" size={27} color={t.ink} /></Press>}
        <T as="row">{TITLE[page.kind]}</T>
        {link ? <Press label="공유하기" onPress={() => share(link, say)} style={s.back}><Icon name="share" size={24} color={t.ink} /></Press> : <View style={s.back} />}
      </View>
      {page.kind === 'standing' ? <Standing /> : page.kind === 'saved' ? <SavedList /> : page.kind === 'wed' ? <Wed /> : page.kind === 'find' ? (page.of === 'events' ? <FindEvent /> : <FindMarket />) : page.kind === 'poster' ? <PosterView id={page.id} /> : page.kind === 'period' ? <Period of={page.of} at={page.at} close={back} /> : page.kind === 'filter' ? <Filter of={page.of} close={back} /> : <Detail kind={page.kind} id={page.id} />}
    </Animated.View>
  );
}

/** 시작 화면: 목록이 준비되면 아이콘이 커지며 사라진다. */
function Splash({ done }: { done: boolean }) {
  const v = useRef(new Animated.Value(0)).current;
  const [gone, setGone] = useState(false);
  useEffect(() => {
    if (!done) return;
    if (native) SplashScreen.hideAsync().catch(() => {});
    const a = Animated.timing(v, { toValue: 1, delay: 450, duration: 320, easing: Easing.in(Easing.cubic), useNativeDriver: native });
    a.start(() => setGone(true));
    return () => a.stop();
  }, [done, v]);
  if (gone) return null;
  return (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, s.center, { backgroundColor: '#FFFFFF', opacity: v.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }) }]}>
      <Animated.View style={{ transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [1, 1.5] }) }] }}>
        <Image source={require('./assets/splash-icon.png')} style={{ width: 180, height: 180 }} accessibilityLabel="오늘의 공짜" />
      </Animated.View>
    </Animated.View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center' },
  hidden: { display: 'none' },
  desk: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#3A3B40', overflow: 'hidden' },
  phone: { width: 393 + 24, height: 852 + 24, borderRadius: 66, backgroundColor: '#0A0A0B', padding: 12, borderWidth: 1, borderColor: '#77787E' },
  screen: { flex: 1, borderRadius: 54, overflow: 'hidden' },
  island: { position: 'absolute', top: 23, alignSelf: 'center', width: 122, height: 35, borderRadius: 18, backgroundColor: '#000000' },
  status: { position: 'absolute', top: 0, left: 0, right: 0, height: 54, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingLeft: 48, paddingRight: 30 },
  clock: { fontSize: 17, fontWeight: '700' },
  signals: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  cell: { width: 24, height: 12, borderRadius: 4, marginLeft: 3 },
  homeBar: { position: 'absolute', bottom: 8, alignSelf: 'center', width: 138, height: 5, borderRadius: 3 },
  tabs: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 7, overflow: 'hidden' },
  tab: { height: 48, alignItems: 'center', justifyContent: 'center', gap: 2 },
  push: { shadowColor: '#000000', shadowOpacity: 0.18, shadowRadius: 18, shadowOffset: { width: -4, height: 0 } },
  nav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 6 },
  back: { width: 46, height: 46, alignItems: 'center', justifyContent: 'center' },
  fail: { width: 300, gap: 10 },
  mid: { textAlign: 'center' },
});
