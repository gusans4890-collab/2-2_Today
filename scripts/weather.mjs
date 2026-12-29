// 기상청 단기예보(공공데이터포털 15084084, 공공누리 1유형)에서 동네별 하늘 상태를 시간마다 한 글자로 만든다.
const API = 'https://apis.data.go.kr/1360000/VilageFcstInfoService_2.0/getVilageFcst';

/** 위도와 경도를 기상청 5km 격자로 바꾼다(기상청이 공개한 람베르트 투영식). */
export function toGrid(lat, lon) {
  const rad = Math.PI / 180, re = 6371.00877 / 5, s1 = 30 * rad, s2 = 60 * rad, olon = 126 * rad, olat = 38 * rad;
  const tan = (x) => Math.tan(Math.PI * 0.25 + x * 0.5);
  const sn = Math.log(Math.cos(s1) / Math.cos(s2)) / Math.log(tan(s2) / tan(s1));
  const sf = (tan(s1) ** sn * Math.cos(s1)) / sn;
  const ro = (re * sf) / tan(olat) ** sn, ra = (re * sf) / tan(lat * rad) ** sn;
  let th = lon * rad - olon;
  if (th > Math.PI) th -= 2 * Math.PI;
  if (th < -Math.PI) th += 2 * Math.PI;
  th *= sn;
  return [Math.floor(ra * Math.sin(th) + 43.5), Math.floor(ro - ra * Math.cos(th) + 136.5)];
}
// 강수형태가 있으면 그것이 먼저, 없으면 하늘 상태. S 맑음, C 구름 많음, O 흐림, R 비, M 비나 눈, N 눈
export const skyCode = (sky, pty) => ({ 1: 'R', 2: 'M', 3: 'N', 4: 'R' })[pty] ?? { 1: 'S', 3: 'C', 4: 'O' }[sky] ?? '?';

/** 발표는 하루 여덟 번이고 10분쯤 뒤에 나온다. 여유를 두고 가장 최근 것을 고른다. */
export function baseTime(now = new Date()) {
  const k = new Date(now.getTime() + 9 * 3600e3 - 20 * 60e3);
  const h = k.getUTCHours();
  const slot = h < 2 ? 23 : Math.floor((h - 2) / 3) * 3 + 2;
  if (h < 2) k.setUTCDate(k.getUTCDate() - 1);
  return { date: k.toISOString().slice(0, 10).replaceAll('-', ''), time: `${String(slot).padStart(2, '0')}00` };
}
export function toHours(items) {
  const by = new Map();
  for (const i of items) {
    if (i.category !== 'SKY' && i.category !== 'PTY') continue;
    const k = i.fcstDate + i.fcstTime.slice(0, 2);
    by.set(k, { ...by.get(k), [i.category]: i.fcstValue });
  }
  return Object.fromEntries([...by].map(([k, v]) => [k, skyCode(v.SKY, v.PTY)]));
}

/** areas에 sky를 붙인다. 날씨가 안 되면 아무것도 붙이지 않는다. */
export async function addWeather(key, areas) {
  const { date, time } = baseTime();
  const cells = new Map();
  for (const a of areas) {
    const [nx, ny] = toGrid(a.lat, a.lon);
    cells.set(`${nx},${ny}`, [...(cells.get(`${nx},${ny}`) ?? []), a]);
  }
  const todo = [...cells];
  let wrong = '', lost = 0;
  const work = async () => {
    // 처음부터 줄줄이 안 되면 포털에 닿지 않는 것이라 더 기다리지 않는다.
    for (let c = todo.pop(); c && !wrong && lost < 8; c = todo.pop()) {
      const [nx, ny] = c[0].split(',');
      const q = new URLSearchParams({ serviceKey: key, dataType: 'JSON', numOfRows: 330, pageNo: 1, base_date: date, base_time: time, nx, ny });
      try {
        const res = await fetch(`${API}?${q}`, { signal: AbortSignal.timeout(20000) });
        if (res.status === 401 || res.status === 403) { wrong = '단기예보 활용신청이 필요합니다'; break; }
        const r = JSON.parse(await res.text()).response;
        if (r?.header?.resultCode !== '00') continue;
        c[1].forEach((a) => { a.sky = toHours(r.body.items.item); });
        lost = 0;
      } catch { lost++; /* 이 동네만 날씨를 비워 둔다. 주소에 키가 있어 오류는 찍지 않는다. */ }
    }
  };
  await Promise.all([work(), work(), work(), work()]);
  if (wrong) throw new Error(wrong);
  if (!areas.some((a) => a.sky)) throw new Error('예보를 받지 못했습니다');
}

/** 행사와 시장 위치로 동네의 대표 지점을 만든다. */
export function toAreas(list) {
  const by = new Map();
  for (const x of list) {
    const gu = x.gu ?? x.city;
    if (!x.sido || !gu || x.lat == null) continue;
    const k = `${x.sido} ${gu}`;
    by.set(k, [...(by.get(k) ?? []), x]);
  }
  const mid = (v) => v.sort((a, b) => a - b)[Math.floor(v.length / 2)];
  return [...by].map(([k, v]) => ({ sido: k.split(' ')[0], name: k.split(' ')[1], lat: mid(v.map((x) => x.lat)), lon: mid(v.map((x) => x.lon)) }));
}
