import { Share } from 'react-native';
import type { Feed } from './feed';
import { pathOf } from './goal';
import { TOSS } from './host';
import { mapQuery, naverMap } from './naver';
import type { Page } from './state';
import { tossShare } from './toss';
import { native } from './ui';

export type Shared = { title: string; url: string; /** 토스에서 이 화면을 여는 주소 */ path: string };
/** 상세 화면에서 친구에게 보낼 제목과 주소. 토스에서는 이 화면이 열리는 주소, 밖에서는 공식 페이지나 지도 주소를 보낸다. */
export function shareOf(p: Page, feed: Feed): Shared | null {
  if (p.kind === 'brand') {
    const b = feed.brands.find((x) => x.id === p.id);
    return b ? { title: `${b.brand} ${b.title}`, url: b.link, path: pathOf(p) } : null;
  }
  if (p.kind === 'event') {
    const e = feed.events.find((x) => x.id === p.id) ?? feed.festivals.find((x) => x.id === p.id);
    return e ? { title: e.name, url: e.link || naverMap({ name: e.spot || e.place, query: mapQuery(e) }).web, path: pathOf(p) } : null;
  }
  if (p.kind === 'market') {
    const m = feed.markets.find((x) => x.id === p.id);
    return m ? { title: m.name, url: naverMap({ name: m.name, query: m.addr }).web, path: pathOf(p) } : null;
  }
  return null;
}
export async function share({ title, url, path }: Shared, say: (text: string) => void) {
  const message = `${title}\n${url}`;
  try {
    if (TOSS) { await tossShare(title, path); return; }
    if (native) { await Share.share({ message }); return; }
    if (navigator.share) { await navigator.share({ title, text: title, url }); return; }
    await navigator.clipboard.writeText(message);
    say('주소를 복사했어요');
  } catch (e) {
    if ((e as Error)?.name !== 'AbortError') say('지금은 공유할 수 없어요');
  }
}
