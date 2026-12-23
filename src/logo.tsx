import { View } from 'react-native';
import { type, useTheme } from './theme';
import { T } from './ui';
/** 장바구니 로고. 그림 파일 없이 그려서 흰 화면과 검은 화면 어디서나 또렷하다. 100칸 기준의 자리 값이다. */
export function Mark({ size }: { size: number }) {
  const { dark } = useTheme();
  const k = size / 100;
  const bar = dark ? '#F7F4ED' : '#17171A', handle = '#FFD54A';
  return (
    <View style={{ width: size, height: size }} aria-hidden>
      <View style={{ position: 'absolute', left: 30.5 * k, top: 12.5 * k, width: 39 * k, height: 27.5 * k, borderWidth: 9 * k, borderBottomWidth: 0, borderColor: handle, borderTopLeftRadius: 19.5 * k, borderTopRightRadius: 19.5 * k }} />
      {[30.5, 60.5].map((x) => <View key={x} style={{ position: 'absolute', left: x * k, top: 35 * k, width: 9 * k, height: 9.5 * k, borderRadius: 4.5 * k, backgroundColor: handle }} />)}
      {[14, 33.67, 53.33, 73].map((x) => <View key={x} style={{ position: 'absolute', left: x * k, top: 48 * k, width: 13 * k, height: 36 * k, borderRadius: 6.5 * k, backgroundColor: bar }} />)}
    </View>
  );
}
export const Logo = () => (
  <View accessible accessibilityRole="image" accessibilityLabel="오늘의 공짜" style={{ flexDirection: 'row', alignItems: 'center', gap: 5, marginLeft: -4 }}>
    <Mark size={34} /><T style={[type.head, { fontWeight: '800' }]}>오늘의 공짜</T>
  </View>
);
