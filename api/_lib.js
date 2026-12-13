// Upstash Redis REST 小工具（不需安裝任何套件）
// 需要的 Vercel 環境變數（擇一組即可）：
//   UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN   （Upstash 官網建立資料庫）
//   KV_REST_API_URL + KV_REST_API_TOKEN                 （Vercel Marketplace 的 Upstash 整合自動注入）
export const PREFIX = 'aita:';
const URL_ = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
const TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;

export function configured() { return Boolean(URL_ && TOKEN); }

export async function pipeline(cmds) {
  const r = await fetch(URL_.replace(/\/$/, '') + '/pipeline', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + TOKEN, 'Content-Type': 'application/json' },
    body: JSON.stringify(cmds)
  });
  if (!r.ok) throw new Error('upstash ' + r.status);
  const out = await r.json();
  return out.map(x => (x && 'result' in x ? x.result : null));
}

// 台北時間的日期字串 YYYY-MM-DD
export function taipeiDay(offsetDays = 0) {
  return new Date(Date.now() + 8 * 3600e3 - offsetDays * 86400e3).toISOString().slice(0, 10);
}

export const k = (...parts) => PREFIX + parts.join(':');
