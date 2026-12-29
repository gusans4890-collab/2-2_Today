import { memo, useMemo, useRef } from 'react';
import { PanResponder, StyleSheet, View } from 'react-native';
import holidays from '../data/holidays.json';
import { Icon } from './icon';
import { plusDays } from './market';
import { useApp } from './state';
import { EDGE, useTheme } from './theme';
import { Press, T, tick } from './ui';
import { shortDate } from './when';

// 아침사주 앱의 달력에서 가져온 모양이다. 쉬는 날(data/holidays.json)도 그 앱의 셈으로 만들었다.
const WEEK = '일월화수목금토';
export const OFF: Record<string, string> = holidays;
/** 시작과 끝을 함께 센 날수 */
export const daysIn = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5) + 1;
export const weekdayOf = (d: string) => new Date(`${d}T00:00:00Z`).getUTCDay();
export const dayName = (d: string) => `${shortDate(d)} ${WEEK[weekdayOf(d)]}요일`;
export const monthAfter = (m: string, k: number) => { const n = +m.slice(0, 4) * 12 + +m.slice(5) - 1 + k; return `${Math.floor(n / 12)}-${String((n % 12) + 1).padStart(2, '0')}`; };
const Day = memo(function Day({ d, on, now, off, count, pick }: { d: string; on: boolean;  now: boolean; off: boolean; count: number; pick: (d: string) => void }) {
  const t = useTheme();
  const name = OFF[d], w = weekdayOf(d);
  const color = off ? t.mute : on ? t.bg : name || w === 0 ? (t.dark ? '#FF9C8F' : '#C2362B') : w === 6 ? (t.dark ? '#8FBAFF' : '#2A5FB4') : t.ink;
  return (
    <Press role="radio" checked={on} disabled={off} scale={0.9} label={`${dayName(d)}${now ? ' 오늘' : ''}${name ? ` ${name}` : ''}${off ? '' : ` ${count}개`}`} onPress={() => { tick(); pick(d); }} style={s.day}>
      <T as="tiny" maxFontSizeMultiplier={1} style={{ color: now ? t.ink : t.sub, fontWeight: now ? '700' : '500' }}>{now ? '오늘' : WEEK[w]}</T>
      <View style={[s.dot, on && { backgroundColor: t.ink }, now && !on && { borderWidth: 2, borderColor: t.ink }]}><T as="row" maxFontSizeMultiplier={1.1} style={{ color, lineHeight: 22 }}>{`${+d.slice(8)}`}</T></View>
      <T as="tiny" numberOfLines={1} maxFontSizeMultiplier={1} style={{ color: name && !off ? color === t.bg ? t.ink : color : t.sub }}>{off ? ' ' : name ? name.replace(' 연휴', '').replace('새해 첫날', '새해').slice(0, 5) : count ? `${count}` : ' '}</T>
    </Press>
  );
});

/** 날짜 고르기. 위는 항공권처럼 시작하는 날과 끝나는 날 칸이고 누르면 큰 달력이 열린다. 아래는 오늘부터 이레씩 바로 누르는 줄이다. */
export function Calendar({ of, value, onChange, last, count }: { of: 'events' | 'shows' | 'markets'; value: string; onChange: (d: string) => void; /** 고를 수 있는 마지막 날 */ last: string; count: (d: string) => number }) {
  const t = useTheme();
  const { now, until, open } = useApp();
  const today = now.today;
  const first = plusDays(today, Math.floor((daysIn(today, value) - 1) / 7) * 7);
  const week = Array.from({ length: 7 }, (_, i) => plusDays(first, i));
  const counts = useMemo(() => Object.fromEntries(week.filter((d) => d <= last).map((d) => [d, count(d)])), [first, last, count]);
  const latest = useRef({ first, last, today, onChange });
  latest.current = { first, last, today, onChange };
  const pan = useRef(PanResponder.create({
    onMoveShouldSetPanResponderCapture: (_, g) => Math.abs(g.dx) > 12 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
    onPanResponderRelease: (_, g) => {
      const l = latest.current, to = plusDays(l.first, g.dx < 0 ? 7 : -7);
      if (Math.abs(g.dx) > 40 && to >= l.today && to <= l.last) { tick(); l.onChange(to); }
    },
  })).current;
  const side = (label: string, d: string, at: 'from' | 'to') => <View style={s.half}><Press label={`${label} ${d ? dayName(d) : '날짜 선택'}, 바꾸기`} onPress={() => { tick(); open({ kind: 'period', of, at }); }} style={s.side}><T as="tiny" style={{ color: t.sub }}>{label}</T><T as="row" numberOfLines={1} style={{ fontWeight: '700', color: d ? t.ink : t.mute }}>{d ? `${shortDate(d)} (${WEEK[weekdayOf(d)]})` : '날짜 선택'}</T></Press></View>;
  return (
    <View style={[s.box, { backgroundColor: t.card }]}>
      <View style={s.head}>
        <View style={[s.trip, { backgroundColor: t.raised }]}>
          {side('시작하는 날', value, 'from')}
          <Icon name="next" size={16} color={t.sub} />
          {side('끝나는 날', until, 'to')}
        </View>
        {!until && value === today && <Press label="달력 펼치기" onPress={() => { tick(); open({ kind: 'period', of, at: 'from' }); }} style={s.open}><Icon name="calendar" size={24} color={t.ink} /></Press>}
        {(!!until || value !== today) && <Press label="오늘로 가기" onPress={() => { tick(); onChange(today); }} style={[s.today, { backgroundColor: t.ink }]}><T as="small" style={{ color: t.bg, fontWeight: '700' }}>오늘로</T></Press>}
      </View>
      {!until && <View {...pan.panHandlers} style={s.row}>{week.map((d) => <View key={d} style={s.cell}><Day d={d} on={d === value} now={d === today} off={d > last} count={counts[d] ?? 0} pick={onChange} /></View>)}</View>}
    </View>
  );
}
const s = StyleSheet.create({
  box: { marginHorizontal: EDGE, borderRadius: 22, padding: 6 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  trip: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 17, paddingRight: 6 },
  side: { paddingLeft: 14, paddingVertical: 7 },
  half: { flex: 1 },
  open: { width: 46, height: 44, alignItems: 'center', justifyContent: 'center' },
  today: { height: 40, borderRadius: 14, paddingHorizontal: 12, justifyContent: 'center' },
  row: { flexDirection: 'row', marginTop: 8 },
  cell: { flex: 1 },
  day: { alignItems: 'center', height: 70 },
  dot: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
});
