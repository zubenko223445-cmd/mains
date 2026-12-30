import { publicCatalog } from '../lib/cloud-market.js';

export default async function catalog(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET') return res.status(405).json({ error: 'Метод не поддерживается.' });
  try {
    return res.status(200).json(await publicCatalog());
  } catch {
    return res.status(503).json({ error: 'Каталог временно недоступен.' });
  }
}
