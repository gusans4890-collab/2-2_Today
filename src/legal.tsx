import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { NAME } from './logo';
import { useApp } from './state';
import { EDGE, useTheme } from './theme';
import { Big, Card, Head, Sub, T } from './ui';

export type Legal = 'privacy' | 'terms' | 'license';
/** 누구에게나 보이는 문의 주소. 콘솔의 고객문의 칸과 같게 적는다. 비어 있으면 문의 칸을 보여 주지 않는다. */
const CONTACT = '';
const SINCE = '2026년 12월 30일부터 적용해요. 바뀌면 이 화면에 먼저 알려요.';

/** 앱이 실제로 하는 일만 적는다. 밖으로 보내는 것이 늘거나 광고, 통계를 넣으면 여기부터 고친다. */
const PRIVACY: [string, string][] = [
  ['저희가 모으는 정보는 없어요', '회원 가입이 없고, 이름이나 전화번호를 묻지 않아요. 저희 서버로 보내거나 다른 곳에 넘기는 개인정보도 없어요.'],
  ['현위치', '가까운 순서와 거리, 동네 날씨를 보여 줄 때만 써요. 휴대폰이 먼저 허용할지 물어요. 위치는 이 휴대폰 안에서만 계산하고, 저장하거나 밖으로 보내지 않아요. 앱을 닫으면 사라져요.'],
  ['현위치를 끄는 방법', '허용하지 않아도 지역을 골라 모두 볼 수 있어요. 지역 고르기에서 현위치를 끄거나, 휴대폰 설정에서 위치 권한을 꺼도 돼요.'],
  ['이 휴대폰에만 저장하는 것', '찜, 받았다고 표시한 혜택, 멤버십, 고른 지역과 순서, 현위치를 쓸지 여부, 마지막으로 받은 행사 목록이에요. 지울 때까지 남아 있어요.'],
  ['목록과 사진을 받을 때', '행사 목록은 GitHub(미국)에서, 사진은 GitHub와 서울시, 한국관광공사, 문화포털에서 받아요. 이때 인터넷 연결에 필요한 IP 주소와 기기 종류가 그곳에 전달돼요. 찜이나 위치는 함께 보내지 않아요.'],
  ['다른 앱과 누리집을 열 때', '길 찾기, 예매, 공식 안내를 누르면 네이버 지도나 그 누리집이 열려요. 그곳에서는 그곳의 개인정보처리방침을 따라요.'],
  ['토스가 다루는 정보', '토스 앱에서 열면 토스가 서비스 운영에 필요한 정보를 토스의 개인정보처리방침에 따라 다뤄요.'],
];
const TERMS: [string, string][] = [
  ['어떤 앱인가요', '전국의 무료 행사와 축제, 공연, 장날을 모아 보여 주는 앱이에요. 유료 행사는 유료라고 따로 표시해요. 앱을 쓰는 데 돈이 들지 않아요.'],
  ['가기 전에 확인해 주세요', '공공 자료와 주최 측 발표를 모은 것이라 날짜나 장소, 요금이 바뀌거나 취소될 수 있어요. 가기 전에 공식 안내에서 한 번 더 확인해 주세요.'],
  ['예매와 결제', '이 앱에서는 표를 팔거나 돈을 받지 않아요. 예매와 환불은 연결된 예매처의 규정을 따라요.'],
  ['거리', '현위치에서 잰 직선 거리라서 실제로 가는 길과 달라요.'],
  ['브랜드와 사진', '소개하는 브랜드나 주최 측과 제휴한 앱이 아니에요. 포스터와 사진의 권리는 각 주최 측과 만든 분에게 있어요.'],
];

const Pairs = ({ list }: { list: [string, string][] }) => {
  const t = useTheme();
  return (
    <Card style={s.card}>
      {list.map(([head, text]) => <View key={head} style={s.pair}><T as="row" accessibilityRole="header">{head}</T><T as="small" style={{ color: t.sub }}>{text}</T></View>)}
      {!!CONTACT && <View style={s.pair}><T as="row" accessibilityRole="header">문의</T><T as="small" selectable style={{ color: t.sub }}>{`${NAME} 개인정보 담당\n${CONTACT}`}</T></View>}
      <Sub style={s.tiny}>{SINCE}</Sub>
    </Card>
  );
};

function Erase() {
  const { wipe } = useApp();
  const [sure, setSure] = useState(false);
  return (
    <View style={s.erase}>
      <Sub>{sure ? '찜과 멤버십, 고른 지역이 모두 지워지고 처음 화면으로 돌아가요. 되돌릴 수 없어요.' : '이 휴대폰에 저장한 것을 언제든 지울 수 있어요.'}</Sub>
      <Big soft text={sure ? '네, 모두 지울게요' : '저장한 것 모두 지우기'} onPress={() => (sure ? wipe() : setSure(true))} />
    </View>
  );
}

const KINDS: Record<string, string> = { MIT: 'MIT License', ISC: 'ISC License', 'BSD-3-Clause': 'BSD 3-Clause License', 'Apache-2.0': 'Apache License 2.0', OFL: 'SIL Open Font License 1.1' };
type Licenses = { items: { kind: string; by: string; names: string[] }[]; texts: Record<string, string> };
/** 가져다 쓴 프로그램과 글꼴의 저작권 표시와 사용 조건 전문. 목록은 tools/licenses.mjs가 실제로 앱에 담긴 것에서 만든다. */
function License() {
  const { items, texts }: Licenses = require('./licenses.json');
  return Object.keys(KINDS).filter((k) => texts[k]).map((k) => (
    <View key={k}>
      <Head tight text={KINDS[k]} />
      <Card style={[s.card, { gap: 12 }]}>
        {items.filter((x) => x.kind === k).map((x) => <View key={x.by}><T as="small" style={[s.tiny, { fontWeight: '600' }]}>{x.names.join(', ')}</T><Sub style={s.tiny}>{x.by}</Sub></View>)}
        {texts[k].split('\n\n').map((x, i) => <Sub key={i} style={s.tiny}>{x}</Sub>)}
      </Card>
    </View>
  ));
}

export function LegalPage({ of }: { of: Legal }) {
  return (
    <ScrollView contentContainerStyle={s.body} showsVerticalScrollIndicator={false}>
      {of === 'privacy' ? <><Pairs list={PRIVACY} /><Erase /></> : of === 'terms' ? <Pairs list={TERMS} /> : <License />}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  body: { paddingTop: 8, paddingBottom: 40 },
  card: { marginHorizontal: EDGE, padding: 18, gap: 18 },
  pair: { gap: 4 },
  tiny: { fontSize: 13, lineHeight: 19 },
  erase: { marginHorizontal: EDGE, marginTop: 20, gap: 12 },
});
