// 큰 포스터를 목록에 쓸 작은 사진으로 줄여 public/thumb에 둔다. 이미 만든 것은 다시 받지 않고, 실패하면 원래 주소를 쓴다.
import { createHash } from 'node:crypto';
import { mkdir, readdir, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';

export const thumbName = (url) => `${createHash('sha1').update(url).digest('hex').slice(0, 16)}.webp`;
export async function addThumbs(events, dir) {
  let sharp;
  try { sharp = (await import('sharp')).default; } catch { return console.error('[사진] sharp가 없어 원래 사진을 씁니다'); }
  await mkdir(dir, { recursive: true });
  const have = new Set(await readdir(dir));
  const todo = events.filter((e) => !e.by && /^https:/.test(e.img ?? ''));
  let failed = 0;
  const work = async () => {
    for (let e = todo.pop(); e; e = todo.pop()) {
      const name = thumbName(e.img);
      try {
        if (!have.has(name)) {
          const res = await fetch(e.img, { signal: AbortSignal.timeout(20000) });
          if (!res.ok) throw new Error(String(res.status));
          await writeFile(path.join(dir, name), await sharp(Buffer.from(await res.arrayBuffer())).rotate().resize(360, 446, { fit: 'cover' }).webp({ quality: 74 }).toBuffer());
          have.add(name);
        }
        e.thumb = `/thumb/${name}`;
      } catch { failed++; }
    }
  };
  await Promise.all(Array.from({ length: 6 }, work));
  // 지금 목록에 없고 보름이 넘은 사진은 지운다.
  const used = new Set(events.map((e) => e.thumb?.replace('/thumb/', '')));
  for (const f of have) if (!used.has(f) && Date.now() - (await stat(path.join(dir, f)).catch(() => ({ mtimeMs: Date.now() }))).mtimeMs > 15 * 864e5) await rm(path.join(dir, f), { force: true });
  if (failed) console.error(`[사진] 줄이지 못한 것 ${failed}장`);
}
