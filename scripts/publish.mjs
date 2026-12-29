// 새로 모은 목록을 올려도 되는지 살피고, 앱이 받아 갈 파일만 한 폴더에 모은다. 이상하면 올리지 않아 어제 목록이 그대로 남는다.
import { cp, mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { tidyKey } from './key.mjs';

export const count = (f) => (f?.events?.length ?? 0) + (f?.festivals?.length ?? 0);
/** 올리면 안 되는 까닭. 괜찮으면 빈 글이다. */
export function wrong(feed, last, key = '') {
  const text = JSON.stringify(feed);
  const k = tidyKey(key);
  if (k && [k, encodeURIComponent(k), key.trim()].some((x) => text.includes(x))) return '목록에 인증키가 들어 있습니다';
  if (/serviceKey=/i.test(text)) return '목록에 인증키를 붙인 주소가 들어 있습니다';
  if (count(feed) < 50 || (feed.markets?.length ?? 0) < 100) return `목록이 너무 짧습니다(행사 ${count(feed)}, 시장 ${feed.markets?.length ?? 0})`;
  if (count(feed) < count(last) * 0.5) return `목록이 갑자기 줄었습니다(${count(last)} -> ${count(feed)})`;
  return '';
}

/** 이번에 날씨를 못 받았으면 지난번 예보를 이어 쓴다. 예보는 사흘 치라 몇 시간 지난 것도 맞는다. */
export function keepSky(feed, last) {
  if (feed.areas.some((a) => a.sky)) return feed;
  const old = new Map((last?.areas ?? []).map((a) => [`${a.sido} ${a.name}`, a.sky]));
  return { ...feed, areas: feed.areas.map((a) => { const sky = old.get(`${a.sido} ${a.name}`); return sky ? { ...a, sky } : a; }) };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), out = path.resolve(process.argv[2] ?? 'out');
  let feed = JSON.parse(await readFile(path.join(root, 'public/feed.json'), 'utf8'));
  const last = await fetch(process.env.LAST ?? '').then((r) => (r.ok ? r.json() : null)).catch(() => null);
  feed = keepSky(feed, last);
  const why = wrong(feed, last, process.env.DATA_GO_KR_KEY);
  if (why) { console.error('[올리지 않음]', why); process.exit(1); }
  await mkdir(path.join(out, 'thumb'), { recursive: true });
  await writeFile(path.join(out, 'feed.json'), JSON.stringify(feed));
  const used = new Set([...feed.events, ...feed.festivals].map((e) => e.thumb).filter((x) => x?.startsWith('/thumb/')).map((x) => x.slice(7)));
  const have = await readdir(path.join(root, 'public/thumb')).catch(() => []);
  for (const f of have) if (used.has(f)) await cp(path.join(root, 'public/thumb', f), path.join(out, 'thumb', f));
  await cp(path.join(root, 'public/place'), path.join(out, 'place'), { recursive: true });
  const by = {};
  for (const e of [...feed.events, ...feed.festivals]) { const k = e.id.split('-')[0]; by[k] = (by[k] ?? 0) + 1; }
  console.log(`[올릴 것] 행사와 축제 ${count(feed)}건(${Object.entries(by).map(([k, n]) => `${k} ${n}`).join(', ')}), 시장 ${feed.markets.length}곳, 작은 사진 ${used.size}장, 날씨 ${feed.areas.filter((a) => a.sky).length}곳`);
  if (!process.env.DATA_GO_KR_KEY) console.log('::warning::인증키(DATA_GO_KR_KEY)가 없어 전국 행사와 날씨가 빠졌습니다');
  else for (const [k, name] of [['kcisa', '전국 행사'], ['kto', '한국관광공사 축제']]) if (!by[k]) console.log(`::warning::${name}가 한 건도 들어오지 않았습니다`);
}
