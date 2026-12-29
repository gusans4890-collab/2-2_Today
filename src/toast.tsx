import { useEffect, useRef } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { useApp } from './state';
import { useTheme } from './theme';
import { native, Press, T } from './ui';

/** 아래에 잠깐 떴다 사라지는 알림. 되돌릴 수 있으면 버튼이 함께 나온다. */
export function ToastBar({ bottom }: { bottom: number }) {
  const t = useTheme();
  const { toast, hush } = useApp();
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!toast) return;
    v.setValue(0);
    Animated.spring(v, { toValue: 1, speed: 22, bounciness: 5, useNativeDriver: native }).start();
    const off = setTimeout(() => Animated.timing(v, { toValue: 0, duration: 180, useNativeDriver: native }).start(({ finished }) => finished && hush()), 3000);
    return () => clearTimeout(off);
  }, [toast, hush, v]);
  if (!toast) return null;
  return (
    <Animated.View accessibilityLiveRegion="polite" pointerEvents="box-none" style={[s.wrap, { bottom, opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [24, 0] }) }] }]}>
      <View style={[s.bar, { backgroundColor: t.dark ? '#3A3D43' : '#26282D' }]}>
        <T as="small" style={s.text}>{toast.text}</T>
        {!!toast.undo && <Press label="되돌리기" onPress={toast.undo} style={s.undo}><T as="small" style={s.undoText}>되돌리기</T></Press>}
      </View>
    </Animated.View>
  );
}
const s = StyleSheet.create({
  wrap: { position: 'absolute', left: 20, right: 20 },
  bar: { minHeight: 50, borderRadius: 16, paddingLeft: 18, paddingRight: 6, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  text: { color: '#FFFFFF', fontWeight: '600', paddingVertical: 14 },
  undo: { height: 44, paddingHorizontal: 12, justifyContent: 'center' },
  undoText: { color: '#FFC585', fontWeight: '700' },
});
