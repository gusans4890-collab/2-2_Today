import { useEffect, useRef } from 'react';
import { BackHandler } from 'react-native';
import { TOSS } from './host';
import { onTossBack } from './toss';

// 뒤로를 받을 화면들. 맨 나중에 열린 것이 먼저 닫힌다. 비어 있으면 앱을 닫는 일은 폰과 토스에 맡긴다.
type Way = { current: () => void };
const ways: Way[] = [];
const run = () => { const w = ways.at(-1); w?.current(); return !!w; };
let stop: (() => void) | null = null;
const tune = () => {
  if (ways.length && !stop) stop = TOSS ? onTossBack(run) : ((s) => () => s.remove())(BackHandler.addEventListener('hardwareBackPress', run));
  if (!ways.length && stop) { stop(); stop = null; }
};
/** on인 동안 안드로이드의 뒤로와 토스 위쪽 막대의 뒤로가 back을 부른다. */
export function useBack(on: boolean, back: () => void) {
  const way = useRef(back);
  way.current = back;
  useEffect(() => {
    if (!on) return;
    ways.push(way); tune();
    return () => { ways.splice(ways.indexOf(way), 1); tune(); };
  }, [on]);
}
