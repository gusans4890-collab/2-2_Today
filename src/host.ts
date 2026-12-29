/** 앱인토스판인지. 토스판: npm run toss */
export const TOSS = process.env.EXPO_PUBLIC_MARKET === 'toss';
/** 앱인토스 콘솔에 등록할 이름. apps-in-toss.config.ts의 appName과 같아야 한다. */
export const APP = 'todayfree';
/** 토스는 밝은 화면만 받는다. 검은 화면을 되살리려면 true로 바꾼다. */
export const DARK = false;
