// 요금 칸을 읽어 카드에 쓸 짧은 말로 바꾼다. 괄호 안의 할인과 부가 설명은 보지 않는다.
// "3만 5천원", "3만5,000원"처럼 띄어 쓰거나 섞어 쓴 것도 한 값으로 읽는다.
const AMOUNT = /(?:(\d+)\s*만\s*(?:(\d+)\s*천|(\d[\d,]*))?|(\d+)\s*천|(\d[\d,]*))\s*원/g;
const n = (v) => +(v ?? '0').replace(/,/g, '');
export const prices = (fee = '') => [...fee.replace(/\([^)]*\)/g, ' ').replace(/(\d\s*[만천]?)\s*[~∼-]\s*(?=\d[\d,]*\s*(?:만|천|원))/g, '$1원 ').matchAll(AMOUNT)]
  .map(([, man, cheon, rest, only, plain]) => n(man) * 1e4 + n(cheon ?? only) * 1e3 + n(rest ?? plain)).filter((v) => v >= 100);
/** 무료면 free, 아니면 가장 낮은 값 */
export function cost(fee, free) {
  if (free) return { free: true, cost: '무료' };
  const l = prices(fee), low = Math.min(...l);
  // 값이 없으면 돈을 받는다고 적힌 것만 유료이고, 빈칸이나 "홈페이지 참고"는 모르는 것이다.
  return { free: false, cost: !l.length ? (/유료/.test(fee ?? '') ? '유료' : '요금 확인') : `${low.toLocaleString('ko-KR')}원${new Set(l).size > 1 ? '부터' : ''}` };
}
