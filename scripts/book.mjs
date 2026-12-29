// 예매하는 창의 주소를 고른다. 바로 예매하는 곳이면 now, 주최한 곳의 공연 안내면 page.
const TICKET = /nol\.yanolja\.com\/ticket\/products|tickets?\.interpark\.com|ticket\.yes24\.com|ticketlink\.co\.kr\/product|ticket\.melon\.com\/performance|booking\.naver\.com|performTicket\.do|onoffmix\.com\/event|yeyak\.seoul\.go\.kr/;
export function booking(url = '') {
  let u;
  try { u = new URL(url); } catch { return {}; }
  if (!/^https?:$/.test(u.protocol)) return {};
  u.searchParams.delete('_csrf');
  if (u.hash === '#none') u.hash = '';
  if (TICKET.test(u.href)) return { book: u.href, bookAt: 'now' };
  // 첫 화면이나 목록, 소셜 계정으로는 그 공연을 찾기 어렵다.
  if (u.pathname.length < 2 && !u.search || /\/index\.(?:do|html)$/.test(u.pathname) && !u.search || /\/main\/view$|\/list$|instagram|facebook|youtube|blog\.naver|culture\.(?:seoul\.)?go\.kr/.test(u.host + u.pathname)) return {};
  return { book: u.href, bookAt: 'page' };
}
