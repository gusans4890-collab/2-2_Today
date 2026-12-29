import { View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import { type, useTheme } from './theme';
import { T } from './ui';

export const BARS = [[20.35, '#FFB938'], [36.85, '#FF8FA3'], [53.35, '#5CC8A8'], [69.85, '#6AA9FF']] as const;
export const BOW = 'M50 42C46 25 29 20 27 30s10 12 23 12zM50 42c4-17 21-22 23-12s-10 12-23 12z';
/** 색 막대 네 개로 만든 선물 상자. 앱 아이콘(assets/art-src/logo.svg)과 같은 모양이다. field는 살구색 바탕 위에 놓일 때로, 흰 칸을 깐다. */
export function Mark({ size, field }: { size: number; field?: boolean }) {
  const { dark } = useTheme();
  return (
    <Svg width={size} height={size} viewBox={field ? '6 8.500 88 88' : '18 21 64 64'} aria-hidden>
      {field && <Rect x={6} y={8.5} width={88} height={88} rx={25} fill="#FFFFFF" />}
      {BARS.map(([x, c]) => <Rect key={x} x={x} y={48} width={10} height={33} rx={5} fill={c} />)}
      <Path d={BOW} fill="none" stroke={dark && !field ? '#F7F4ED' : '#1D1D1F'} strokeWidth={7.8} strokeLinejoin="round" />
    </Svg>
  );
}
export const Logo = () => (
  <View accessible accessibilityRole="image" accessibilityLabel="오늘의 공짜" style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
    <Mark size={34} field /><T style={[type.head, { fontWeight: '800' }]}>오늘의 공짜</T>
  </View>
);
