// Read-only TikTok Business report endpoint.
// Protect this endpoint with TIKTOK_REPORT_KEY before exposing it to staff/tools.
const URL_ = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
const TOK = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
const H = { Authorization: 'Bearer ' + TOK };
const env = k => String(process.env[k] || '').trim();
async function rc(...args) { const r = await fetch(URL_, { method: 'POST', headers: { ...H, 'Content-Type': 'application/json' }, body: JSON.stringify(args) }); const j = await r.json(); if (j.error) throw new Error(j.error); return j.result; }
module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ ok: 0, error: 'method' });
  const key = env('TIKTOK_REPORT_KEY');
  if (!key || req.headers.authorization !== 'Bearer ' + key) return res.status(401).json({ ok: 0, error: 'unauthorized' });
  try {
    const b = req.body || {}, auth = JSON.parse(await rc('GET', 'tiktok:auth') || 'null');
    const advertiserId = String(b.advertiser_id || (auth && auth.advertiser_ids && auth.advertiser_ids[0]) || '').trim();
    if (!auth || !auth.access_token || !advertiserId) return res.status(400).json({ ok: 0, error: 'tiktok_not_connected' });
    const start = /^\d{4}-\d{2}-\d{2}$/.test(b.start_date) ? b.start_date : new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10);
    const end = /^\d{4}-\d{2}-\d{2}$/.test(b.end_date) ? b.end_date : new Date().toISOString().slice(0, 10);
    const body = { advertiser_ids: [advertiserId], service_type: 'AUCTION', report_type: 'BASIC', data_level: 'AUCTION_CAMPAIGN', dimensions: ['campaign_id', 'stat_time_day'], metrics: ['impressions', 'reach', 'clicks', 'video_views', 'likes', 'comments', 'shares'], start_date: start, end_date: end, page: 1, page_size: 200 };
    const r = await fetch('https://business-api.tiktok.com/open_api/v2.0/report/integrated/get/', { method: 'POST', headers: { 'Access-Token': auth.access_token, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const j = await r.json();
    return res.status(r.ok ? 200 : 502).json({ ok: r.ok && j.code === 0, data: j.data || null, error: j.code === 0 ? null : (j.message || 'report_failed') });
  } catch (e) { return res.status(500).json({ ok: 0, error: 'server' }); }
};
