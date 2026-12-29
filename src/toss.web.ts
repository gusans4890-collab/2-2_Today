// 토스 앱이 해 주는 일. 토스 도구는 토스판을 만들 때만 담긴다. 토스 밖에서 열어도 멈추지 않는다.
import type { Shelf } from './toss';
export type { Shelf } from './toss';

const sdk = (): typeof import('@apps-in-toss/web-framework') | null => {
  // 이 모양이어야 다른 판을 만들 때 토스 도구가 통째로 빠진다.
  if (process.env.EXPO_PUBLIC_MARKET === 'toss') return require('@apps-in-toss/web-framework');
  return null;
};
const quiet = <X>(f: () => X): X | null => { try { return f(); } catch { return null; } };

export const onTossBack = (back: () => void): (() => void) => quiet(() => sdk()?.graniteEvent.addEventListener('backEvent', { onEvent: back, onError: () => {} })) ?? (() => {});
export const tossEntry = (): string | null => quiet(() => sdk()?.Environment.initialURL) || null;
export const buzz = (kind: 'select' | 'light') => { quiet(() => sdk()?.Device.triggerHaptic({ type: kind === 'select' ? 'tickWeak' : 'tap' })?.catch(() => {})); };
export const tossStore = (): Shelf | null => (typeof window !== 'undefined' && 'ReactNativeWebView' in window ? quiet(() => sdk()?.Storage) : null) ?? null;
export async function tossLocate() {
  const s = sdk();
  if (!s) return null;
  const ask = s.Device.getLocation;
  if ((await ask.getPermission()) !== 'allowed' && (await ask.openPermissionDialog()) !== 'allowed') return null;
  const { coords } = await ask({ accuracy: 3 as Parameters<typeof ask>[0]['accuracy'] });
  return { lat: coords.latitude, lon: coords.longitude };
}
export async function tossOpen(url: string) { await sdk()?.Device.openURL(url); }
export async function tossShare(title: string, path: string) {
  const s = sdk();
  if (!s) return;
  const link = await s.Share.createLink({ path });
  await s.Share.sendMessage({ message: `${title}\n${link}` });
}
