import { memo, useCallback, useMemo, useRef, useState } from 'react';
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
const OFF: Record<string, string> = holidays;
export const weekdayOf = (d: string) => new Date(`${d}T00:00:00Z`).getUTCDay();
export const dayName = (d: string) => `${shortDate(d)} ${WEEK[weekdayOf(d)]}요일`;
const monthAfter = (m: string, k: number) => { const n = +m.slice(0, 4) * 12 + +m.slice(5) - 1 + k; return `${Math.floor(n / 12)}-${String((n % 12) + 1).padStart(2, '0')}`; };
/** 펼친 달력의 줄. 다 지난 주는 빼고 그 달 끝까지, 짧으면 다음 달로 이어서 적어도 다섯 줄을 보여 준다. */
export function weeksOf(month: string, today: string, last: string): string[][] {
  const first = `${month}-01` > today ? `${month}-01` : today;
  const start = plusDays(first, -weekdayOf(first));
  const end = plusDays(`${monthAfter(month, 1)}-01`, -1);
  const rows: string[][] = [];
  for (let d = start; d <= last && (rows.length < 5 || d <= end); d = plusDays(d, 7)) rows.push(Array.from({ length: 7 }, (_, i) => plusDays(d, i)));
  return rows;
}

/** 기간을 고를 때 보여 주는, 고를 수 있는 모든 주 */
function allWeeks(today: string, last: string): string[][] {
  const rows: string[][] = [];
  for (let d = plusDays(today, -weekdayOf(today)); d <= last; d = plusDays(d, 7)) rows.push(Array.from({ length: 7 }, (_, i) => plusDays(d, i)));
  return rows;
}

const Day = memo(function Day({ d, on, now, off, count, pick }: { d: string; on: boolean;  now: boolean; off: boolean; count: number; pick: (d: string) => void }) {
  const t = useTheme();
  const name = OFF[d], w = weekdayOf(d);
  const color = off ? t.mute : on ? t.bg : name || w === 0 ? (t.dark ? '#FF9C8F' : '#C2362B') : w === 6 ? (t.dark ? '#8FBAFF' : '#2A5FB4') : t.ink;
  return (
    <Press role="radio" checked={on} disabled={off} scale={0.9} label={`${dayName(d)}${now ? ' 오늘' : ''}${name ? ` ${name}` : ''}${off ? '' : ` ${count}개`}`} onPress={() => { tick(); pick(d); }} style={s.day}>
      <View style={[s.dot, on && { backgroundColor: t.ink }, now && !on && { borderWidth: 2, borderColor: t.ink }]}><T as="row" maxFontSizeMultiplier={1.1} style={{ color, lineHeight: 22 }}>{`${+d.slice(8)}`}</T></View>
      <T as="tiny" numberOfLines={1} maxFontSizeMultiplier={1} style={{ color: name && !off ? color === t.bg ? t.ink : color : t.sub }}>{off ? (d.endsWith('-01') ? `${+d.slice(5, 7)}월` : ' ') : name ? name.replace(' 연휴', '').replace('새해 첫날', '새해').slice(0, 5) : now ? '오늘' : d.endsWith('-01') ? `${+d.slice(5, 7)}월` : count ? `${count}` : ' '}</T>
    </Press>
  );
});

/** 날짜 고르기. 접으면 한 주, 펴면 한 달이고, 다 지난 주는 자리를 차지하지 않게 뺀다. */
export function Calendar({ value, onChange, last, count }: { value: string; onChange: (d: string) => void; /** 고를 수 있는 마지막 날 */ last: string; count: (d: string) => number }) {
  const t = useTheme();
  const { now, wide, setWide, until, setUntil, ranging, setRanging } = useApp();
  const [half, setHalf] = useState(false); // 시작하는 날만 고른 상태
  const today = now.today, month = value.slice(0, 7);
  const week = Array.from({ length: 7 }, (_, i) => plusDays(value, i - weekdayOf(value)));
  const rows = ranging ? allWeeks(today, last) : wide ? weeksOf(month, today, last) : [week];
  const counts = useMemo(() => Object.fromEntries(rows.flat().filter((d) => d >= today && d <= last).map((d) => [d, count(d)])), [wide, ranging, wide ? month : week[0], today, last, count]);
  const pick = useCallback((d: string) => {
    if (!ranging) return onChange(d);
    if (half && d > value) { setUntil(d); setHalf(false); } else { onChange(d); setHalf(true); }
  }, [ranging, half, value, onChange, setUntil]);
  const toggle = () => { tick(); setHalf(false); setUntil(''); if (ranging) onChange(today); setRanging(!ranging); };
  const days = until ? Math.round((Date.parse(until) - Date.parse(value)) / 864e5) + 1 : 0;
  const clamp = (d: string) => (d < today ? today : d > last ? last : d);
  const step = (k: number) => { tick(); onChange(clamp(wide ? `${monthAfter(month, k)}-01` : plusDays(week[0], k * 7))); };
  // 기간을 고를 때는 고를 수 있는 날이 모두 펼쳐져 있어 넘길 필요가 없다.
  const atStart = ranging || (wide ? month <= today.slice(0, 7) : week[0] <= today);
  const atEnd = ranging || (wide ? month >= last.slice(0, 7) : week[6] >= last);
  const latest = useRef({ step, atStart, atEnd });
  latest.current = { step, atStart, atEnd };
  const pan = useRef(PanResponder.create({
    onMoveShouldSetPanResponderCapture: (_, g) => Math.abs(g.dx) > 12 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
    onPanResponderRelease: (_, g) => { const l = latest.current; if (g.dx < -40 && !l.atEnd) l.step(1); else if (g.dx > 40 && !l.atStart) l.step(-1); },
  })).current;
  const arrow = (back: boolean, off: boolean) => <Press label={back ? '이전' : '다음'} disabled={off} onPress={() => step(back ? -1 : 1)} style={[s.arrow, off && { opacity: 0.25 }]}><Icon name={back ? 'back' : 'next'} size={18} color={t.ink} /></Press>;
  if (until) return (
    <View style={[s.box, s.picked, { backgroundColor: t.card }]}>
      <Press label={`${shortDate(value)}부터 ${shortDate(until)}까지, 다시 고르기`} onPress={() => { tick(); setUntil(''); setHalf(false); }} style={s.span}>
        <Icon name="calendar" size={19} color={t.ink} />
        <T as="row" style={{ fontWeight: '700' }}>{`${shortDate(value)} ~ ${shortDate(until)}`}</T><T as="small" style={{ color: t.sub }}>{`${days}일`}</T>
      </Press>
      <Press label="기간 지우기" onPress={toggle} style={s.fold}><T as="small" style={{ color: t.hot, fontWeight: '700' }}>지우기</T></Press>
    </View>
  );
  return (
    <View style={[s.box, { backgroundColor: t.card }]}>
      <View style={s.head}>
        {arrow(true, atStart)}
        <Press label={`${+month.slice(0, 4)}년 ${+month.slice(5)}월, ${wide ? '한 주만 보기' : '한 달 보기'}`} onPress={() => { tick(); setWide(!wide); }} style={[s.pill, { backgroundColor: t.raised }]}>
          <T as="row" style={{ fontWeight: '700' }}>{`${+month.slice(0, 4)}년 ${+month.slice(5)}월`}</T>
          <View style={{ transform: [{ rotate: wide ? '-90deg' : '90deg' }] }}><Icon name="next" size={14} color={t.ink} /></View>
        </Press>
        {arrow(false, atEnd)}
        {!ranging && value !== today && <View style={s.todayAt}><Press label="오늘로 가기" onPress={() => { tick(); onChange(today); }} style={[s.today, { backgroundColor: t.ink }]}><T as="small" style={{ color: t.bg, fontWeight: '700' }}>오늘로</T></Press></View>}
      </View>
      <View style={s.row}>{[...WEEK].map((w, i) => <T key={w} as="tiny" style={[s.week, { fontSize: 13, lineHeight: 18, color: i === 0 ? (t.dark ? '#FF9C8F' : '#C2362B') : i === 6 ? (t.dark ? '#8FBAFF' : '#2A5FB4') : t.sub }]}>{w}</T>)}</View>
      <View {...pan.panHandlers}>
        {rows.map((r, i) => <View key={i} style={s.row}>{r.map((d) => <View key={d} style={s.cell}><Day d={d} on={d === value && (!ranging || half)} now={d === today} off={d < today || d > last} count={counts[d] ?? 0} pick={pick} /></View>)}</View>)}
      </View>
      <View style={s.feet}>
        {!ranging && <Press label={wide ? '달력 접기' : '달력 펼치기'} onPress={() => { tick(); setWide(!wide); }} style={s.fold}>
          <T as="small" style={{ color: t.sub, fontWeight: '600' }}>{wide ? '접기' : '달력 펼치기'}</T>
          <View style={{ transform: [{ rotate: wide ? '-90deg' : '90deg' }] }}><Icon name="next" size={13} color={t.sub} /></View>
        </Press>}
        {ranging && <T as="small" style={{ fontWeight: '700' }}>{half ? '끝나는 날을 눌러 주세요' : '시작하는 날을 눌러 주세요'}</T>}
        <Press label={ranging ? '기간 지우기' : '기간 고르기'} onPress={toggle} style={s.fold}><T as="small" style={{ color: t.hot, fontWeight: '700' }}>{ranging ? '취소' : '기간 고르기'}</T></Press>
      </View>
    </View>
  );
}
const s = StyleSheet.create({
  box: { marginHorizontal: EDGE, borderRadius: 24, paddingHorizontal: 6, paddingTop: 8, paddingBottom: 6 },
  fold: { flexDirection: 'row', gap: 5, height: 30, alignItems: 'center', justifyContent: 'center' },
  picked: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingTop: 6, height: 56 },
  span: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 44 },
  feet: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 14, minHeight: 32 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  arrow: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 36, borderRadius: 18, paddingHorizontal: 14 },
  todayAt: { position: 'absolute', right: 6, top: 6 },
  today: { height: 28, borderRadius: 14, paddingHorizontal: 11, justifyContent: 'center' },
  row: { flexDirection: 'row' },
  week: { flex: 1, textAlign: 'center' },
  cell: { flex: 1 },
  day: { alignItems: 'center', height: 52, paddingTop: 2 },
  dot: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
});
