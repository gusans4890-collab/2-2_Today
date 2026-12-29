import { createElement, useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, Pressable, StyleSheet, View, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { BARS, BOW, RIBBON } from './logo';
import { T, native } from './ui';

// 움직임은 웹에서 CSS로 그린다. 목록을 읽느라 바쁜 동안에도 끊기지 않는다.
const CSS = `
@keyframes in-bar{0%{opacity:0;transform:translateY(46px) scaleY(.1)}20%{opacity:1}55%{transform:translateY(-9px) scaleY(1.14)}78%{transform:translateY(3px) scaleY(.95)}100%{opacity:1;transform:none}}
@keyframes in-bow{0%{opacity:0;transform:translateY(-54px) scale(.3) rotate(-24deg)}30%{opacity:1}60%{transform:translateY(5px) scale(1.12) rotate(7deg)}80%{transform:translateY(-2px) scale(.97) rotate(-3deg)}100%{opacity:1;transform:none}}
@keyframes in-word{0%{opacity:0;transform:translateY(26px) scale(.7)}60%{opacity:1;transform:translateY(-6px) scale(1.07)}100%{opacity:1;transform:none}}
@keyframes in-dot{0%{opacity:0;transform:translate(0,0) scale(.2)}25%{opacity:1}100%{opacity:0;transform:translate(var(--x),var(--y)) scale(1)}}`;
if (!native && typeof document !== 'undefined') { const el = document.createElement('style'); el.textContent = CSS; document.head.appendChild(el); }
const calm = () => !native && typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

type Kind = 'bar' | 'bow' | 'word' | 'dot';
/** 정한 때에 튀어나오는 조각 하나 */
function Pop({ kind, delay, still, x = 0, y = 0, style, children }: { kind: Kind; delay: number; still: boolean; x?: number; y?: number; style?: ViewStyle; children?: ReactNode }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!native) return;
    (kind === 'dot' ? Animated.timing(v, { toValue: 1, delay, duration: 620, easing: Easing.out(Easing.quad), useNativeDriver: true }) : Animated.spring(v, { toValue: 1, delay, speed: 13, bounciness: 13, useNativeDriver: true })).start();
  }, [v, kind, delay]);
  if (still) return kind === 'dot' ? null : <View style={style}>{children}</View>;
  if (!native) return createElement('div', { style: { display: 'flex', ...style, transformOrigin: kind === 'bar' ? 'bottom' : 'center', '--x': `${x}px`, '--y': `${y}px`, animation: `in-${kind} ${kind === 'bow' ? 560 : kind === 'dot' ? 620 : 500}ms cubic-bezier(.3,.7,.3,1) ${delay}ms both` } }, children);
  const to = (a: number, b: number) => v.interpolate({ inputRange: [0, 1], outputRange: [a, b] });
  const move = kind === 'dot' ? [{ translateX: to(0, x) }, { translateY: to(0, y) }] : [{ translateY: to(kind === 'bow' ? -54 : 36, 0) }, { scale: to(0.4, 1) }];
  return <Animated.View style={[style, { opacity: v.interpolate(kind === 'dot' ? { inputRange: [0, 0.2, 1], outputRange: [0, 1, 0] } : { inputRange: [0, 0.3, 1], outputRange: [0, 1, 1] }), transform: move }]}>{children}</Animated.View>;
}

const K = 2.3; // 로고 그림(64칸)을 화면에 놓는 배율
const SHOW = 1750; // 다 나온 뒤 이름을 읽을 틈까지
const DOTS = [[-92, -46], [-64, -92], [-14, -108], [40, -100], [84, -62], [104, -10], [-108, 6]] as const;
/** 시작 화면. 색 막대가 하나씩 튀어 오르고 리본이 묶이면 이름이 한 글자씩 나온다. 누르면 바로 넘어간다. */
export function Intro({ done, onShown }: { /** 목록이 준비됐다 */ done: boolean; onShown?: () => void }) {
  const [still] = useState(calm);
  const [ended, setEnded] = useState(false);
  const [gone, setGone] = useState(false);
  const out = useRef(new Animated.Value(0)).current;
  useEffect(() => { onShown?.(); const id = setTimeout(() => setEnded(true), still ? 500 : SHOW); return () => clearTimeout(id); }, []);
  useEffect(() => {
    if (!done || !ended) return;
    const a = Animated.timing(out, { toValue: 1, duration: 280, easing: Easing.in(Easing.cubic), useNativeDriver: native });
    a.start(() => setGone(true));
    return () => a.stop();
  }, [done, ended, out]);
  if (gone) return null;
  return (
    <Animated.View accessible accessibilityRole="image" accessibilityLabel="오늘의 공짜" style={[StyleSheet.absoluteFill, { backgroundColor: '#FFFFFF', opacity: out.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }) }]}>
      <Pressable onPress={() => setEnded(true)} style={s.mid} aria-hidden>
        <Animated.View style={{ alignItems: 'center', transform: [{ scale: out.interpolate({ inputRange: [0, 1], outputRange: [1, 1.18] }) }] }}>
          <View style={s.mark}>
            {DOTS.map(([x, y], i) => <Pop key={i} kind="dot" delay={690} still={still} x={x} y={y} style={{ ...s.dot, backgroundColor: BARS[i % 4][1] }} />)}
            {BARS.map(([x, c], i) => <Pop key={x} kind="bar" delay={80 + i * 90} still={still} style={{ position: 'absolute', left: (x - 18) * K, top: 27 * K, width: 10 * K, height: 33 * K, borderRadius: 5 * K, backgroundColor: c }} />)}
            <Pop kind="bow" delay={470} still={still} style={{ position: 'absolute', left: 0, top: 0 }}><Svg width={64 * K} height={27 * K} viewBox="18 21 64 27"><Path d={BOW} fill="none" stroke={RIBBON} strokeWidth={7.8} strokeLinejoin="round" /></Svg></Pop>
          </View>
          <View style={s.name}>{[...'오늘의 공짜'].map((c, i) => <Pop key={i} kind="word" delay={820 + i * 65} still={still}><T maxFontSizeMultiplier={1.1} style={s.word}>{c === ' ' ? '\u00a0' : c}</T></Pop>)}</View>
        </Animated.View>
      </Pressable>
    </Animated.View>
  );
}
const s = StyleSheet.create({
  mid: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  mark: { width: 64 * K, height: 62 * K },
  dot: { position: 'absolute', left: 32 * K - 5, top: 20 * K, width: 10, height: 10, borderRadius: 5 },
  name: { flexDirection: 'row', marginTop: 20 },
  word: { fontSize: 34, lineHeight: 44, fontWeight: '800', color: '#1D1D1F' },
});
