import Ionicons from '@expo/vector-icons/Ionicons';
import { BlurView } from 'expo-blur';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import {
  AccessibilityInfo, ActivityIndicator, Animated, BackHandler, Easing, Image, PanResponder, Platform, StyleSheet, useColorScheme, useWindowDimensions, View,
} from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { FindMarket } from './src/find';
import { Detail, Filter, Standing } from './src/pages';
import { Sheet } from './src/sheet';
import { Events, Markets, Saved, Settings, Today } from './src/screens';
import { StoreProvider, useApp, type Page } from './src/state';
import { shareOf, share } from './src/share';
import { ToastBar } from './src/toast';
import { Welcome } from './src/welcome';
import './src/install';
import { ThemeCtx, themes, useTheme } from './src/theme';
import { Big, native, Press, T, tick } from './src/ui';

if (native) SplashScreen.preventAutoHideAsync().catch(() => {});

type Tab = 'today' | 'events' | 'markets' | 'saved' | 'settings';
const TABS = [['today', '오늘', 'gift'], ['events', '행사', 'calendar'], ['markets', '장날', 'storefront'], ['saved', '찜', 'heart'], ['settings', '설정', 'person-circle']] as const;
const TITLE: Record<Page['kind'], string> = { brand: '', event: '', market: '', standing: '늘 있는 혜택', filter: '필터', find: '시장 찾기' };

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
        const dark = st.mode === 'auto' ? system === 'dark' : st.mode === 'dark';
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
  const { feed, failed, load, now, goTop, welcomed } = useApp();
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
  const show = (k: Tab, el: ReactNode) => <Pane key={k} on={tab === k} still={still}>{el}</Pane>;
  return (
    <View style={[s.fill, { backgroundColor: t.bg, overflow: 'hidden' }]} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
      <Animated.View aria-hidden={stack.length > 0} style={[s.fill, { transform: [{ translateX: under.interpolate({ inputRange: [0, 1], outputRange: [0, -w * 0.28] }) }] }]}>
        {show('today', <Today top={top} goSettings={() => setTab('settings')} goEvents={() => setTab('events')} goMarkets={() => setTab('markets')} />)}
        {show('events', <Events top={top} />)}
        {show('markets', <Markets top={top} />)}
        {show('saved', <Saved top={top} />)}
        {show('settings', <Settings top={top} />)}
        <BlurView intensity={60} tint={t.dark ? 'dark' : 'light'} style={[s.tabs, { paddingBottom: Math.max(bottom, 8), borderColor: t.line, backgroundColor: t.bar }]}>
          {TABS.map(([k, label, icon]) => (
            <View key={k} style={s.fill}>
              <Press role="tab" label={label} selected={tab === k} scale={0.9} onPress={() => { tick(); if (tab === k) goTop(k); else setTab(k); }} style={s.tab}>
                <Ionicons name={tab === k ? icon : `${icon}-outline`} size={25} color={tab === k ? t.ink : t.sub} />
                <T as="tiny" style={{ color: tab === k ? t.ink : t.sub }}>{label}</T>
              </Press>
            </View>
          ))}
        </BlurView>
      </Animated.View>
      {stack.map((p, i) => (
        <Pushed key={i} page={p} top={top} w={w} still={still} under={i === 0 ? under : undefined} front={i === stack.length - 1} pop={pop} />
      ))}
      <Sheet bottom={bottom} />
      {welcomed === false && <Welcome top={top} bottom={bottom} />}
      <ToastBar bottom={stack.length ? bottom + 104 : bottom + 72} />
      {framed && (
        <View style={s.status} pointerEvents="none" aria-hidden>
          <T style={[s.clock, { color: t.ink }]}>{Math.floor(now.minutes / 60)}:{String(now.minutes % 60).padStart(2, '0')}</T>
          <View style={s.signals}><Ionicons name="cellular" size={16} color={t.ink} /><Ionicons name="wifi" size={17} color={t.ink} /><Ionicons name="battery-full" size={23} color={t.ink} /></View>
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
  useEffect(() => {
    if (!front) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { back(); return true; });
    return () => sub.remove();
  }, [front, back]);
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
        <Press label="뒤로" onPress={back} style={s.back}><Ionicons name="chevron-back" size={27} color={t.ink} /></Press>
        <T as="row">{TITLE[page.kind]}</T>
        {link ? <Press label="공유하기" onPress={() => share(link, say)} style={s.back}><Ionicons name="share-outline" size={24} color={t.ink} /></Press> : <View style={s.back} />}
      </View>
      {page.kind === 'standing' ? <Standing /> : page.kind === 'find' ? <FindMarket /> : page.kind === 'filter' ? <Filter of={page.of} close={back} /> : <Detail kind={page.kind} id={page.id} />}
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
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, s.center, { backgroundColor: '#17171A', opacity: v.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }) }]}>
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
  signals: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  homeBar: { position: 'absolute', bottom: 8, alignSelf: 'center', width: 138, height: 5, borderRadius: 3 },
  tabs: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 7, overflow: 'hidden' },
  tab: { height: 48, alignItems: 'center', justifyContent: 'center', gap: 2 },
  push: { shadowColor: '#000000', shadowOpacity: 0.18, shadowRadius: 18, shadowOffset: { width: -4, height: 0 } },
  nav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 6 },
  back: { width: 46, height: 46, alignItems: 'center', justifyContent: 'center' },
  fail: { width: 300, gap: 10 },
  mid: { textAlign: 'center' },
});
