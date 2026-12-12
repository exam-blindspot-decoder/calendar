// 鍵盤聽寫若輸出簡體字，先在手機上轉成繁體再解析（OpenCC 字表，不連網）
const SIMP = /[点号个这还们时间来会说为对没开关见给让过从门问长发头钟课读书议员单缴费礼农历节约讨论试医邮报纸师学习厅专业务电话车场东边运动样惯观亲爱乐园馆饭领导处须当计划银账结债预诊疗检复挂练赛买机订题组网络]/;
let conv = null;
function load() {
  if (conv) return conv;
  conv = new Promise((ok, no) => {
    if (globalThis.OpenCC) return ok(globalThis.OpenCC.Converter({ from: 'cn', to: 'tw' }));
    const s = document.createElement('script'); s.src = 'js/vendor/opencc-cn2t.js';
    s.onload = () => ok(globalThis.OpenCC.Converter({ from: 'cn', to: 'tw' }));
    s.onerror = () => { conv = null; no(new Error('load')); };
    document.head.appendChild(s);
  });
  return conv;
}
export const looksSimplified = t => SIMP.test(t);
export async function toTrad(t) {
  if (!looksSimplified(t)) return t;
  try { return (await load())(t).replace(/臺/g, '台'); } catch { return t; }
}
