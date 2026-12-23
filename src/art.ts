import type { ImageSourcePropType } from 'react-native';
// 이 앱을 위해 직접 만든 입체 그림
export const ART = {
  all: require('../assets/art/all.png'), basket: require('../assets/art/basket.png'), book: require('../assets/art/book.png'),
  calendar: require('../assets/art/calendar.png'), card: require('../assets/art/card.png'), couple: require('../assets/art/couple.png'),
  cup: require('../assets/art/cup.png'), donut: require('../assets/art/donut.png'), family: require('../assets/art/family.png'),
  gift: require('../assets/art/gift.png'), kid: require('../assets/art/kid.png'), party: require('../assets/art/party.png'),
  market: require('../assets/art/market.png'), museum: require('../assets/art/museum.png'), music: require('../assets/art/music.png'),
  palette: require('../assets/art/palette.png'), parents: require('../assets/art/parents.png'), bulb: require('../assets/art/bulb.png'),
  ticket: require('../assets/art/ticket.png'),
} satisfies Record<string, ImageSourcePropType>;
export type ArtName = keyof typeof ART;

export function brandArt(icon: string, title: string): ArtName {
  if (/도넛/.test(title)) return 'donut';
  if (/페이|포인트|캐시/.test(title)) return 'card';
  return ({ basket: 'basket', film: 'ticket', cafe: 'cup', calendar: 'calendar', book: 'book', sparkles: 'bulb', gift: 'gift' } as Record<string, ArtName>)[icon] ?? 'gift';
}
export function eventArt(e: { kind: string; title: string; place: string }): ArtName {
  const s = e.title + e.place;
  if (/산타|크리스마스|선물/.test(s)) return 'gift';
  if (/어린이|아기|유아|방학/.test(s)) return 'kid';
  if (/영화|상영|시네마/.test(e.kind + e.title)) return 'ticket';
  if (/콘서트|클래식|국악|공연|무용|연극|뮤지컬/.test(e.kind)) return 'music';
  if (/축제/.test(e.kind) || /빛초롱|마켓|라이트/.test(e.title)) return 'party';
  if (/도서관|책보고|북큐|독서|문학/.test(s)) return 'book';
  if (/박물관|역사|유산|고궁/.test(s)) return 'museum';
  if (/전시/.test(e.kind)) return 'palette';
  return /체험/.test(e.kind) ? 'bulb' : 'calendar';
}
