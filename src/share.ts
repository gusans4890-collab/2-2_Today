import { Share } from 'react-native';
import type { Feed } from './feed';
import { mapQuery, naverMap } from './naver';
import type { Page } from './state';
import { native } from './ui';

export type Shared = { title: string; url: string };
/** 상세 화면에서 친구에게 보낼 제목과 주소. 앱 주소가 아니라 공식 페이지나 지도 주소를 보낸다. */
export function shareOf(p: Page, feed: Feed): Shared | null {
  if (p.kind === 'brand') {
    const b = feed.brands.find((x) => x.id === p.id);
    return b ? { title: `${b.brand} ${b.title}`, url: b.link } : null;
  }
  if (p.kind === 'event') {
    const e = feed.events.find((x) => x.id === p.id) ?? feed.festivals.find((x) => x.id === p.id);
    return e ? { title: e.name, url: e.link || naverMap({ name: e.spot || e.place, query: mapQuery(e) }).web } : null;
  }
  if (p.kind === 'market') {
    const m = feed.markets.find((x) => x.id === p.id);
    return m ? { title: m.name, url: naverMap({ name: m.name, query: m.addr }).web } : null;
  }
  return null;
}
export async function share({ title, url }: Shared, say: (text: string) => void) {
  const message = `${title}\n${url}`;
  try {
    if (native) { await Share.share({ message }); return; }
    if (navigator.share) { await navigator.share({ title, text: title, url }); return; }
    await navigator.clipboard.writeText(message);
    say('주소를 복사했어요');
  } catch (e) {
    if ((e as Error)?.name !== 'AbortError') say('지금은 공유할 수 없어요');
  }
}
