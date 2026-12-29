// 앱인토스에 올릴 파일을 만든다. 윈도우와 맥에서 똑같이 돌게 환경 변수를 여기서 넣는다.
import { spawnSync } from 'node:child_process';
const run = (cmd) => { const r = spawnSync(cmd, { shell: true, stdio: 'inherit', env: { ...process.env, EXPO_PUBLIC_MARKET: 'toss' } }); if (r.status) process.exit(r.status); };
run('npx expo export -p web --clear --output-dir dist-toss');
run('node tools/noeval.mjs dist-toss');
run('npx ait build');
