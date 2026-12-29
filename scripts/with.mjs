// 누구와 가기 좋은지 고른다. 대상과 나이는 자료에 적힌 대로 지키고, 커플과 부모님은 장르로 짐작한 추천이다.
export const minAge = (s) => {
  const ages = [...s.matchAll(/(?:만\s*)?(\d{1,2})\s*세\s*(?:이상|부터|~|-|관람)/g)].map((m) => +m[1]);
  if (/성인|청년|대학생|일반인|직장인|중장년|시니어|어르신|노인|청소년\s*관람\s*불가/.test(s) && !/어린이|유아|아동|초등|가족|누구나|전\s*연령/.test(s)) ages.push(19);
  if (/중학생|고등학생|중·고|중고생|청소년/.test(s) && !/어린이|유아|아동|초등|가족|누구나|전\s*연령/.test(s)) ages.push(13);
  return Math.max(0, ...ages);
};
const KID = /어린이|유아|아동|초등|키즈|아기|인형극|동화|그림책|장난감|해치와|방학\s*(?:교실|프로그램)|방학교육|캐릭터|티니핑|뽀로로|핑크퐁|아기상어|타요|카봇|브레드이발소|베베핀|포켓몬|산리오|헬로키티|리락쿠마|치이카와|짱구|도라에몽|코난|슈퍼마리오|레고|디즈니|겨울왕국|호두까기|아기돼지|백설공주|신데렐라|피노키오|피터팬|공룡|마술|버블쇼|눈썰매|썰매장|스케이트장|눈놀이|빙어|송어|산천어|어드벤처|팝업북|로봇|동물원|아쿠아/;
const NOTICE = /모집|신청자|라운드테이블|공고|정기교육|찾아가는|북큐레이션|기부|안내$|결과보고/;
const FEST = /축제|페스티벌|마켓|크리스마스|산타|빛초롱|라이트|해맞이/;

export function whoWith(e, theme = '') {
  const who = (e.who || '').replace(/(?:성인\s*)?보호자\S*/g, ' ');
  const all = `${e.title} ${who}`;
  const age = minAge(who);
  const everyone = /누구나|전\s*연령|전체|시민|제한\s*없음|남녀노소/.test(who);
  const kidTopic = KID.test(e.title) || /어린이/.test(e.place) || (KID.test(who) && !/성인/.test(who) && !/클래식|콘서트|국악|연극|독주|독창/.test(e.kind ?? '')) || /아동|가족/.test(e.kind ?? '');
  // 온라인 행사, 단체만 받는 행사는 함께 갈 곳이 아니다.
  if (/온라인|홈페이지|서울 전역|서울시내 전역|상이$/.test(e.place) || /온라인|팟캐스트/.test(e.title) || (/단체|학급/.test(who) && !/가족/.test(who)) || NOTICE.test(e.title)) return [];
  const out = [];
  const kidOk = age < 8 && !/성인|청년|독서토론|학술|아카데미/.test(all.replace(/누구나[^/]*/, ''));
  if (kidOk && kidTopic) out.push('kid');
  if (kidOk && (kidTopic || /가족/.test(all) || /가족/.test(theme) || e.kind === '축제' || FEST.test(e.title) || /과학관|식물원|박물관|한강공원/.test(e.spot))) out.push('family');
  const adult = !kidTopic && (everyone || !who || age >= 8) && !/초등|학생|노인|어르신|임신부|예술인/.test(who) && !/육아|졸업|도서관|교육|아카데미/.test(`${e.title} ${e.spot.replace(/예술교육센터/, '')}`);
  const see = /전시|콘서트|클래식|축제|공연|영화|뮤지컬|연극|무용/.test(e.kind) || FEST.test(e.title);
  if (adult && see && !/타종|박물관|과학관|기록원|기념/.test(`${e.title} ${e.spot}`)) out.push('couple');
  if (adult && !/청년/.test(all) && (/국악|클래식/.test(e.kind) || (/전시|공연|축제/.test(e.kind) && /국악|전통|전승|고궁|한옥|역사|박물관|서예|민속|한양|조선|공예|유산|불교|템플|남산골|재즈|합창/.test(`${e.title} ${e.spot}`)))) out.push('parents');
  return out;
}
