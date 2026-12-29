// 엑스포의 fetchThenEvalJs 대신 쓴다. 브라우저에서는 나눈 파일을 script 태그로 불러오므로 여기까지 오지 않는다.
export function fetchThenEvalAsync(url) {
  return Promise.reject(new Error(`브라우저가 아니어서 불러올 수 없어요: ${url}`));
}
