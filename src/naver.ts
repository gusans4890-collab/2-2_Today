// 네이버 지도 앱 URL Scheme: https://guide.ncloud-docs.com/docs/application-maps-url-scheme-vpc
// appname에는 이 앱의 번들 ID를 넣어야 한다. app.json의 값과 같아야 한다.
const APP = 'com.todayfree.app';
export type Place = { name: string; query: string; lat?: number; lon?: number };
export function naverMap({ name, query, lat, lon }: Place) {
  const q = encodeURIComponent(query);
  return {
    app: lat != null && lon != null
      ? `nmap://place?lat=${lat}&lng=${lon}&name=${encodeURIComponent(name)}&appname=${APP}`
      : `nmap://search?query=${q}&appname=${APP}`,
    web: `https://map.naver.com/p/search/${q}`,
  };
}

/** 지도에서 찾을 말. 주소가 없으면 구 이름과 장소 이름으로 찾고, 함께 적힌 다른 이름이나 층은 뺀다. */
export const mapQuery = (e: { addr?: string; gu: string; spot?: string; place: string }) => {
  if (e.addr) return e.addr;
  if (/동대문디자인플라자/.test(e.spot || e.place)) return '동대문디자인플라자';
  const name = (e.spot || e.place).split(/\s+x\s+|\s+및\s+|[,+(\[]/)[0].replace(/\s+(?:\d+|[\d~]+F|일대|전면부|북측|외벽.*|\S+과 \d+개.*)$/, '').trim();
  // 서울○○, 국립○○은 이름만으로 하나로 정해지므로 구 이름을 붙이지 않는다.
  return name.includes(e.gu) || /^(?:서울|국립)[가-힣]{3,}/.test(name) ? name : `${e.gu} ${name}`;
};
/** 온라인 행사처럼 찾아갈 곳이 하나로 정해지지 않은 것은 지도를 열지 않는다. */
export const hasPlace = (e: { place: string }) => !!e.place && !/온라인|신청기관|홈페이지|상이$|전역/.test(e.place);
