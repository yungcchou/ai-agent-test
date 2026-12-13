import { configured, pipeline, taipeiDay, k } from './_lib.js';

const DAYS = 30;
const num = v => Number(v || 0);

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET') { res.status(405).json({ error: 'method not allowed' }); return; }
  if (!configured()) { res.status(503).json({ error: 'Upstash env vars missing' }); return; }
  try {
    const dates = Array.from({ length: DAYS }, (_, i) => taipeiDay(i));
    const cmds = [['GET', k('visits')], ['SCARD', k('uniq')], ['GET', k('dur')], ['GET', k('durn')]];
    for (const d of dates) cmds.push(['GET', k('visits', d)], ['SCARD', k('uniq', d)], ['GET', k('dur', d)], ['GET', k('durn', d)]);
    const r = await pipeline(cmds);
    const avg = (dur, n) => (num(n) ? num(dur) / num(n) : 0);
    const days = dates.map((date, i) => {
      const o = 4 + i * 4;
      return { date, visits: num(r[o]), unique: num(r[o + 1]), avgSec: Math.round(avg(r[o + 2], r[o + 3])) };
    });
    res.status(200).json({ total: num(r[0]), unique: num(r[1]), avgSec: Math.round(avg(r[2], r[3])), days, tz: 'Asia/Taipei' });
  } catch (e) {
    res.status(502).json({ error: String(e.message || e) });
  }
}
