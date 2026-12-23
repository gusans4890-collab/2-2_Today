import type { Market } from './feed';
const HEADS = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
const heads = (s: string) => [...s].map((c) => { const n = c.charCodeAt(0) - 0xac00; return n >= 0 && n < 11172 ? HEADS[Math.floor(n / 588)] : c; }).join('');
const plain = (s: string) => s.toLowerCase().replace(/[^가-힣ㄱ-ㅎa-z0-9]/g, '').replace(/오일(?=장|시장)/g, '5일');
const COMMON = /^(?:전통|재래|민속|5일)*(?:시장|장터|장날|장)$/;
// '모란장', '모란시장', '모란오일장'은 모두 '모란'으로 찾는다.
const core = (s: string) => plain(s).replace(/(.)(?:전통|재래|민속|5일)*(?:시장|장터|장날|장)$/, '$1');

/** 이름이나 동네의 일부, 첫소리로 시장을 찾는다. 이름이 맞는 것, 동네가 맞는 것 순서다. */
export function findMarkets(list: Market[], text: string): Market[] {
  const all = text.trim().split(/\s+/).map(plain).filter(Boolean);
  // '김포 오일장'의 '오일장'처럼 어느 장에나 붙는 말은 다른 말이 있으면 뺀다.
  const own = all.filter((w) => !COMMON.test(w));
  const words = own.length ? own : all;
  if (!words.length) return [];
  const score = (m: Market, word: string) => {
    const name = plain(m.name), area = plain(`${m.sido} ${m.city} ${m.addr}`);
    if (/^[ㄱ-ㅎ]+$/.test(word)) {
      if (word.length < 2) return 0;
      const h = heads(name);
      return h.startsWith(word) ? 5 : h.includes(word) ? 3 : heads(plain(m.city)).startsWith(word) ? 2 : 0;
    }
    const w = COMMON.test(word) ? word : core(word);
    if (core(m.name) === w || name === word) return 6;
    return name.startsWith(w) ? 5 : name.includes(w) ? 4 : plain(m.city).startsWith(w) ? 3 : area.includes(w) ? 2 : 0;
  };
  return list.map((m) => ({ m, s: words.map((w) => score(m, w)) })).filter((x) => x.s.every(Boolean))
    .sort((a, b) => Math.max(...b.s) - Math.max(...a.s) || a.m.name.localeCompare(b.m.name, 'ko')).map((x) => x.m);
}
