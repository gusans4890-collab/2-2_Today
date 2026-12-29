// 요금 칸을 읽어 카드에 쓸 짧은 말로 바꾼다. 괄호 안의 할인과 부가 설명은 보지 않는다.
const num = (s) => { const m = s.match(/^(?:(\d+)만)?(?:(\d+)천)?$/); return m && (m[1] || m[2]) ? (+m[1] || 0) * 1e4 + (+m[2] || 0) * 1e3 : +s.replace(/,/g, ''); };
export const prices = (fee = '') => [...fee.replace(/\([^)]*\)/g, ' ').matchAll(/(\d+만(?:\d+천)?|\d+천|\d[\d,]*)\s*원/g)].map((m) => num(m[1])).filter((n) => n >= 100);
/** 무료면 free, 아니면 가장 낮은 값 */
export function cost(fee, free) {
  if (free) return { free: true, cost: '무료' };
  const l = prices(fee), low = Math.min(...l);
  return { free: false, cost: !l.length ? '유료' : `${low.toLocaleString('ko-KR')}원${new Set(l).size > 1 ? '부터' : ''}` };
}
