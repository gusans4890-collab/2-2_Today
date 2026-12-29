import { useRef, useState } from 'react';
import { Animated, Easing, ScrollView, StyleSheet, View } from 'react-native';
import { useBack } from './back';
import { Mark } from './logo';
import { CARRIERS } from './screens';
import { REGIONS, useApp } from './state';
import { EDGE, useTheme } from './theme';
import { Big, Card, Choices, native, Press, Sub, T, tick, Toggle } from './ui';

/** 처음 켰을 때 한 번만 나오는 안내. 지역과 멤버십을 고르며, 건너뛰어도 된다. */
export function Welcome({ top, bottom }: { top: number; bottom: number }) {
  const t = useTheme();
  const { region, setRegion, here, locate, autoLocate, leave, whereMsg, mine, toggleMine, endWelcome } = useApp();
  const [step, setStep] = useState(0);
  const v = useRef(new Animated.Value(1)).current;
  const out = useRef(new Animated.Value(1)).current;
  const go = (n: number) => {
    tick();
    if (n === 1) autoLocate();
    v.setValue(0);
    setStep(n);
    Animated.timing(v, { toValue: 1, duration: 260, easing: Easing.out(Easing.cubic), useNativeDriver: native }).start();
  };
  useBack(step > 0, () => go(step - 1));
  const end = () => { tick(); Animated.timing(out, { toValue: 0, duration: 220, useNativeDriver: native }).start(endWelcome); };
  return (
    <Animated.View accessibilityViewIsModal style={[StyleSheet.absoluteFill, { backgroundColor: t.bg, opacity: out }]}>
      <View style={[s.top, { paddingTop: top + 8 }]}>
        <View style={s.dots}>{[0, 1, 2].map((i) => <View key={i} style={[s.dot, { width: i === step ? 22 : 8, backgroundColor: i === step ? t.accent : t.line }]} />)}</View>
        <Press label="건너뛰기" onPress={end} style={s.skip}><Sub>건너뛰기</Sub></Press>
      </View>
      <Animated.View style={[s.fill, { opacity: v, transform: [{ translateX: v.interpolate({ inputRange: [0, 1], outputRange: [28, 0] }) }] }]}>
        {step === 0 ? (
          <View style={s.hello}>
            <Mark size={104} />
            <T as="title" style={s.mid}>{'오늘 받을 수 있는 공짜,\n여기 다 모았어요'}</T>
            <T style={[s.mid, { color: t.sub }]}>{'무료 쿠폰과 행사, 동네 장날까지\n날마다 새로 모아 드려요.'}</T>
          </View>
        ) : (
          <ScrollView contentContainerStyle={s.body} showsVerticalScrollIndicator={false}>
            <T as="title" style={s.title}>{step === 1 ? '어디에 계세요?' : '쓰는 멤버십이 있나요?'}</T>
            <T style={[s.sub, { color: t.sub }]}>{step === 1 ? '가까운 행사와 장날부터 보여 드려요.' : '고르면 받을 수 없는 혜택은 숨겨요. 없으면 그냥 넘어가세요.'}</T>
            {step === 1 ? (
              <>
                <Card>
                  <Press role="switch" checked={!!here} label="현위치 쓰기" scale={0.99} onPress={() => { tick(); here ? leave() : locate(); }} style={s.option}>
                    <View style={s.fill}><T as="row">현위치 쓰기</T><Sub>{whereMsg || '위치는 휴대폰 밖으로 나가지 않아요'}</Sub></View><Toggle on={!!here} />
                  </Press>
                </Card>
                <View style={s.gap} />
                <Choices items={['전국', ...REGIONS]} value={here ? '' : region || '전국'} onChange={(r) => setRegion(r === '전국' ? '' : r)} />
              </>
            ) : (
              <Card>
                {CARRIERS.map(([id, label]) => (
                  <Press key={id} role="switch" label={label} checked={mine.includes(id)} scale={0.99} onPress={() => { tick(); toggleMine(id); }} style={s.option}>
                    <View style={s.fill}><T>{label}</T></View><Toggle on={mine.includes(id)} />
                  </Press>
                ))}
              </Card>
            )}
          </ScrollView>
        )}
      </Animated.View>
      <View style={[s.foot, { paddingBottom: Math.max(bottom, 16) + 8 }]}><Big text={['시작하기', '다음', '공짜 보러 가기'][step]} onPress={() => (step < 2 ? go(step + 1) : end())} /></View>
    </Animated.View>
  );
}
const s = StyleSheet.create({
  fill: { flex: 1 },
  mid: { textAlign: 'center' },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingLeft: EDGE, paddingRight: 8 },
  dots: { flexDirection: 'row', gap: 6 },
  dot: { height: 8, borderRadius: 4 },
  skip: { height: 44, paddingHorizontal: 12, justifyContent: 'center' },
  hello: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16, paddingHorizontal: EDGE, paddingBottom: 40 },
  body: { paddingTop: 20, paddingBottom: 24 },
  title: { paddingHorizontal: EDGE },
  sub: { paddingHorizontal: EDGE, marginTop: 6, marginBottom: 24 },
  gap: { height: 12 },
  option: { minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingVertical: 10 },
  foot: { paddingHorizontal: EDGE, paddingTop: 12 },
});
