import { createElement } from 'react';
import { Image } from 'react-native';
import { native } from './ui';

/** 인터넷의 사진. 웹에서는 화면 가까이 왔을 때만 받고 따로 풀어서, 목록을 넘길 때 버벅이지 않게 한다. */
export function Photo({ uri, w, h, whole, onBad }: { whole?: boolean; uri: string; w: number; h: number; onBad: () => void }) {
  if (native) return <Image source={{ uri }} onError={onBad} resizeMethod="resize" fadeDuration={120} style={{ width: w, height: h }} resizeMode={whole ? 'contain' : 'cover'} aria-hidden />;
  return createElement('img', { src: uri, alt: '', width: w, height: h, loading: 'lazy', decoding: 'async', draggable: false, referrerPolicy: 'no-referrer', onError: onBad, style: { width: w, height: h, objectFit: whole ? 'contain' : 'cover', display: 'block' } });
}
