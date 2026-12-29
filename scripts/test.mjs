import assert from 'node:assert/strict';
import { mkdtemp } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { marketOn, nextMarketDays } from '../src/market.ts';
import { order } from '../src/order.ts';
import { goalOf, pathOf } from '../src/goal.ts';
import { nextWednesday } from '../src/culture-day.ts';
import { placeWord, toTour } from './tour.mjs';
import { cost } from './cost.mjs';
import { findMarkets } from '../src/search.ts';
import { hasPlace, mapQuery, naverMap } from '../src/naver.ts';
import { marketDays, sidoOf, toFestival, toMarket, toShow } from './public-data.mjs';
import { isFree, parseItems, toCulture, listAll, culture } from './culture.mjs';
import { tidyKey } from './key.mjs';
import { baseTime, skyCode, toAreas, toGrid, toHours } from './weather.mjs';
import { whoWith } from './with.mjs';
import { applyChecked, canAsk } from './checked.mjs';
import { closedDays, parseRows, point, reallyFree, seoulDate, shortName, shortPlace } from './collect.mjs';
assert.deepEqual(closedDays('10:00~18:00 (일·월·공휴일 휴관)'), [0, 1]);
assert.deepEqual(closedDays('화-목 10:00~20:00 / 금 10:00~21:00 *상세 시간은 홈페이지 참고'), []); // 요일이 다 적혀 있지 않다
assert.deepEqual(closedDays('주중 9:00~18:00 / 주말 9:00~17:00'), []);
assert.deepEqual(closedDays('9:30~17:30 매주 월요일 휴관'), [1]);
assert.deepEqual(closedDays('화-일 11:00~22:00 (월요일, 공휴일 휴관)'), [1]);
assert.deepEqual(closedDays('화-토 11:00~19:00'), [0, 1]);
assert.deepEqual(closedDays('화-금 10:00~20:00 / 토·일 10:00~18:00'), [1]);
assert.deepEqual(closedDays('화-목 10:00~19:00 금-토 10:00~20:00'), [0, 1]);
assert.deepEqual(closedDays('매주 수요일 17:00~18:00 / 18:00~19:00'), [0, 1, 2, 4, 5, 6]);
assert.deepEqual(closedDays('월-금,일 9:30~17:30 (입장 마감 17:00) 토 9:30~21:00'), []);
assert.deepEqual(closedDays('월-금 10:00~17:00 / 주말, 공휴일 휴관'), [0, 6]);
assert.deepEqual(closedDays('매일 18:00~23:00'), []);
assert.deepEqual(closedDays('09:00 ~ 18:00 (화요일 휴관)'), [2]);
assert.deepEqual(closedDays('13:00~19:00 (매주 일-월 휴관)'), [0, 1]);
assert.deepEqual(closedDays('10:00~18:00'), []);
assert.deepEqual(closedDays('화-일요일 10:00~17:00 ※ 월요일, 1월 1일, 설날과 추석 당일 휴관'), [1]);
assert.deepEqual(closedDays('화 - 일 10:00~18:00 ※월요일 휴관, 금요일 21:00 까지 야간개관'), [1]);
assert.deepEqual(closedDays('18:00~22:00 / 금·토 12.24.(목)은 23시까지 연장운영'), []);
assert.deepEqual(closedDays('화-일요일 9:00~18:00 *17:30 입장마감 / 휴관일: 월요일, 1월 1일'), [1]);
assert.equal(reallyFree({ IS_FREE: '무료', USE_FEE: '재료비 5,000원' }), false);
assert.equal(reallyFree({ IS_FREE: '무료', USE_FEE: 'null' }), true);
assert.equal(reallyFree({ IS_FREE: '유료', USE_FEE: '' }), false);
assert.equal(parseRows('{result:"ok",list:[{TITLE:"가, 나:\\"다\\"",IS_FREE:"무료"},]}')[0].TITLE, '가, 나:"다"');
assert.equal(seoulDate(new Date('2026-12-23T15:30:00Z')), '2026-12-24');
assert.deepEqual(point({ LAT: '126.97', LOT: '37.57' }), { lat: 37.57, lon: 126.97 });
assert.deepEqual(point({ LAT: 'null', LOT: '' }), {});
assert.equal(shortName('[한성백제박물관] 2026 선사고대기획전 개막 특별 공연'), '2026 선사고대기획전 개막 특별 공연');
assert.equal(shortName('[구립증산도서관] 온라인 북큐레이션 [어른이를 위한 그림책] 12월 : 지금, 행복한가요? 함께 읽어요'), '어른이를 위한 그림책');
assert.equal(shortName('한국 근현대 미술거장 특별전 [100년의 울림]'), '한국 근현대 미술거장 특별전 [100년의 울림]');
assert.equal(shortName('[서울시립 미술아카이브] [오윤]'), '오윤');
assert.equal(shortPlace('상설전시실 2존 내 기획전시실 앞', '[한성백제박물관] 공연'), '한성백제박물관');
assert.equal(shortPlace('서울새활용플라자 1층 새활용하우스', '[서울디자인재단] 전시'), '서울새활용플라자');
assert.equal(shortPlace('동대문디자인플라자(DDP) 뮤지엄 3층 갤러리', '[서울시립과학관] 특별전'), '동대문디자인플라자 뮤지엄');
assert.equal(shortPlace('화~일 10:00~22:00', '[서울문화예술교육센터 은평] 전시'), '서울문화예술교육센터 은평');
assert.equal(shortPlace('DDP 어울림광장, 팔거리', 'DDP 버스킹'), 'DDP 어울림광장');
assert.deepEqual(marketDays('4일+9일'), [4, 9]);
assert.deepEqual(marketDays('5일+10일'), [5, 10]);
assert.deepEqual(marketDays('매일'), []);
assert.equal(sidoOf('전남광주통합특별시 화순군 능주면'), '전남광주');
assert.equal(sidoOf('경상남도 밀양시'), '경남');
const jang = { MRKT_NM: '덕하시장(덕하공설시장)', MRKT_TYPE: '상설장+5일장', MRKT_ESTBL_CYCLE: '2일+7일', RDNMADR: '울산광역시 울주군 청량읍 1', LATITUDE: '0', LONGITUDE: '0' };
assert.equal(toMarket(jang).name, '덕하시장');
assert.equal(toMarket(jang).lat, undefined);
assert.equal(toMarket({ ...jang, MRKT_ESTBL_CYCLE: '매일' }), null);
assert.equal(toFestival({ FSTVL_NM: '일년 내내', FSTVL_START_DATE: '2026-01-01', FSTVL_END_DATE: '2026-12-31' }), null);
assert.equal(toShow({ EVENT_NM: '공연', CHRGE_INFO: '유료', EVENT_START_DATE: '2026-01-01', EVENT_END_DATE: '2026-12-26' }), null);
const [it] = parseItems('<items><item><seq>9</seq><title><![CDATA[[부산] 가 &amp; 나]]></title><startDate>20261220</startDate><endDate>20261231</endDate><price>전석 무료</price><area>부산</area><placeAddr>부산광역시 중구 1</placeAddr><gpsX>129.03</gpsX><gpsY>35.1</gpsY></item></items>');
{ // 한 이름만 통하는 서버에서도 모든 쪽을 읽는다
  const all = Array.from({ length: 35 }, (_, i) => i);
  const ask = async (p) => { const n = +(p.pageNo ?? 1); return `<totalCount>35</totalCount>${all.slice((n - 1) * 10, n * 10).map((i) => `<item><seq>${i}</seq></item>`).join('')}`; };
  assert.equal((await listAll(ask)).size, 35);
}
assert.deepEqual([toCulture(it).name, toCulture(it).sido, toCulture(it).gu, toCulture(it).ends, toCulture(it).lat], ['가 & 나', '부산', '중구', '2026-12-31', 35.1]);
assert.equal(isFree('성인 무료, 재료비 5,000원'), false);
assert.equal(isFree(''), false);
assert.equal(tidyKey(' ab%2Fc%3D%3D\r\n'), 'ab/c==');
// 날씨
assert.deepEqual(toGrid(37.5665, 126.978), [60, 127]);
assert.deepEqual(toGrid(35.1796, 129.0756), [98, 76]);
assert.deepEqual([skyCode('1', '0'), skyCode('1', '3'), skyCode('4', '0')], ['S', 'N', 'O']);
assert.deepEqual(baseTime(new Date('2026-12-22T16:30:00Z')), { date: '20261222', time: '2300' });
assert.deepEqual(baseTime(new Date('2026-12-23T03:00:00Z')), { date: '20261223', time: '1100' });
assert.deepEqual(toHours([{ category: 'SKY', fcstDate: '20261223', fcstTime: '1200', fcstValue: '1' }, { category: 'PTY', fcstDate: '20261223', fcstTime: '1200', fcstValue: '0' }]), { 2026122312: 'S' });
assert.equal(toAreas([{ sido: '서울', gu: '중구', lat: 1, lon: 2 }, { sido: '서울', city: '중구', lat: 3, lon: 4 }]).length, 1);
// 누구와
const ev = (o) => whoWith({ title: '', who: '누구나', place: '', spot: '', kind: '전시/미술', ...o });
assert.ok(!ev({ title: '한강 나이트 사우나', who: '만 14세 이상', kind: '축제' }).includes('kid'));
assert.ok(!ev({ title: '어린이 이해하기', who: '성인' }).includes('kid'));
assert.ok(ev({ title: '나무의 비밀', who: '성인 보호자를 동반한 연나이 3~9세 어린이' }).includes('kid'));
assert.deepEqual(ev({ title: '온라인 전시', place: '온라인' }), []);
assert.ok(ev({ title: '개인전' }).includes('couple'));
// 장날 계산
assert.equal(marketOn([5, 10], '2026-12-30'), 'yes');
assert.equal(marketOn([5, 10], '2026-12-31'), 'no');
assert.equal(marketOn([1, 6], '2026-12-31'), 'maybe');
assert.equal(marketOn([4], '2026-12-24'), 'yes');
assert.equal(marketOn([4], '2026-12-29'), 'no');
assert.deepEqual(nextMarketDays([1, 6], '2026-12-27', 2), ['2027-01-01', '2027-01-06']);
assert.deepEqual(nextMarketDays([5, 10], '2027-02-26', 2), ['2027-03-05', '2027-03-10']);
assert.deepEqual(nextMarketDays([3, 8], '2026-12-23', 1), ['2026-12-23']);
// 네이버 지도 주소
{ // 확인한 축제만 날짜를 믿는다
  const f = (title) => ({ title, starts: '2026-12-31', link: 'x' });
  const known = { 가: { checked: '2026-12-23', starts: '2026-12-30' }, 나: { checked: '2026-12-23', cancelled: true }, 라: { checked: '2025-12-23' } };
  assert.deepEqual(applyChecked(['가', '나', '다', '라'].map(f), known).map((e) => [e.title, e.sure, e.starts]), [['가', true, '2026-12-30'], ['다', false, '2026-12-31'], ['라', false, '2026-12-31']]);
  assert.ok(canAsk({ phone: '02' }) && !canAsk({ link: '', phone: '' }));
}
{ // 전국 행사: 포털이 거절하면 쉬었다가 다시 묻고, 연결이 끊기면 받아 둔 것을 쓴다
  const file = path.join(await mkdtemp(path.join(os.tmpdir(), 'today-')), 'cache.json');
  const real = globalThis.fetch;
  const item = (n) => `<item><seq>${n}</seq><title>행사${n}</title><price>무료</price><startDate>20261201</startDate><endDate>20270101</endDate><placeAddr>부산광역시 중구 1</placeAddr></item>`;
  let busy = 2;
  const waits = [];
  globalThis.fetch = async (u) => {
    if (String(u).includes('period2')) return new Response(`<resultCode>00</resultCode><totalCount>3</totalCount>${[1, 2, 3].map(item).join('')}`);
    return busy-- > 0 ? new Response('', { status: 429 }) : new Response(`<resultCode>00</resultCode>${item(new URL(u).searchParams.get('seq'))}`);
  };
  const get = (o) => culture('k', file, '2026-12-29', '2027-01-12', { wait: async (ms) => { waits.push(ms); }, ...o });
  assert.equal((await get({ most: 0 })).length, 0);
  assert.equal((await get()).length, 3);
  assert.deepEqual(waits.filter((x) => x >= 15000), [15000, 30000]);
  globalThis.fetch = async () => new Response('', { status: 401 });
  assert.equal((await get()).length, 3);
  globalThis.fetch = real;
}
{ // 시장 찾기
  const l = [['모란민속5일장', '경기', '성남시'], ['화천전통시장', '강원', '화천군'], ['장흥토요시장', '전남광주', '장흥군'], ['성남중앙시장', '경기', '성남시']].map(([name, sido, city]) => ({ id: name, name, sido, city, addr: `${sido} ${city} 1` }));
  const f = (x) => findMarkets(l, x).map((m) => m.name);
  for (const x of ['모란', '모란장', '모란시장', '모란 오일장', 'ㅁㄹ']) assert.equal(f(x)[0], '모란민속5일장', x);
  assert.deepEqual(f('성남'), ['성남중앙시장', '모란민속5일장']);
  assert.deepEqual(f('경기 모란'), ['모란민속5일장']);
  assert.deepEqual(f('장흥'), ['장흥토요시장']);
  assert.deepEqual([f('없는곳'), f(' ')], [[], []]);
}
{ // 정렬
  const l = [{ id: 'a', sido: '서울', gu: '중구', lat: 37.5, lon: 127, added: '2026-12-01' }, { id: 'b', sido: '서울', gu: '강동구', lat: 37.6, lon: 127.2, added: '2026-12-20' }, { id: 'c', sido: '부산', gu: '중구', lat: 35.1, lon: 129, added: '2026-12-10', sure: false }];
  const ids = (s) => order(l, { here: null, region: '', gu: '', sort: 'end', areas: [{ sido: '서울', name: '강동구', lat: 37.6, lon: 127.2 }], ...s }).map((x) => x.id).join('');
  assert.equal(ids({}), 'abc');
  assert.equal(ids({ sort: 'new' }), 'bac'); // 날짜를 확인하지 못한 것은 늘 맨 뒤
  assert.equal(ids({ sort: 'near', here: { lat: 37.61, lon: 127.21 } }), 'bac');
  assert.equal(ids({ sort: 'near', region: '서울', gu: '' }), 'ba');
}
assert.equal(naverMap({ name: '조종시장', query: '경기도 가평군', lat: 37.8, lon: 127.3 }).app,
  'nmap://place?lat=37.8&lng=127.3&name=%EC%A1%B0%EC%A2%85%EC%8B%9C%EC%9E%A5&appname=com.todayfree.app');
assert.ok(naverMap({ name: '가', query: '나 다' }).app.startsWith('nmap://search?query=%EB%82%98%20%EB%8B%A4&'));
assert.equal(mapQuery({ gu: '중구', spot: '서울영화센터 x 럭키비디오스토어', place: '' }), '서울영화센터');
assert.equal(mapQuery({ gu: '종로구', place: '상촌재' }), '종로구 상촌재');
assert.equal(mapQuery({ gu: '강남구', place: '서울시 강남구 가로수길 70-3' }), '서울시 강남구 가로수길 70-3');
assert.equal(mapQuery({ gu: '파주시', addr: '경기도 파주시 경의로 1151', place: '운정호수공원' }), '경기도 파주시 경의로 1151');
assert.ok(hasPlace({ place: '상촌재' }) && !hasPlace({ place: '온라인 접수' }) && !hasPlace({ place: '공연별 상이' }));
assert.equal(naverMap({ name: '가', query: 'a/b?' }).web, 'https://map.naver.com/p/search/a%2Fb%3F');
{ // 한국관광공사
  const r = { contentid: '1', title: '횡성한우축제', addr1: '강원특별자치도 횡성군 횡성읍', eventstartdate: '20271001', eventenddate: '20271005', firstimage: 'http://tong.visitkorea.or.kr/a.jpg', mapx: '127.98', mapy: '37.49' };
  const e = toTour(r, { usetimefestival: '입장료 무료<br>체험 일부 유료 10,000원', eventplace: '섬강둔치 일원' });
  assert.deepEqual([e.sido, e.gu, e.starts, e.img, e.cost, e.lat], ['강원', '횡성군', '2027-10-01', 'https://tong.visitkorea.or.kr/a.jpg', '입장 무료', 37.49]);
  assert.equal(toTour(r).cost, '요금 확인');
  assert.equal(placeWord({ spot: '마포아트센터 대극장' }), '마포아트센터');
  assert.equal(placeWord({ spot: '온라인' }), '');
}
{ // 요금
  assert.deepEqual(cost('', true), { free: true, cost: '무료' });
  assert.equal(cost('R석 70,000원 S석 55,000원', false).cost, '55,000원부터');
  assert.equal(cost('전석3만원 (성동구민 1만5천원)', false).cost, '30,000원');
  assert.equal(cost('전석 50,000원 학생, 장애인 할인 30%', false).cost, '50,000원');
  assert.equal(cost('관람료 선택제 1천원 3천원', false).cost, '1,000원부터');
  assert.equal(cost('', false).cost, '요금 확인');
  assert.ok(ev({ title: '프린세스 캐치! 티니핑 뮤지컬', kind: '뮤지컬/오페라' }).includes('kid'));
}
{ // 토스에서 공유한 주소
  assert.deepEqual(goalOf('intoss://todayfree/event/pick-1?x=1'), { page: { kind: 'event', id: 'pick-1' } });
  assert.deepEqual(goalOf(pathOf({ kind: 'market', id: 'jang-모란 장/1' })), { page: { kind: 'market', id: 'jang-모란 장/1' } });
  assert.equal(goalOf('intoss://other/event/1'), null);
}
{ // 문화가 있는 날
  assert.deepEqual(nextWednesday('2026-12-29'), { date: '2026-12-30', movie: true });
  assert.deepEqual(nextWednesday('2027-01-06'), { date: '2027-01-06', movie: false });
  assert.equal(nextWednesday('2027-01-07').movie, true);
}
{
  const { booking } = await import('./book.mjs');
  assert.deepEqual(booking('https://nol.yanolja.com/ticket/products/26016385'), { book: 'https://nol.yanolja.com/ticket/products/26016385', bookAt: 'now' });
  assert.equal(booking('https://www.sdfac.or.kr/kor/plan_view.do?p_idx=1&_csrf=abc').book, 'https://www.sdfac.or.kr/kor/plan_view.do?p_idx=1');
  assert.equal(booking('https://www.gdfac.or.kr/product/ko/performance/258550').bookAt, 'page');
  for (const x of ['', '-', 'https://www.instagram.com/amdaco/', 'https://www.seoulphil.or.kr/perf/list', 'https://a.kr/', 'javascript:alert(1)']) assert.deepEqual(booking(x), {});
}
{
  const { cost } = await import('./cost.mjs');
  assert.equal(cost('3,000~5,000원').cost, '3,000원부터');
  assert.equal(cost('12만원').cost, '120,000원');
  for (const x of ['', '홈페이지 참고', '상이']) assert.equal(cost(x).cost, '요금 확인');
  assert.equal(cost('유료').cost, '유료');
}
{
  const { fixKnown } = await import('./checked.mjs');
  const k = { '2026년 제8회 가나 축제': { checked: '2026-12-23', name: '가나 정원', fee: '무료' }, '다 축제': { checked: '2026-12-23', cancelled: true } };
  const l = fixKnown(['가나 축제', '다 축제', '라 축제'].map((title) => ({ title, name: title, starts: '2026-12-01', sure: true })), k);
  assert.deepEqual(l.map((e) => [e.name, e.sure]), [['가나 정원', true], ['라 축제', true]]);
}
{
  const { yearEnd } = await import('../src/when.ts');
  assert.deepEqual(['2026-12-29', '2027-01-01', '2027-01-02', '2027-11-30', '2027-12-01'].map(yearEnd), ['2027-01-01', '2027-01-01', '', '', '2028-01-01']);
}
{
  const { prices, cost } = await import('./cost.mjs');
  assert.deepEqual([prices('3만 5천원'), prices('4만 4천원, 5만원'), prices('3만5,000원'), prices('3만~5만원'), prices('10,000~20,000원'), prices('5천원'), prices('R석 55,000원 / S석 4만원')], [[35000], [44000, 50000], [35000], [30000, 50000], [10000, 20000], [5000], [55000, 40000]]);
  assert.equal(cost('전석 5만 5천 원').cost, '55,000원');
  const { plain } = await import('./culture.mjs');
  assert.deepEqual(['뮤지컬 &amp;lt;불편한 편의점&amp;gt;', '가&amp;lt;br/&amp;gt;나', 'A &amp;amp;times; B', 'M&uuml;ller &#8211; x', '&lt;LOVE&gt;'].map(plain), ['뮤지컬 〈불편한 편의점〉', '가 나', 'A × B', 'Müller – x', '〈LOVE〉']);
  const { twins } = await import('./twin.mjs');
  const e = (title, starts, ends, lat = 37.5, lon = 127) => ({ title, starts, ends, lat, lon, sido: '서울' });
  assert(twins(e('서울컨템포콰이어 제10회 정기연주회', '2026-12-29', '2026-12-29'), e('제10회 서울컨템포콰이어 정기연주회', '2026-12-29', '2026-12-29')));
  assert(twins(e('[강남문화재단] 강남심포니오케스트라 제121회 정기연주회 [2027 신년음악회]', '2027-01-20', '2027-01-20'), e('강남심포니 신년음악회', '2027-01-20', '2027-01-20')));
  const sam = { place: '삼청각 일화당' };
  assert(twins({ ...e('[삼청각] 수요 상설 공연 [삼청일화예술단]', '2026-02-25', '2026-12-30'), ...sam }, { ...e('삼청각 수요상설공연, 三淸: 삼청', '2026-02-25', '2026-12-30'), ...sam }));
  assert(!twins(e('마포문화재단 신년음악회', '2027-01-20', '2027-01-20'), e('강남심포니 신년음악회', '2027-01-20', '2027-01-20')));
  assert(!twins(e('2026 서울라이트 광화문', '2026-12-11', '2027-01-10'), e('서울라이트 DDP 겨울', '2026-12-17', '2026-12-31', 37.567, 127.09)));
}
{
  const { wrong, keepSky } = await import('./publish.mjs');
  const area = (sky) => ({ sido: '서울', name: '중구', ...(sky ? { sky } : {}) });
  assert.deepEqual(keepSky({ areas: [area()] }, { areas: [area({ a: 'S' })] }).areas[0].sky, { a: 'S' });
  assert.deepEqual(keepSky({ areas: [area({ b: 'R' })] }, { areas: [area({ a: 'S' })] }).areas[0].sky, { b: 'R' });
  assert.equal(keepSky({ areas: [area()] }, null).areas[0].sky, undefined);
  const feed = (n, more = {}) => ({ events: Array.from({ length: n }, (_, i) => ({ id: `seoul-${i}` })), festivals: [], markets: Array(300).fill({}), ...more });
  assert.equal(wrong(feed(200), null), '');
  assert.equal(wrong(feed(200), feed(300), 'ab+c/d=='), '');
  assert(wrong(feed(10), null) && wrong(feed(100), feed(700)) && wrong(feed(200, { markets: [] }), null));
  assert(wrong(feed(200, { source: 'x ab+c/d==' }), null, 'ab+c/d==') && wrong(feed(200, { source: 'ab%2Bc%2Fd%3D%3D' }), null, 'ab+c/d=='));
}
console.log('통과');
