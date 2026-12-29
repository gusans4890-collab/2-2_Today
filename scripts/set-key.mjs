// "인증키 넣기.bat"이 부르는 프로그램. 붙여 넣은 키는 별표로만 보이고 이 PC에만 저장된다.
import { call } from './culture.mjs';
import { saveKey, tidyKey } from './key.mjs';
import { existsSync } from 'node:fs';
import { collect, seoulDate } from './collect.mjs';

function askHidden(text) {
  return new Promise((done, stop) => {
    const { stdin, stdout } = process;
    if (!stdin.isTTY) return stop(new Error('창을 직접 열어 주세요'));
    stdout.write(text);
    let v = '';
    stdin.setRawMode(true); stdin.setEncoding('utf8'); stdin.resume();
    const on = (s) => {
      for (const c of s.replace(/\x1b\[20[01]~/g, '')) {
        if (c === '\u0003') { stdin.setRawMode(false); process.exit(1); }
        if (c === '\r' || c === '\n') {
          if (!v) continue;
          stdin.setRawMode(false); stdin.pause(); stdin.off('data', on); stdout.write('\n');
          return done(v);
        }
        if (c === '\b' || c === '\x7f') { if (v) { v = v.slice(0, -1); stdout.write('\b \b'); } } else if (c > ' ') { v += c; stdout.write('*'); }
      }
    };
    stdin.on('data', on);
  });
}

console.log('\n오늘은 어디로: 공공데이터포털 인증키 넣기\n');
console.log('인증키를 복사한 뒤 이 창에서 마우스 오른쪽 버튼을 누르면 붙여집니다. 글자는 *로만 보입니다.\n');
const key = tidyKey(await askHidden('인증키를 붙이고 Enter: '));
if (key.length < 20) { console.log('\n키가 너무 짧습니다. 저장하지 않았습니다. 다시 열어 주세요.'); process.exit(1); }
const day = seoulDate().replaceAll('-', '');
let ok = false;
try { await call(key, 'period2', { PageNo: 1, numOfrows: 1, from: day, to: day }); ok = true; } catch (e) { console.log(`\n아직 쓸 수 없습니다: ${e.message}`); }
await saveKey(key);
console.log('\n인증키를 이 PC에 저장했습니다.');
const ready = existsSync(new URL('./with.mjs', import.meta.url));
if (ok && !ready) console.log('키가 잘 됩니다. 앱이 새 버전으로 바뀌면 전국 행사가 들어옵니다.');
else if (ok) {
  console.log('키가 잘 됩니다. 전국 행사를 모으고 있습니다. 몇 분 걸릴 수 있습니다...\n');
  await collect().catch((e) => console.log('모으지 못했습니다:', e.message));
  console.log('\n끝났습니다. 앱 화면을 새로고침하면 보입니다.');
} else console.log('앱이 켜져 있으면 3시간마다 다시 시도합니다.');
