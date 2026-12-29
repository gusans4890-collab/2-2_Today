import { memo, useCallback, useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { dayName, daysIn, monthAfter, OFF, weekdayOf } from './calendar';
import { plusDays } from './market';
import { marketsIn, pickEvents } from './screens';
import { sorted, useApp } from './state';
import { EDGE, useTheme } from './theme';
import { Big, Press, T, tick } from './ui';
import { shortDate } from './when';

const WEEK = '일월화수목금토';
/** 항공권을 고를 때처럼 두 달을 펼쳐 놓고 시작하는 날과 끝나는 날을 이어서 누른다. */
export function Period({ of, at, close }: { of: 'events' | 'shows' | 'markets'; /** 먼저 고칠 칸 */ at: 'from' | 'to'; close: () => void }) {
  const t = useTheme();
  const app = useApp();
  const today = app.now.today, last = plusDays(today, of === 'markets' ? 60 : 30);
  const [from, setFrom] = useState(app.day);
  const [to, setTo] = useState(app.until);
  // 고른 것은 지우지 않는다. 지금 켜진 칸의 날짜만 바뀌고, 순서가 뒤집힐 때만 끝나는 날을 비운다.
  const [edit, setEdit] = useState(at);
  const pick = useCallback((d: string) => {
    tick();
    if (edit === 'to' && d >= from) return setTo(d);
    setFrom(d); setEdit('to');
    if (to && d > to || edit === 'to') setTo('');
  }, [from, to, edit]);
  const months = useMemo(() => {
    const out: string[] = [];
    for (let m = today.slice(0, 7); m <= last.slice(0, 7); m = monthAfter(m, 1)) out.push(m);
    return out;
  }, [today, last]);
  const sum = (a: string, b: string) => (of === 'markets' ? sorted(marketsIn(app.feed!.markets, a, b), app) : pickEvents({ ...app, day: a, until: b > a ? b : '' }, { shows: of === 'shows' })).length;
  // 누른 직후에는 몇 줄만 그리고 나머지는 한 장면에 한 줄씩 채워, 느린 휴대폰에서도 화면이 멈추지 않고 넘어오게 한다.
  const total = useMemo(() => months.reduce((k, m) => k + weeks(m, today, last).length, 0), [months]);
  const [rows, setRows] = useState(2);
  useEffect(() => {
    if (rows > total) return;
    const id = requestAnimationFrame(() => setRows(rows + 1));
    return () => cancelAnimationFrame(id);
  }, [rows, total]);
  const ready = rows > total;
  const n = useMemo(() => (ready ? sum(from, to || from) : -1), [from, to, of, ready]);
  const apply = () => { app.setDay(from); app.setUntil(to > from ? to : ''); close(); };
  // 날마다 몇 개인지는 화면이 다 들어온 뒤에 며칠씩 나누어 세어 넘어오는 움직임이 끊기지 않게 한다.
  const [counts, setCounts] = useState<Record<string, number>>({});
  useEffect(() => {
    let d = today, id = setTimeout(function some() {
      const got: Record<string, number> = {};
      for (let i = 0; i < 6 && d <= last; i++, d = plusDays(d, 1)) got[d] = sum(d, d);
      setCounts((x) => ({ ...x, ...got }));
      if (d <= last) id = setTimeout(some, 16);
    }, 380);
    return () => clearTimeout(id);
  }, []);
  const many = n < 0 ? '' : ` ${n}개`;
  const unit = of === 'markets' ? '시장' : of === 'shows' ? '공연' : '행사';
  const end = (label: string, d: string, k: 'from' | 'to') => (
    <View style={s.fill}><Press role="tab" selected={edit === k} label={`${label} ${d ? dayName(d) : '하루만'}, 바꾸기`} onPress={() => { tick(); setEdit(k); }} style={[s.end, { backgroundColor: edit === k ? t.bg : t.card, borderColor: edit === k ? t.ink : t.card }]}>
      <T as="tiny" style={{ color: t.sub }}>{label}</T>
      <T as="row" style={{ fontWeight: '700', color: d ? t.ink : t.sub }}>{d ? dayName(d).replace('요일', '') : '하루만'}</T>
    </Press></View>
  );
  return (
    <View style={s.fill}>
      <View style={s.ends}>{end('시작하는 날', from, 'from')}{end('끝나는 날', to, 'to')}</View>
      <View style={[s.row, s.week, { borderColor: t.line }]}>{[...WEEK].map((w, i) => <T key={w} as="tiny" style={[s.name, { color: i === 0 ? (t.dark ? '#FF9C8F' : '#C2362B') : i === 6 ? (t.dark ? '#8FBAFF' : '#2A5FB4') : t.sub }]}>{w}</T>)}</View>
      <ScrollView contentContainerStyle={s.body} showsVerticalScrollIndicator={false}>
        {months.map((m, i) => { const before = months.slice(0, i).reduce((k, x) => k + weeks(x, today, last).length, 0); return before < rows && (
          <View key={m}>
            <T as="row" style={s.month}>{`${+m.slice(0, 4)}년 ${+m.slice(5)}월`}</T>
            {weeks(m, today, last).slice(0, rows - before).map((r) => <View key={r[0]} style={s.row}>{r.map((d) => (d.startsWith(m)
              ? <View key={d} style={s.fill}><Cell d={d} off={d < today || d > last} now={d === today} count={counts[d] ?? 0} pick={pick} at={d === from ? (to && to !== from ? 'start' : 'one') : d === to ? 'end' : from && to && d > from && d < to ? 'mid' : ''} /></View>
              : <View key={d} style={s.fill} />))}</View>)}
          </View>
        ); })}
      </ScrollView>
      <View style={[s.foot, { backgroundColor: t.bg, borderColor: t.line }]}>
        <Big text={!to ? `${shortDate(from)} 하루, ${unit}${many} 보기` : `${daysIn(from, to)}일 동안 ${unit}${many} 보기`} onPress={apply} />
      </View>
    </View>
  );
}
/** 그 달의 줄. 다 지났거나 고를 수 없는 주는 뺀다. */
function weeks(m: string, today: string, last: string) {
  const end = plusDays(`${monthAfter(m, 1)}-01`, -1), rows: string[][] = [];
  for (let d = plusDays(`${m}-01`, -weekdayOf(`${m}-01`)); d <= end && d <= last; d = plusDays(d, 7)) if (plusDays(d, 6) >= today) rows.push(Array.from({ length: 7 }, (_, i) => plusDays(d, i)));
  return rows;
}
const Cell = memo(function Cell({ d, off, now, at, count, pick }: { d: string; off: boolean; now: boolean; count: number; at: '' | 'one' | 'start' | 'mid' | 'end'; pick: (d: string) => void }) {
  const t = useTheme();
  const w = weekdayOf(d), name = OFF[d], end = at !== '' && at !== 'mid';
  const color = off ? t.mute : end ? t.onAccent : name || w === 0 ? (t.dark ? '#FF9C8F' : '#C2362B') : w === 6 ? (t.dark ? '#8FBAFF' : '#2A5FB4') : t.ink;
  const note = at === 'start' ? '시작' : at === 'end' ? '끝' : now ? '오늘' : name && !off ? name.replace(' 연휴', '').replace('새해 첫날', '새해').slice(0, 5) : count && !off ? `${count}` : ' ';
  return (
    <Press role="radio" checked={at !== ''} disabled={off} scale={0.94} label={`${dayName(d)}${now ? ' 오늘' : ''}${name ? ` ${name}` : ''}`} onPress={() => pick(d)} style={s.cell}>
      {(at === 'start' || at === 'mid' || at === 'end') && <View style={[s.band, { backgroundColor: t.tint, left: at === 'start' ? '50%' : 0, right: at === 'end' ? '50%' : 0 }]} />}
      <View style={[s.dot, end && { backgroundColor: t.accent }]}><T as="row" maxFontSizeMultiplier={1.1} style={{ color, lineHeight: 22, fontWeight: end || now ? '800' : '500' }}>{`${+d.slice(8)}`}</T></View>
      <T as="tiny" numberOfLines={1} maxFontSizeMultiplier={1} style={{ color: end || now ? t.ink : t.sub }}>{note}</T>
    </Press>
  );
});
const s = StyleSheet.create({
  fill: { flex: 1 },
  ends: { flexDirection: 'row', gap: 8, paddingHorizontal: EDGE, paddingTop: 4 },
  end: { borderRadius: 16, borderWidth: 1.5, paddingHorizontal: 14, paddingVertical: 9, gap: 1 },
  row: { flexDirection: 'row' },
  week: { paddingHorizontal: 14, paddingTop: 14, paddingBottom: 8, borderBottomWidth: StyleSheet.hairlineWidth },
  name: { flex: 1, textAlign: 'center', fontSize: 13, lineHeight: 18 },
  body: { paddingHorizontal: 14, paddingBottom: 20 },
  month: { fontWeight: '700', paddingHorizontal: 6, paddingTop: 16, paddingBottom: 8 },
  cell: { alignItems: 'center', height: 58, paddingTop: 1 },
  band: { position: 'absolute', top: 1, height: 38 },
  dot: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  foot: { paddingHorizontal: EDGE, paddingTop: 10, paddingBottom: 30, borderTopWidth: StyleSheet.hairlineWidth },
});
