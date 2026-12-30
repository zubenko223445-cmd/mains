import { neon } from '@neondatabase/serverless';
import games from '../games.json' with { type: 'json' };
import { categories, initial } from '../market-seed.mjs';

export default async function catalog(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });
  if (!process.env.DATABASE_URL) return res.status(503).json({ error: 'Catalog database unavailable' });
  try {
    const sql = neon(process.env.DATABASE_URL);
    await sql`CREATE TABLE IF NOT EXISTS lotbox_catalog (
      id integer PRIMARY KEY,
      listings jsonb NOT NULL
    )`;
    const seed = JSON.stringify(initial(games).listings);
    await sql`INSERT INTO lotbox_catalog (id, listings)
      VALUES (1, ${seed}::jsonb) ON CONFLICT (id) DO NOTHING`;
    const rows = await sql`SELECT listings FROM lotbox_catalog WHERE id = 1`;
    const listings = rows[0].listings.filter(item => item.status === 'published');
    return res.status(200).json({ games, categories, listings, orders: [], tickets: [], database: true });
  } catch {
    return res.status(503).json({ error: 'Catalog database unavailable' });
  }
}
