// 只读代理：把三个策略状态和 OKX 公开行情转发给前端，解决跨域。无任何密钥。
const SOURCES = {
  deepseek: 'https://deepseek-trader-production.up.railway.app/status',
  grid: 'https://grid-trader-production.up.railway.app/status',
  nfi: 'https://mason-nfi-dashboard.vercel.app/api/status',
  okx: 'https://www.okx.com/api/v5/market/tickers?instType=SWAP',
};

export default async function handler(req, res) {
  const src = (req.query && req.query.src) || '';
  const url = SOURCES[src];
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Cache-Control', 'no-store');
  if (!url) return res.status(400).json({ error: 'unknown src' });
  try {
    const r = await fetch(url, { headers: { 'User-Agent': 'strategy-workbench/1.0' } });
    const data = await r.json();
    if (src === 'okx' && data && Array.isArray(data.data)) {
      // 只保留 USDT 永续需要的字段，减小体积
      const rows = data.data
        .filter(d => d.instId.endsWith('-USDT-SWAP'))
        .map(d => ({
          s: d.instId.replace('-USDT-SWAP', ''),
          last: +d.last,
          open24h: +d.open24h,
          vol: +d.volCcy24h,
        }));
      return res.json({ ts: Date.now(), rows });
    }
    if (src === 'nfi' && data) {
      // whitelist 很大，前端用不到，去掉
      delete data.whitelist;
      delete data.locks;
      delete data.show_config;
      delete data.daily;
    }
    return res.json(data);
  } catch (e) {
    return res.status(502).json({ error: String(e) });
  }
}
