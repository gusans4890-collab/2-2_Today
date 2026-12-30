// 토스 앱이 해 주는 일. 토스가 없는 판에서는 아무 일도 하지 않는다. 진짜는 toss.web.ts에 있다.
export type Shelf = { getItem: (k: string) => Promise<string | null>; setItem: (k: string, v: string) => Promise<void>; clearItems: () => Promise<void> };
/** 토스 위쪽 막대의 뒤로와 안드로이드의 뒤로. 듣는 동안에는 토스가 앱을 닫지 않는다. */
export const onTossBack = (_back: () => void): (() => void) => () => {};
/** 앱을 연 주소. 토스가 아니면 null */
export const tossEntry = (): string | null => null;
export const buzz = (_kind: 'select' | 'light') => {};
/** 토스가 폰에 남겨 주는 저장소. 토스 앱 안이 아니면 null */
export const tossStore = (): Shelf | null => null;
/** 현위치. 거절하면 null */
export const tossLocate = async (): Promise<{ lat: number; lon: number } | null> => null;
export const tossOpen = async (_url: string): Promise<void> => {};
/** 토스에서 이 화면이 바로 열리는 주소와 함께 공유 창을 띄운다. */
export const tossShare = async (_title: string, _path: string): Promise<void> => {};
