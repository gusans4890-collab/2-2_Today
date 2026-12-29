const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
// 토스는 eval이 든 파일을 받지 않는다. 엑스포의 두 파일은 브라우저가 아닌 곳(서버)에서만 eval을 쓰므로,
// 내보내는 웹판에서는 그 길을 뺀 우리 파일로 바꿔 묶는다(개발 중에는 그대로 둔다). 남은 것이 없는지는 tools/noeval.mjs가 본다.
const SWAP = [
  [/[\\/]expo[\\/](src|build)[\\/]async-require[\\/]fetchThenEvalJs\.[jt]s$/, 'fetchThenEvalJs.js'],
  [/[\\/]expo-modules-core[\\/](src|build)[\\/]uuid[\\/]uuid\.web\.[jt]s$/, 'uuid.js'],
];
const before = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, name, platform) => {
  const found = (before ?? context.resolveRequest)(context, name, platform);
  if (context.dev || platform !== 'web' || found.type !== 'sourceFile') return found;
  const swap = SWAP.find(([file]) => file.test(found.filePath));
  return swap ? { type: 'sourceFile', filePath: path.join(__dirname, 'tools', 'noeval', swap[1]) } : found;
};
module.exports = config;
