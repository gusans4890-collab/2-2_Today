// 공공데이터에는 몇 달 전에 등록된 계획이 그대로 남아 있어 날짜가 바뀌거나 취소된 것이 섞인다.
// data/checked.json에는 공식 페이지나 최근 보도로 직접 확인한 것만 적는다. 거기에 없으면 확인되지 않은 것으로 다룬다.
export function applyChecked(list, known) {
  return list.flatMap((e) => {
    const k = known[e.title];
    // 이름이 해마다 같을 수 있어, 확인한 날에서 100일 안에 열리는 것만 같은 행사로 본다.
    if (!k || Math.abs(Date.parse(e.starts) - Date.parse(k.checked)) > 100 * 864e5) return [{ ...e, sure: false }];
    const { cancelled, ...rest } = k;
    return cancelled ? [] : [{ ...e, ...rest, sure: true }];
  });
}
/** 홈페이지도 문의처도 없으면 진짜인지 확인할 길이 없으므로 싣지 않는다. */
export const canAsk = (e) => !!e.link || !!e.phone;
