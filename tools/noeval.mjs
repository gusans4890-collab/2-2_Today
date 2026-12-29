// 글자를 코드로 바꿔 실행하는 곳이 묶인 파일에 남아 있으면 멈춘다. 토스는 eval이 든 파일을 받지 않는다.
// 예: node tools/noeval.mjs dist-toss
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

const root = process.argv[2] ?? 'dist-toss';
const files = fs.readdirSync(root, { recursive: true }).map(String).filter((f) => /\.(m?js|html)$/.test(f));
const found = [];
/** 부르는 것의 이름. window.Function, (0, eval)도 마지막 이름으로 본다. */
const nameOf = (e) => {
  while (ts.isParenthesizedExpression(e) || (ts.isBinaryExpression(e) && e.operatorToken.kind === ts.SyntaxKind.CommaToken)) e = ts.isParenthesizedExpression(e) ? e.expression : e.right;
  return ts.isIdentifier(e) ? e.text : ts.isPropertyAccessExpression(e) ? e.name.text : ts.isElementAccessExpression(e) && ts.isStringLiteralLike(e.argumentExpression) ? e.argumentExpression.text : '';
};
const isText = (e) => !!e && (ts.isStringLiteralLike(e) || ts.isTemplateExpression(e) || (ts.isBinaryExpression(e) && (isText(e.left) || isText(e.right))));
const scan = (file, code) => {
  const tree = ts.createSourceFile('x.js', code, ts.ScriptTarget.Latest, false, ts.ScriptKind.JS);
  const report = (what, n) => found.push(`${file} ${what}: ${code.slice(Math.max(0, n.pos - 60), n.pos + 100).replace(/\s+/g, ' ')}`);
  const walk = (n) => {
    if ((ts.isIdentifier(n) || ts.isStringLiteralLike(n)) && n.text === 'eval') report('eval', n);
    if (ts.isCallExpression(n) || ts.isNewExpression(n)) {
      const name = nameOf(n.expression), last = n.arguments?.at(-1);
      if (name === 'Function') report('Function', n);
      if (name === 'constructor' && isText(last)) report('constructor', n);
      if (['setTimeout', 'setInterval', 'execScript'].includes(name) && isText(n.arguments[0])) report(name, n);
    }
    ts.forEachChild(n, walk);
  };
  walk(tree);
};
for (const f of files) {
  const code = fs.readFileSync(path.join(root, f), 'utf8');
  if (!f.endsWith('.html')) { scan(f, code); continue; }
  for (const [, inner] of code.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)) scan(f, inner);
  if (/\son\w+\s*=\s*["']|javascript:/i.test(code)) found.push(`${f} 태그 안의 코드`);
}
if (!files.some((f) => f.endsWith('.js'))) { console.error(`${root}에 볼 파일이 없어요.`); process.exit(1); }
if (found.length) { console.error(`글자를 코드로 실행하는 곳이 ${found.length}군데 남아 있어요.\n${found.join('\n')}`); process.exit(1); }
console.log(`eval 없음 (${files.length}개 파일)`);
