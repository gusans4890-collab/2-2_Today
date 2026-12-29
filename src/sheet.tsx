import { useEffect, useRef } from 'react';
import { Animated, Easing, PanResponder, Pressable, StyleSheet, View } from 'react-native';
import { useBack } from './back';
import { Icon } from './icon';
import { SORTS, useHere } from './screens';
import { useApp } from './state';
import { useTheme } from './theme';
import { native, Press, Sub, T, tick } from './ui';

/** 아래에서 올라오는 정렬 고르기 */
export function Sheet({ bottom }: { bottom: number }) {
  const t = useTheme();
  const { sheet, setSheet, sort, setSort, region } = useApp();
  const v = useRef(new Animated.Value(0)).current;
  const locate = useHere(sheet ?? 'events');
  useEffect(() => {
    if (!sheet) return;
    v.setValue(0);
    Animated.timing(v, { toValue: 1, duration: 280, easing: Easing.bezier(0.2, 0.9, 0.3, 1), useNativeDriver: native }).start();
  }, [sheet, v]);
  // 손잡이나 제목을 아래로 끌면 닫힌다.
  const pan = useRef(PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => g.dy > 6 && g.dy > Math.abs(g.dx),
    onPanResponderMove: (_, g) => v.setValue(1 - Math.max(0, g.dy) / 360),
    onPanResponderRelease: (_, g) => {
      if (g.dy > 90 || g.vy > 0.6) Animated.timing(v, { toValue: 0, duration: 160, useNativeDriver: native }).start(() => setSheet(null));
      else Animated.spring(v, { toValue: 1, bounciness: 0, useNativeDriver: native }).start();
    },
    onPanResponderTerminate: () => Animated.spring(v, { toValue: 1, bounciness: 0, useNativeDriver: native }).start(),
  })).current;
  const on = (k: typeof sort) => sort === k || (sheet === 'markets' && k === 'end' && sort !== 'near');
  const close = () => Animated.timing(v, { toValue: 0, duration: 180, useNativeDriver: native }).start(() => setSheet(null));
  useBack(!!sheet, close);
  if (!sheet) return null;
  const pick = (k: typeof sort) => {
    tick();
    close();
    // 고른 지역이 있으면 위치를 허용하지 않아도 그 지역 가운데에서 잰다.
    if (k === 'near' && region) setSort('near');
    else if (k === 'near') locate();
    else setSort(k);
  };
  return (
    <View style={StyleSheet.absoluteFill} accessibilityViewIsModal>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: '#00000073', opacity: v }]}><Pressable style={s.fill} onPress={close} accessibilityLabel="닫기" accessibilityRole="button" /></Animated.View>
      <Animated.View {...pan.panHandlers} style={[s.sheet, { backgroundColor: t.dark ? t.card : t.bg, paddingBottom: Math.max(bottom, 12) + 8, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [360, 0] }) }] }]}>
        <View style={[s.grip, { backgroundColor: t.line }]} />
        <T as="head" style={s.title} accessibilityRole="header">어떤 순서로 볼까요?</T>
        {SORTS.filter(([k]) => sheet === 'events' || k !== 'new').map(([k, label, why]) => (
          <Press key={k} role="radio" checked={on(k)} label={label} scale={0.98} onPress={() => pick(k)} style={s.item}>
            <View style={s.fill}><T as="row" style={{ color: on(k) ? t.hot : t.ink }}>{sheet === 'markets' && k === 'end' ? '기본순' : label}</T><Sub>{sheet === 'markets' && k === 'end' ? '자료에 적힌 차례대로' : why}</Sub></View>
            {on(k) && <Icon name="check" size={24} color={t.hot} />}
          </Press>
        ))}
      </Animated.View>
    </View>
  );
}
const s = StyleSheet.create({
  fill: { flex: 1 },
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingTop: 10 },
  grip: { alignSelf: 'center', width: 38, height: 5, borderRadius: 3, marginBottom: 18 },
  title: { paddingHorizontal: 24, marginBottom: 8 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 68, paddingHorizontal: 24, paddingVertical: 10 },
});
