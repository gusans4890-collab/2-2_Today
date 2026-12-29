// 공공데이터포털 인증키는 앱 폴더 밖, 이 PC의 사용자 설정 폴더에만 둔다.
// 앱 파일이나 목록(feed.json)에는 들어가지 않고, 화면이나 기록에도 찍지 않는다.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const dir = path.join(process.env.LOCALAPPDATA ?? path.join(os.homedir(), '.config'), 'TodayFree');
export const keyFile = path.join(dir, 'data-go-kr.key');
// Encoding 키를 붙여 넣어도 쓸 수 있게 풀어 둔다.
export const tidyKey = (v) => {
  const k = v.replace(/[\s"']/g, '');
  if (!k.includes('%')) return k;
  try { return decodeURIComponent(k); } catch { return k; }
};
/** GitHub에서 모을 때는 저장소의 비밀 값을 쓴다. */
export const readKey = async () => { if (process.env.DATA_GO_KR_KEY) return tidyKey(process.env.DATA_GO_KR_KEY); try { return tidyKey(await readFile(keyFile, 'utf8')); } catch { return ''; } };
export const saveKey = async (k) => {
  await mkdir(dir, { recursive: true, mode: 0o700 });
  await writeFile(keyFile, tidyKey(k), { mode: 0o600 });
};
