import { APP } from './host.ts';
export type Goal = { tab: 'events' | 'markets' } | { page: { kind: 'brand' | 'event' | 'market'; id: string } };
/** intoss://todayfree/event/아이디 같은 주소가 가리키는 화면 */
export function goalOf(url: string | null): Goal | null {
  const [, name, kind, id] = url?.match(/^intoss(?:-private)?:\/\/([^/?#]+)\/([a-z]+)(?:\/([^/?#]+))?/) ?? [];
  if (name !== APP) return null;
  if (kind === 'events' || kind === 'markets') return { tab: kind };
  if (!id || !(kind === 'brand' || kind === 'event' || kind === 'market')) return null;
  try { return { page: { kind, id: decodeURIComponent(id) } }; } catch { return null; }
}
export const pathOf = (p: { kind: string; id: string }) => `intoss://${APP}/${p.kind}/${encodeURIComponent(p.id)}`;
