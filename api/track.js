import { configured, pipeline, taipeiDay, k } from './_lib.js';

const ID_RE = /^[A-Za-z0-9-]{8,64}$/;
const TTL = 60 * 60 * 24 * 400; // 每日資料保留約 400 天

async function readBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') { try { return JSON.parse(req.body); } catch { return {}; } }
  let raw = '';
  for await (const chunk of req) { raw += chunk; if (raw.length > 4096) break; }
  try { return JSON.parse(raw || '{}'); } catch { return {}; }
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') { res.status(405).json({ error: 'method not allowed' }); return; }
  if (!configured()) { res.status(503).json({ error: 'Upstash env vars missing' }); return; }
  const b = await readBody(req);
  const { type, vid, sid } = b || {};
  if (!ID_RE.test(String(vid || '')) || !ID_RE.test(String(sid || ''))) { res.status(400).json({ error: 'bad id' }); return; }
  const d = taipeiDay();
  try {
    if (type === 'visit') {
      await pipeline([
        ['INCR', k('visits')],
        ['INCR', k('visits', d)], ['EXPIRE', k('visits', d), TTL],
        ['SADD', k('uniq'), vid],
        ['SADD', k('uniq', d), vid], ['EXPIRE', k('uniq', d), TTL]
      ]);
    } else if (type === 'leave') {
      const sec = Math.round(Number(b.sec));
      if (!(sec >= 1 && sec <= 4 * 3600)) { res.status(400).json({ error: 'bad sec' }); return; }
      // 每個瀏覽工作階段只算一次「有停留紀錄的參訪」，秒數可分多次累加
      const [first] = await pipeline([['SET', k('sess', sid), '1', 'NX', 'EX', 86400]]);
      const cmds = [
        ['INCRBY', k('dur'), sec],
        ['INCRBY', k('dur', d), sec], ['EXPIRE', k('dur', d), TTL]
      ];
      if (first === 'OK') cmds.push(['INCR', k('durn')], ['INCR', k('durn', d)], ['EXPIRE', k('durn', d), TTL]);
      await pipeline(cmds);
    } else { res.status(400).json({ error: 'bad type' }); return; }
    res.status(204).end();
  } catch (e) {
    res.status(502).json({ error: String(e.message || e) });
  }
}
