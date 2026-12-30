import AsyncStorage from '@react-native-async-storage/async-storage';
import { TOSS } from './host';
import { tossStore } from './toss';

/** 토스가 이만큼 답하지 않으면 웹의 저장소를 쓴다. */
const soon = <X>(p: Promise<X>) => Promise.race([p, new Promise<never>((_, no) => setTimeout(() => no(new Error('토스 저장소가 답하지 않음')), 1200))]);
/**
 * 찜과 설정을 두는 곳. 토스 안에서는 토스의 저장소와 웹의 저장소에 함께 적는다.
 * 웹의 저장소는 오래 열지 않으면 폰이 비울 수 있어서 토스의 것을 먼저 읽는다.
 */
export async function getKept(k: string): Promise<string | null> {
  const toss = TOSS ? tossStore() : null;
  const v = toss ? await soon(toss.getItem(k)).catch(() => null) : null;
  return v ?? AsyncStorage.getItem(k);
}
export async function keep(k: string, v: string) {
  const toss = TOSS ? tossStore() : null;
  await Promise.allSettled([AsyncStorage.setItem(k, v), ...(toss ? [soon(toss.setItem(k, v))] : [])]);
}
/** 이 휴대폰에 적어 둔 것을 모두 지운다. */
export async function forget() {
  const toss = TOSS ? tossStore() : null;
  await Promise.allSettled([AsyncStorage.clear(), ...(toss ? [soon(toss.clearItems())] : [])]);
}
