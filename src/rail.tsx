import { useEffect, useRef, type ReactNode } from 'react';
import { ScrollView, type StyleProp, type ViewStyle } from 'react-native';
import { EDGE } from './theme';
import { native } from './ui';

/** 옆으로 넘기는 한 줄. PC에서는 마우스로 끌거나 휠로 넘긴다. */
export function Rail({ children, gap = 8, style }: { children: ReactNode; gap?: number; style?: StyleProp<ViewStyle> }) {
  const ref = useRef<never>(null);
  useEffect(() => {
    if (native) return;
    const el = (ref.current as { getScrollableNode?: () => HTMLElement } | null)?.getScrollableNode?.();
    if (!el?.addEventListener) return;
    let from: { x: number; left: number } | null = null, moved = false;
    const down = (e: MouseEvent) => { from = { x: e.clientX, left: el.scrollLeft }; moved = false; };
    const move = (e: MouseEvent) => {
      if (!from) return;
      if (Math.abs(e.clientX - from.x) > 5) moved = true;
      if (moved) el.scrollLeft = from.left - (e.clientX - from.x);
    };
    const up = () => { from = null; };
    // 끌고 난 뒤 손을 뗄 때 카드가 눌리지 않게 한다.
    const click = (e: MouseEvent) => { if (moved) { e.stopPropagation(); e.preventDefault(); moved = false; } };
    el.addEventListener('mousedown', down); window.addEventListener('mousemove', move); window.addEventListener('mouseup', up); el.addEventListener('click', click, true);
    return () => { el.removeEventListener('mousedown', down); window.removeEventListener('mousemove', move); window.removeEventListener('mouseup', up); el.removeEventListener('click', click, true); };
  }, []);
  return <ScrollView ref={ref} horizontal showsHorizontalScrollIndicator={false} style={[{ flexGrow: 0 }, style]} contentContainerStyle={{ gap, paddingHorizontal: EDGE }}>{children}</ScrollView>;
}
