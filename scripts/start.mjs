// 목록을 새로 모은 뒤 앱을 띄우고, 켜 둔 동안 3시간마다 다시 모은다.
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { collect } from './collect.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const run = () => collect().catch((e) => console.error('[수집 실패]', e.message, '- 이전 목록을 그대로 둡니다'));
// 저장해 둔 목록이 있으면 앱부터 띄우고, 모으는 일은 뒤에서 한다.
const first = run();
if (!existsSync(path.join(root, 'public/feed.json'))) await first;
setInterval(run, 3 * 60 * 60 * 1000);
const cli = path.join(root, 'node_modules/expo/bin/cli');
const child = spawn(process.execPath, [cli, 'start', '--web', '--port', '8090'], { cwd: root, stdio: 'inherit' });
child.on('exit', (code) => process.exit(code ?? 0));
