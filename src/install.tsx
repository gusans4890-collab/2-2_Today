import { useEffect, useState } from 'react';
import { Card, Head, native, Next, Row } from './ui';

type Ask = Event & { prompt: () => Promise<unknown> };
let ask: Ask | null = null;
const heard = new Set<() => void>();
// 웹에서는 홈 화면이나 바탕화면에 앱으로 설치할 수 있게 알려 준다.
if (!native && typeof document !== 'undefined' && !document.querySelector('link[rel=manifest]')) {
  const add = (tag: string, a: Record<string, string>) => { const el = document.createElement(tag); for (const k in a) el.setAttribute(k, a[k]); document.head.appendChild(el); };
  add('link', { rel: 'manifest', href: '/manifest.json' });
  add('link', { rel: 'apple-touch-icon', href: '/app-icon.png' });
  add('meta', { name: 'apple-mobile-web-app-capable', content: 'yes' });
  add('meta', { name: 'apple-mobile-web-app-title', content: '오늘의 공짜' });
  add('meta', { name: 'theme-color', content: '#17171A' });
  const tell = (e: Ask | null) => { ask = e; heard.forEach((f) => f()); };
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); tell(e as Ask); });
  window.addEventListener('appinstalled', () => tell(null));
}

/** 설치할 수 있을 때만 설정에 나오는 줄 */
export function Install() {
  const [can, setCan] = useState(!!ask);
  useEffect(() => {
    const f = () => setCan(!!ask);
    heard.add(f);
    f();
    return () => { heard.delete(f); };
  }, []);
  if (!can) return null;
  return <><Head text="앱으로 쓰기" /><Card><Row title="이 기기에 앱으로 설치" sub="주소창 없이 아이콘으로 바로 열려요" inset={20} right={<Next />} onPress={() => { const a = ask; ask = null; setCan(false); a?.prompt().catch(() => {}); }} /></Card></>;
}
