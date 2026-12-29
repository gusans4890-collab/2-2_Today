import * as Haptics from 'expo-haptics';
import { useEffect, useRef, type ReactNode } from 'react';
import { Animated, Image, Platform, Pressable, StyleSheet, Text, View, type StyleProp, type TextProps, type ViewStyle } from 'react-native';
import { TOSS } from './host';
import { buzz } from './toss';
import { Icon, type IconName } from './icon';
import { ART, type ArtName } from './art';
import { EDGE, type, useTheme } from './theme';

export const native = Platform.OS !== 'web';
// 아이폰에서는 시스템 글꼴, PC 미리보기에서는 비슷한 Pretendard를 쓴다.
const font = native ? {} : { fontFamily: 'Pretendard, -apple-system, sans-serif' };
if (!native && typeof document !== 'undefined' && !document.getElementById('app-font')) {
  const el = document.createElement('style');
  el.id = 'app-font';
  el.textContent = `@font-face{font-family:Pretendard;src:url(/fonts/PretendardVariable.woff2) format("woff2");font-weight:100 900;font-display:swap}
  body{overscroll-behavior:none;-webkit-user-select:none;user-select:none;word-break:keep-all;-webkit-font-smoothing:antialiased}*{scrollbar-width:none}*::-webkit-scrollbar{display:none}`;
  document.head.appendChild(el);
}

// 숫자와 단위, 날짜가 줄 끝에서 갈라지지 않게 붙인다.
const glue = (s: string) => s.replace(/(\d월) (\d+일)/g, '$1\u00a0$2').replace(/(\d[\d,]*[만천]?) (원|명|개|장|곳|시간|분)/g, '$1\u00a0$2');
type Kind = keyof typeof type;
/** 한국어는 낱말 사이에서만 줄을 바꾼다. */
export const T = ({ style, as = 'body', children, ...p }: TextProps & { as?: Kind }) => {
  const t = useTheme();
  return (
    <Text lineBreakStrategyIOS="hangul-word" textBreakStrategy="balanced" maxFontSizeMultiplier={1.3} {...p} style={[font, type[as], { color: t.ink }, style]}>
      {typeof children === 'string' ? glue(children) : children}
    </Text>
  );
};
export const Sub = ({ style, ...p }: TextProps & { as?: Kind }) => { const t = useTheme(); return <T as="small" {...p} style={[{ color: t.sub }, style]} />; };
export const tick = () => { if (TOSS) buzz('select'); else if (native) Haptics.selectionAsync().catch(() => {}); };
export const bump = () => { if (TOSS) buzz('light'); else if (native) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}); };

type PressProps = Parameters<typeof NativePress>[0];
// 웹에서는 줄이는 움직임을 브라우저에 맡긴다. 버튼이 많은 목록도 가볍다.
const MOVE = { transitionProperty: 'transform', transitionDuration: '120ms' } as ViewStyle;
export const Press = (p: PressProps) => (native ? <NativePress {...p} /> : <WebPress {...p} />);
const WebPress = ({ children, onPress, style, label, role = 'button', selected, checked, scale = 0.97, disabled }: PressProps) => (
  <Pressable disabled={disabled} onPress={onPress} accessibilityRole={role} accessibilityLabel={label} aria-selected={selected} aria-checked={checked}>
    {({ pressed }) => <View style={[style, MOVE, pressed && { transform: [{ scale }] }]}>{children}</View>}
  </Pressable>
);
/** 누르면 살짝 작아지는 버튼 */
function NativePress({ children, onPress, style, label, role = 'button', selected, checked, scale = 0.97, disabled }: {
  children: ReactNode; onPress: () => void; style?: StyleProp<ViewStyle>; label?: string; disabled?: boolean;
  role?: 'button' | 'tab' | 'switch' | 'radio' | 'link'; selected?: boolean; checked?: boolean; scale?: number;
}) {
  const v = useRef(new Animated.Value(1)).current;
  const to = (x: number) => Animated.spring(v, { toValue: x, speed: 40, bounciness: 5, useNativeDriver: native }).start();
  return (
    <Pressable disabled={disabled} onPress={onPress} onPressIn={() => to(scale)} onPressOut={() => to(1)} accessibilityRole={role} accessibilityLabel={label} aria-selected={selected} aria-checked={checked}>
      <Animated.View style={[style, { transform: [{ scale: v }] }]}>{children}</Animated.View>
    </Pressable>
  );
}

export const Art = ({ name, size }: { name: ArtName; size: number }) => <Image source={ART[name]} style={{ width: size, height: size }} resizeMode="contain" aria-hidden />;

export const Card = ({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) => {
  const t = useTheme();
  return <View style={[u.card, { backgroundColor: t.card }, style]}>{children}</View>;
};

/** 앱의 모든 목록이 쓰는 한 줄. 그림, 제목(두 줄까지), 강조할 말과 설명 한 줄. */
export function Row({ art, tile, title, strong, sub, more, right, side, onPress, label, inset = 0 }: {
  art?: ArtName; tile?: string | [string, string]; more?: string; title: string; strong?: string; sub?: string; right?: ReactNode; /** 줄과 따로 눌리는 버튼 */ side?: ReactNode; onPress?: () => void; label?: string; inset?: number;
}) {
  const t = useTheme();
  const body = (
    <>
      {art && <Art name={art} size={52} />}
      {!!tile && <View style={[u.tile, { backgroundColor: t.card }]}>{typeof tile === 'string' ? <T as="row">{tile}</T> : <><T as="tiny" style={{ color: t.sub }}>{tile[0]}</T><T as="row" style={{ lineHeight: 22 }}>{tile[1]}</T></>}</View>}
      <View style={u.rowText}>
        <T as="row" numberOfLines={2}>{title}</T>
        {(!!strong || !!sub) && (
          <Sub numberOfLines={1}>
            {!!strong && <T as="small" style={isUrgent(strong) ? { color: t.hot, fontWeight: '700' } : { color: t.sub }}>{strong}</T>}
            {!!strong && !!sub && '  '}
            {sub}
          </Sub>
        )}
        {!!more && <Sub numberOfLines={1} style={{ fontSize: 13, lineHeight: 18 }}>{more}</Sub>}
      </View>
      {right}
    </>
  );
  const box = [u.row, { paddingHorizontal: inset }];
  if (side && onPress) {
    return (
      <View style={u.sideRow}>
        <View style={u.fill}><Press onPress={onPress} label={label} scale={0.98} style={[box, { paddingRight: 0 }]}>{body}</Press></View>
        <View style={{ marginRight: Math.max(0, inset - 11) }}>{side}</View>
      </View>
    );
  }
  return onPress ? <Press onPress={onPress} label={label} scale={0.98} style={box}>{body}</Press> : <View style={box}>{body}</View>;
}
export const Next = () => { const t = useTheme(); return <Icon name="next" size={18} color={t.sub} />; };

export const Head = ({ text, sub, tight }: { text: string; sub?: string; tight?: boolean }) => (
  <View style={[u.head, tight && { marginTop: 18, marginBottom: 8 }]}>
    <T as={tight ? 'row' : 'head'} accessibilityRole="header">{text}</T>
    {!!sub && <Sub style={{ marginTop: 4 }}>{sub}</Sub>}
  </View>
);
export const Foot = ({ children }: { children: ReactNode }) => <Sub style={u.foot}>{children}</Sub>;

/** 같은 너비로 나란히 놓는 선택 버튼 */
export function Segment<K extends string>({ items, value, onChange }: { items: readonly (readonly [K, string])[]; value: K; onChange: (k: K) => void }) {
  const t = useTheme();
  return (
    <View style={[u.seg, { backgroundColor: t.card }]}>
      {items.map(([k, l]) => (
        <View key={k} style={u.fill}>
          <Press role="radio" checked={value === k} label={l} onPress={() => { tick(); onChange(k); }} style={[u.segItem, value === k && [u.segOn, { backgroundColor: t.raised }]]}>
            <T as="small" style={{ color: value === k ? t.ink : t.sub, fontWeight: value === k ? '700' : '500' }}>{l}</T>
          </Press>
        </View>
      ))}
    </View>
  );
}

/** 네 칸씩 줄을 맞춘 선택 칸 */
export function Choices({ items, value, onChange }: { items: string[]; value: string; onChange: (v: string) => void }) {
  const t = useTheme();
  return (
    <View style={u.grid}>
      {items.map((x) => {
        const on = x === value;
        return (
          <View key={x} style={u.cell}>
            <Press role="radio" checked={on} label={x} onPress={() => { tick(); onChange(x); }} style={[u.choice, { backgroundColor: on ? t.ink : t.card }]}>
              <T as="small" numberOfLines={1} style={{ color: on ? t.bg : t.ink, fontWeight: '600' }}>{x}</T>
            </Press>
          </View>
        );
      })}
    </View>
  );
}

/** 오늘 안에 끝나거나 오늘 서는 것만 주황색으로 보여 준다. */
export const isUrgent = (s: string) => /^오늘 (?:끝|장날)|(?:시간|분) 남음/.test(s);
export const Big = ({ text, onPress, soft, icon }: { text: string; onPress: () => void; soft?: boolean; icon?: IconName }) => {
  const t = useTheme();
  const color = soft ? t.ink : t.onAccent;
  return (
    <Press onPress={onPress} label={text} style={[u.big, { flexDirection: 'row', gap: 6, backgroundColor: soft ? t.card : t.accent }]}>
      {!!icon && <Icon name={icon} size={18} color={color} />}<T as="row" style={{ color, fontWeight: '700' }}>{text}</T>
    </Press>
  );
};
export const Chip = ({ icon, text, on, onPress, label }: { icon: IconName; text: string; on?: boolean; onPress: () => void; label?: string }) => {
  const t = useTheme();
  const c = on ? t.hot : t.ink;
  return (
    <Press onPress={() => { tick(); onPress(); }} selected={on} label={label ?? text} style={[u.chip, { backgroundColor: on ? t.tint : t.card }]}>
      <Icon name={icon} size={16} color={c} /><T as="small" style={{ color: c, fontWeight: '600' }}>{text}</T>
    </Press>
  );
};

export const Toggle = ({ on }: { on: boolean }) => {
  const t = useTheme();
  const v = useRef(new Animated.Value(on ? 1 : 0)).current;
  useEffect(() => { Animated.spring(v, { toValue: on ? 1 : 0, speed: 24, bounciness: 4, useNativeDriver: native }).start(); }, [on, v]);
  return (
    <View style={[u.track, { backgroundColor: on ? t.accent : t.dark ? '#44474E' : '#D3D6DC' }]}>
      <Animated.View style={[u.knob, { transform: [{ translateX: v.interpolate({ inputRange: [0, 1], outputRange: [0, 20] }) }] }]} />
    </View>
  );
};

export const u = StyleSheet.create({
  fill: { flex: 1 },
  card: { borderRadius: 24, marginHorizontal: EDGE, paddingVertical: 8, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 76, paddingVertical: 12 },
  sideRow: { flexDirection: 'row', alignItems: 'center' },
  rowText: { flex: 1, gap: 2 },
  tile: { width: 52, height: 52, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  head: { paddingHorizontal: EDGE, marginTop: 40, marginBottom: 12 },
  foot: { paddingHorizontal: EDGE, marginTop: 16 },
  seg: { flexDirection: 'row', marginHorizontal: EDGE, borderRadius: 14, padding: 4 },
  segItem: { height: 38, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  segOn: { shadowColor: '#000000', shadowOpacity: 0.08, shadowRadius: 6, shadowOffset: { width: 0, height: 2 } },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: EDGE - 4 },
  cell: { width: '25%', padding: 4 },
  choice: { height: 46, borderRadius: 14, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  big: { height: 56, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  chip: { height: 40, borderRadius: 20, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 5 },
  track: { width: 50, height: 30, borderRadius: 15, padding: 2 },
  knob: { width: 26, height: 26, borderRadius: 13, backgroundColor: '#FFFFFF' },
});
