import { defineConfig } from '@apps-in-toss/web-framework/config';

// 토스에 올리는 판. npm run toss로 만든다. appName은 앱인토스 콘솔에 등록한 이름과 같아야 하고, src/host.ts의 APP도 같이 바꾼다.
export default defineConfig({
  appName: 'todayfree',
  permissions: [{ name: 'geolocation', access: 'access' }],
  navigationBar: { withBackButton: true, withHomeButton: false, withTitle: true, transparentBackground: false, theme: 'light' },
  webView: { allowsInlineMediaPlayback: true, mediaPlaybackRequiresUserAction: true, bounces: false, pullToRefreshEnabled: false, overScrollMode: 'never', allowsBackForwardNavigationGestures: false },
  webBundleDir: 'dist-toss',
});
