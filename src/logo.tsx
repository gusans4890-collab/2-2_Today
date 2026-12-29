import { View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import { type } from './theme';
import { T } from './ui';

/** 화면에 보이는 앱 이름. app.json의 name과 같게 둔다. */
export const NAME = '오늘은 어디로';
/** 막대 네 개의 왼쪽 자리 */
export const BARS = [20.35, 36.85, 53.35, 69.85];
/** 로고는 살구색과 흰색뿐이다. 아이콘과 시작 화면은 살구 바탕에 흰 선물, 앱 안에서는 뒤집어 흰 바탕에 살구 선물 */
export const APRICOT = '#FFB23E';
export const BOW = 'M50 42C46 25 29 20 27 30s10 12 23 12zM50 42c4-17 21-22 23-12s-10 12-23 12z';
/** 막대 네 개와 리본으로 만든 선물 상자. 앱 아이콘(assets/art-src/logo.svg)과 같은 모양이다. field는 살구색 바탕 위에 놓일 때로, 흰 칸을 깐다. */
export function Mark({ size, field }: { size: number; field?: boolean }) {
  return (
    <Svg width={size} height={size} viewBox={field ? '6 8.500 88 88' : '18 21 64 64'} aria-hidden>
      {field && <Rect x={6} y={8.5} width={88} height={88} rx={25} fill="#FFFFFF" />}
      {BARS.map((x) => <Rect key={x} x={x} y={48} width={10} height={33} rx={5} fill={APRICOT} />)}
      <Path d={BOW} fill="none" stroke={APRICOT} strokeWidth={7.8} strokeLinejoin="round" />
    </Svg>
  );
}
export const Logo = () => (
  <View accessible accessibilityRole="image" accessibilityLabel={NAME} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
    <Mark size={34} field /><T style={[type.head, { fontWeight: '800' }]}>{NAME}</T>
  </View>
);
