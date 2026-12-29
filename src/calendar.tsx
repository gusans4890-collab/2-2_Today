import { StyleSheet, View } from 'react-native';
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
/** 자주 고르는 기간. 주말에 열면 남은 날만 고른다. */
function quickOf(today: string): [string, string, string][] {
  const w = weekdayOf(today), sat = w === 0 ? today : plusDays(today, 6 - w), sun = w === 0 ? '' : plusDays(sat, 1);
  return [['오늘', today, ''], ['내일', plusDays(today, 1), ''], ['이번 주말', sat, sun], ['일주일', today, plusDays(today, 6)]];
}
/** 날짜 고르기. 위는 항공권처럼 시작하는 날과 끝나는 날 칸이고 누르면 큰 달력이 열린다. 아래는 한 번에 바꾸는 버튼이다. */
export function Calendar({ of, value, onChange }: { of: 'events' | 'shows' | 'markets'; value: string; onChange: (d: string) => void }) {
  const t = useTheme();
  const { now, until, setUntil, open } = useApp();
  const go = (at: 'from' | 'to') => { tick(); open({ kind: 'period', of, at }); };
  const side = (label: string, d: string, at: 'from' | 'to') => <View style={s.half}><Press label={`${label} ${d ? dayName(d) : '하루만'}, 바꾸기`} onPress={() => go(at)} style={s.side}><T as="tiny" style={{ color: t.sub }}>{label}</T><T as="row" numberOfLines={1} style={{ fontWeight: '700', color: d ? t.ink : t.sub }}>{d ? `${shortDate(d)} (${WEEK[weekdayOf(d)]})` : '하루만'}</T></Press></View>;
  // 일요일에 열면 이번 주말은 오늘과 같다. 이때는 오늘만 켜진 모양으로 둔다.
  const quick = quickOf(now.today), on = quick.find(([, a, b]) => a === value && b === until)?.[0];
  return (
    <View style={[s.box, { backgroundColor: t.card }]}>
      <View style={s.head}>
        <View style={[s.trip, { backgroundColor: t.raised }]}>
          {side('시작하는 날', value, 'from')}
          <Icon name="next" size={16} color={t.sub} />
          {side('끝나는 날', until, 'to')}
        </View>
        <Press label="달력 펼치기" onPress={() => go('from')} style={s.open}><Icon name="calendar" size={24} color={t.ink} /></Press>
      </View>
      <View style={s.row}>{quick.map(([l, a, b]) => <View key={l} style={{ flex: l.length > 3 ? 1.35 : 1 }}><Press role="radio" checked={on === l} label={l} onPress={() => { tick(); onChange(a); setUntil(b); }} style={[s.quick, { backgroundColor: on === l ? t.ink : t.raised }]}><T as="small" numberOfLines={1} style={{ fontWeight: '700', color: on === l ? t.bg : t.ink }}>{l}</T></Press></View>)}</View>
    </View>
  );
}
const s = StyleSheet.create({
  box: { marginHorizontal: EDGE, borderRadius: 22, padding: 6 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  trip: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 17, paddingRight: 6 },
  side: { paddingLeft: 14, paddingVertical: 7 },
  half: { flex: 1 },
  open: { width: 46, height: 48, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', gap: 6, marginTop: 6 },
  quick: { height: 38, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
});
