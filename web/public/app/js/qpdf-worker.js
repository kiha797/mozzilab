// QPDF 실행 (암호 걸기 · 풀기 · 파일 정리). 한 번 쓰고 버리는 작업자
importScripts("/app/vendor/qpdf/qpdf.js");
onmessage = async (e) => {
  const log = [];
  let output = null;
  try {
    const q = await Module({ locateFile: () => "/app/vendor/qpdf/qpdf.wasm", noInitialRun: true, print: (s) => log.push(s), printErr: (s) => log.push(s) });
    q.FS.writeFile("/in.pdf", e.data.input);
    try { q.callMain(e.data.args); } catch (x) { log.push(String(x && x.message || x)); }
    try { output = q.FS.readFile("/out.pdf"); } catch { /* 결과 없음 = 실패 */ }
  } catch (x) { log.push(String(x && x.message || x)); }
  postMessage({ output: output && output.length ? output : null, log: log.join("\n") }, output && output.length ? [output.buffer] : []);
};
