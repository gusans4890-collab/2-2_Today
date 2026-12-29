import { createContext, useContext } from 'react';
/**
 * 앱의 주황색은 여기서만 정한다. 더 연하게, 진하게 바꿀 때는 이 값만 고치면 된다.
 * main: 버튼과 고른 것, onMain: 그 위의 글씨, text: 흰 화면의 글씨, textDark: 검은 화면의 글씨, tint: 고른 것의 옅은 바탕
 */
export const ORANGE = { main: '#FFBE55', onMain: '#3B2205', text: '#8F5A06', textDark: '#FFC585', tint: '#FFF4E4', tintDark: '#33271A' };
const light = {
  dark: false, bg: '#FFFFFF', card: '#F4F5F7', raised: '#FFFFFF', ink: '#17191E', sub: '#626975', mute: '#ABB2BD', line: '#E5E7EB',
  accent: ORANGE.main, onAccent: ORANGE.onMain, hot: ORANGE.text, tint: ORANGE.tint, bar: '#FFFFFFD9', brand: '#FFCE73', brandSoft: '#FFE3AE',
};
const dark: typeof light = {
  dark: true, bg: '#000000', card: '#1B1C1F', raised: '#2B2D31', ink: '#F5F6F8', sub: '#A2A8B3', mute: '#6E7480', line: '#303237',
  accent: ORANGE.main, onAccent: ORANGE.onMain, hot: ORANGE.textDark, tint: ORANGE.tintDark, bar: '#0E0F11D9', brand: '#4A3510', brandSoft: '#634A1C',
};
export type Theme = typeof light;
export type Mode = 'auto' | 'light' | 'dark';
export const themes = { light, dark };
export const ThemeCtx = createContext<Theme>(light);
export const useTheme = () => useContext(ThemeCtx);

/** 앱 전체가 쓰는 글자 크기는 이 여섯 가지뿐이다. */
export const type = {
  title: { fontSize: 28, lineHeight: 38, fontWeight: '700', letterSpacing: -0.7 },
  head: { fontSize: 21, lineHeight: 29, fontWeight: '700', letterSpacing: -0.5 },
  row: { fontSize: 17, lineHeight: 24, fontWeight: '600', letterSpacing: -0.35 },
  body: { fontSize: 16, lineHeight: 24, fontWeight: '400', letterSpacing: -0.2 },
  small: { fontSize: 14, lineHeight: 20, fontWeight: '500', letterSpacing: -0.15 },
  tiny: { fontSize: 11, lineHeight: 14, fontWeight: '600', letterSpacing: -0.1 },
} as const;
/** 화면 양옆 여백과 카드 안 여백 */
export const EDGE = 20;
