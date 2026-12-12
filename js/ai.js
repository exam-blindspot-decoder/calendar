// 本機解析不了時的 AI 備援（預設關閉；需要使用者自己的 API 金鑰）
// 送出前已遮蔽：只送時間相關字詞，事項名稱、地點、人名、金額都換成代號
import { mask, unmask } from './parse.js';
export async function aiParse(seg, key, base) {
  const { masked, map } = mask(seg);
  const sys = '把一句中文行程描述的時間資訊轉成 JSON。[事項A] 這類代號是被隱藏的事項名稱，原樣放進 title。只輸出 JSON：{"title":string,"date":"YYYY-MM-DD"|null,"startTime":"HH:MM"|null,"endTime":"HH:MM"|null,"allDay":boolean,"rrule":null|{"freq":"daily"|"weekly"|"monthly"|"yearly","interval":number,"byday":[0-6],"bymonthday":number,"until":"YYYY-MM-DD"}}。星期日為 0。今天是 ' + base + '。';
  const r = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2026-10-21', 'anthropic-dangerous-direct-browser-access': 'true' },
    body: JSON.stringify({ model: 'claude-opus-5-5', max_tokens: 2000, output_config: { effort: 'low' }, system: sys, messages: [{ role: 'user', content: masked }] }),
  });
  if (!r.ok) throw new Error('AI 解析失敗（' + r.status + '）');
  const j = await r.json();
  if (j.stop_reason === 'refusal') throw new Error('AI 沒有回應這句');
  const text = (j.content || []).filter(b => b.type === 'text').map(b => b.text).join('');
  const obj = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1));
  obj.title = unmask(obj.title, map).replace(/[\[\]]/g, '').trim();
  return { masked, item: obj };
}
