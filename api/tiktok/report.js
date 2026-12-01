// TikTok for Business advertiser OAuth callback.
// Configure TIKTOK_APP_ID, TIKTOK_APP_SECRET, TIKTOK_REDIRECT_URI and Upstash Redis in Vercel.
const URL_ = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
const TOK = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
const H = { Authorization: 'Bearer ' + TOK };
async function rc(...args) { const r = await fetch(URL_, { method: 'POST', headers: { ...H, 'Content-Type': 'application/json' }, body: JSON.stringify(args) }); const j = await r.json(); if (j.error) throw new Error(j.error); return j.result; }
const env = k => String(process.env[k] || '').trim();

module.exports = async (req, res) => {
  if (req.method !== 'GET') return res.status(405).send('Method not allowed');
  const code = String((req.query && req.query.auth_code) || '').trim();
  if (!code) return res.status(400).send('TikTok authorization code is missing.');
  if (!URL_ || !TOK) return res.status(500).send('Redis is not configured.');
  try {
    const r = await fetch('https://business-api.tiktok.com/open_api/v2.0/oauth2/access_token/', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ app_id: env('TIKTOK_APP_ID'), secret: env('TIKTOK_APP_SECRET'), auth_code: code, is_long_term: true, return_advertiser_ids: true })
    });
    const j = await r.json();
    if (!r.ok || j.code !== 0 || !j.data || !j.data.access_token) return res.status(502).send('TikTok authorization failed.');
    await rc('SET', 'tiktok:auth', JSON.stringify({ access_token: j.data.access_token, advertiser_ids: j.data.advertiser_ids || [], scope: j.data.scope || [], connected_at: Date.now() }));
    return res.redirect(302, '/?tiktok=connected');
  } catch (e) { return res.status(500).send('TikTok connection failed.'); }
};
