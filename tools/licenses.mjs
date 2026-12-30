// 앱에 담기는 공개 소프트웨어의 저작권 표시와 사용 조건 전문을 src/licenses.json 으로 모은다. 꾸러미를 더하거나 빼면 다시 돌린다.
// 실행: node tools/licenses.mjs (토스판을 한 번 만들어 실제로 담긴 꾸러미를 알아낸다)
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const dirs = new Set();
for (const [os_, more] of [['web', '']]) {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'lic-')), js = path.join(out, '_expo/static/js', os_);
  execSync(`npx expo export -p ${os_} ${more} --source-maps --output-dir ${out}`, { stdio: 'ignore', env: { ...process.env, EXPO_NO_TELEMETRY: '1', EXPO_PUBLIC_MARKET: 'toss' } });
  for (const file of fs.readdirSync(js).filter((x) => x.endsWith('.map'))) {
    const map = JSON.parse(fs.readFileSync(path.join(js, file), 'utf8'));
    for (const s of map.sections ? map.sections.flatMap((x) => x.map.sources) : map.sources) {
      const hit = /^(.*node_modules\/((?:@[^/]+\/)?[^/]+))\//.exec(s);
      if (hit) dirs.add(hit[1].slice(hit[1].indexOf('node_modules/')));
    }
  }
  fs.rmSync(out, { recursive: true, force: true });
}
const read = (dir, name) => { const f = fs.readdirSync(dir).find((x) => name.test(x)); return f ? fs.readFileSync(path.join(dir, f), 'utf8') : ''; };
/** 줄을 바꿔 놓은 영어 글을 문단으로 잇는다. */
const flat = (t) => t.replace(/\r/g, '').replace(/^-{5,}$/gm, '').split(/\n\s*\n/).map((x) => x.replace(/\s*\n\s*/g, ' ').trim()).filter((x) => x).join('\n\n');
/** 전문에서 저작권 줄과 제목을 뺀, 누구에게나 같은 글 */
const terms = (t, from) => flat(t.slice(t.indexOf(from)));
/** 꾸러미에 저작권 글이 따로 없는 것 */
const KNOWN = {};
const FB = 'Copyright (c) Meta Platforms, Inc. and affiliates.';

/** 전문이 어디서 시작하는지. 여기 없는 조건은 살펴보고 더한다. */
const START = { MIT: 'Permission is hereby', ISC: 'Permission to use', 'BSD-3-Clause': 'Redistribution and use', 'Apache-2.0': 'TERMS AND CONDITIONS' };
const texts = {};
const groups = new Map();
const add = (kind, by, name) => { const k = `${kind}|${by}`; groups.set(k, { kind, by, names: [...new Set([...(groups.get(k)?.names ?? []), name])] }); };
for (const dir of [...dirs].sort()) {
  const { name, license } = JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8')), text = read(dir, /^licen[sc]e(\.md|\.txt)?$/i);
  const kind = license.startsWith('MIT') ? 'MIT' : license;
  if (!START[kind]) throw Error(`${name}: ${license} 조건의 전문을 더해야 한다`);
  const by = KNOWN[name] ?? (name.startsWith('@react-native/') || name === 'metro-runtime' ? FB : [...(kind === 'Apache-2.0' ? text.slice(text.indexOf('END OF TERMS')).replace('Copyright [yyyy] [name of copyright owner]', '') : text.split(START[kind])[0]).matchAll(/^\s*copyright.*$/gim)].map((x) => x[0].trim().replace(/[[\]]/g, '').replace(/,$/, '')).join('\n'));
  if (!by) throw Error(`${name}: 저작권 표시가 없다`);
  add(kind, by, name);
  if (text.includes(START[kind])) texts[kind] ??= terms(text, START[kind]);
}
add('OFL', fs.readFileSync('public/fonts/Pretendard-LICENSE.txt', 'utf8').split('\n\n')[0].replace(/\s*\n\s*/g, ' ').trim(), 'Pretendard (프리텐다드)');
texts.MIT = terms(fs.readFileSync('node_modules/react/LICENSE', 'utf8'), START.MIT);
texts.OFL = terms(fs.readFileSync('public/fonts/Pretendard-LICENSE.txt', 'utf8'), 'SIL OPEN FONT LICENSE');
for (const { kind } of groups.values()) if (!texts[kind]) throw Error(`${kind} 전문이 없다`);
fs.writeFileSync('src/licenses.json', `${JSON.stringify({ items: [...groups.values()], texts }, null, 1)}\n`);
console.log(groups.size, '묶음', dirs.size, '꾸러미');
