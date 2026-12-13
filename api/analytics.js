// Vercel Serverless Function — Upstash Redis Analytics API
// Tracks: total visits, unique visitors, average stay time, daily visit counts (Asia/Taipei UTC+8)
// Supports both UPSTASH_REDIS_REST_URL/TOKEN and Vercel KV_REST_API_URL/TOKEN env vars.

const KEY_PREFIX = 'aita:';
const MAX_SESSION_SEC = 7200; // cap single session at 2 hours to avoid outlier skew

function getUpstashConfig() {
  const url =
    process.env.UPSTASH_REDIS_REST_URL ||
    process.env.KV_REST_API_URL ||
    '';
  const token =
    process.env.UPSTASH_REDIS_REST_TOKEN ||
    process.env.KV_REST_API_TOKEN ||
    '';
  if (!url || !token) return null;
  return { url: url.replace(/\/+$/, ''), token };
}

async function redisPipeline(cfg, commands) {
  const res = await fetch(`${cfg.url}/pipeline`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${cfg.token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(commands),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Upstash HTTP ${res.status}: ${text.slice(0, 200)}`);
  }
  return res.json();
}

function getTaipeiDateStr(daysAgo = 0) {
  const now = new Date();
  const taipeiMs = now.getTime() + 8 * 3600 * 1000 - daysAgo * 86400 * 1000;
  const d = new Date(taipeiMs);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function sanitizeId(str, maxLen = 64) {
  if (typeof str !== 'string') return '';
  return str.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, maxLen);
}

async function readBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') {
    try { return JSON.parse(req.body); } catch { return {}; }
  }
  return new Promise((resolve) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 8192) req.destroy();
    });
    req.on('end', () => {
      try { resolve(raw ? JSON.parse(raw) : {}); } catch { resolve({}); }
    });
    req.on('error', () => resolve({}));
  });
}

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }

  const cfg = getUpstashConfig();
  const today = getTaipeiDateStr(0);

  if (!cfg) {
    return res.status(200).json({
      ok: true,
      source: 'local_fallback',
      configured: false,
      message: 'Upstash Redis environment variables not configured yet.',
      today,
      totalVisits: 0,
      uniqueVisitors: 0,
      avgStaySeconds: 0,
      todayVisits: 0,
      todayUniques: 0,
      daily: [],
    });
  }

  try {
    if (req.method === 'POST') {
      const body = await readBody(req);
      const action = body.action === 'heartbeat' ? 'heartbeat' : 'visit';
      const visitorId = sanitizeId(body.visitorId) || 'anon';
      const sessionId = sanitizeId(body.sessionId) || `${visitorId}_${Date.now()}`;

      if (action === 'visit') {
        const cmds = [
          ['INCR', `${KEY_PREFIX}total_visits`],
          ['SADD', `${KEY_PREFIX}unique_visitors`, visitorId],
          ['INCR', `${KEY_PREFIX}session_count`],
          ['INCR', `${KEY_PREFIX}daily:${today}:visits`],
          ['SADD', `${KEY_PREFIX}daily:${today}:uniques`, visitorId],
          ['EXPIRE', `${KEY_PREFIX}daily:${today}:visits`, 365 * 86400],
          ['EXPIRE', `${KEY_PREFIX}daily:${today}:uniques`, 365 * 86400],
          ['SET', `${KEY_PREFIX}sess:${sessionId}`, '0', 'EX', 86400],
        ];
        await redisPipeline(cfg, cmds);
        return res.status(200).json({ ok: true, source: 'upstash', action: 'visit', date: today });
      }

      // action === 'heartbeat': update session duration incrementally
      const durationSec = Math.max(0, Math.min(MAX_SESSION_SEC, Math.round(Number(body.durationSec) || 0)));
      const prevResp = await redisPipeline(cfg, [['GET', `${KEY_PREFIX}sess:${sessionId}`]]);
      const prevVal = parseInt(prevResp?.[0]?.result ?? '0', 10) || 0;
      const delta = Math.max(0, durationSec - prevVal);

      if (delta > 0) {
        await redisPipeline(cfg, [
          ['SET', `${KEY_PREFIX}sess:${sessionId}`, String(durationSec), 'EX', 86400],
          ['INCRBY', `${KEY_PREFIX}duration_total`, delta],
        ]);
      }
      return res.status(200).json({ ok: true, source: 'upstash', action: 'heartbeat', durationSec, delta });
    }

    if (req.method === 'GET') {
      const days = Math.max(7, Math.min(30, parseInt(req.query?.days, 10) || 14));
      const dates = [];
      for (let i = days - 1; i >= 0; i--) {
        dates.push(getTaipeiDateStr(i));
      }

      const cmds = [
        ['GET', `${KEY_PREFIX}total_visits`],
        ['SCARD', `${KEY_PREFIX}unique_visitors`],
        ['GET', `${KEY_PREFIX}duration_total`],
        ['GET', `${KEY_PREFIX}session_count`],
      ];
      for (const d of dates) {
        cmds.push(['GET', `${KEY_PREFIX}daily:${d}:visits`]);
        cmds.push(['SCARD', `${KEY_PREFIX}daily:${d}:uniques`]);
      }

      const results = await redisPipeline(cfg, cmds);
      const totalVisits = parseInt(results?.[0]?.result ?? '0', 10) || 0;
      const uniqueVisitors = parseInt(results?.[1]?.result ?? '0', 10) || 0;
      const durationTotal = parseInt(results?.[2]?.result ?? '0', 10) || 0;
      const sessionCount = parseInt(results?.[3]?.result ?? '0', 10) || 0;
      const avgStaySeconds = sessionCount > 0 ? Math.round(durationTotal / sessionCount) : 0;

      const daily = dates.map((date, idx) => {
        const visits = parseInt(results?.[4 + idx * 2]?.result ?? '0', 10) || 0;
        const uniques = parseInt(results?.[4 + idx * 2 + 1]?.result ?? '0', 10) || 0;
        return { date, visits, uniques };
      });

      const todayRow = daily[daily.length - 1] || { visits: 0, uniques: 0 };

      return res.status(200).json({
        ok: true,
        source: 'upstash',
        configured: true,
        today,
        totalVisits,
        uniqueVisitors,
        avgStaySeconds,
        todayVisits: todayRow.visits,
        todayUniques: todayRow.uniques,
        daily,
      });
    }

    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  } catch (err) {
    return res.status(200).json({
      ok: false,
      source: 'local_fallback',
      configured: true,
      error: err?.message || 'Upstash request failed',
      today,
      totalVisits: 0,
      uniqueVisitors: 0,
      avgStaySeconds: 0,
      todayVisits: 0,
      todayUniques: 0,
      daily: [],
    });
  }
};
