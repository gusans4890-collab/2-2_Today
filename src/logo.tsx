import { View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import { type, useTheme } from './theme';
import { T } from './ui';

/** 둥근 막대 네 개로 만든 선물 상자. 앱 아이콘(assets/art-src/logo.svg)과 같은 모양이다. field는 살구색 바탕 위에 놓일 때로, 리본을 희게 한다. */
export function Mark({ size, field }: { size: number; field?: boolean }) {
  const { dark } = useTheme();
  return (
    <Svg width={size} height={size} viewBox="18 21 64 64" aria-hidden>
      {[20.35, 36.85, 53.35, 69.85].map((x) => <Rect key={x} x={x} y={48} width={10} height={33} rx={5} fill={dark ? '#F7F4ED' : '#1D1D1F'} />)}
      <Path d="M50 42C46 25 29 20 27 30s10 12 23 12zM50 42c4-17 21-22 23-12s-10 12-23 12z" fill="none" stroke={field ? '#FFFFFF' : '#FFB938'} strokeWidth={7.8} strokeLinejoin="round" />
    </Svg>
  );
}
export const Logo = () => (
  <View accessible accessibilityRole="image" accessibilityLabel="오늘의 공짜" style={{ flexDirection: 'row', alignItems: 'center', gap: 7, marginLeft: -2 }}>
    <Mark size={32} field /><T style={[type.head, { fontWeight: '800' }]}>오늘의 공짜</T>
  </View>
);
