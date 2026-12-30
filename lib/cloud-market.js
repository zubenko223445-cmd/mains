import { neon } from '@neondatabase/serverless';
import games from '../games.json' with { type: 'json' };
import { categories, initial } from '../market-seed.mjs';
import { randomUUID } from 'node:crypto';

let ready;
function database() {
  if (!process.env.DATABASE_URL) throw new Error('Облачная база не подключена.');
  return neon(process.env.DATABASE_URL);
}
async function prepare() {
  const sql = database();
  if (!ready) ready = (async () => {
    await sql`CREATE TABLE IF NOT EXISTS lotbox_catalog (id integer PRIMARY KEY, listings jsonb NOT NULL)`;
    await sql`ALTER TABLE lotbox_catalog ADD COLUMN IF NOT EXISTS revision integer NOT NULL DEFAULT 0`;
    await sql`CREATE TABLE IF NOT EXISTS lotbox_orders (id text PRIMARY KEY, data jsonb NOT NULL)`;
    await sql`CREATE TABLE IF NOT EXISTS lotbox_tickets (id text PRIMARY KEY, data jsonb NOT NULL)`;
    await sql`CREATE TABLE IF NOT EXISTS lotbox_settings (id integer PRIMARY KEY, data jsonb NOT NULL)`;
    await sql`INSERT INTO lotbox_catalog (id, listings) VALUES (1, ${JSON.stringify(initial(games).listings)}::jsonb) ON CONFLICT (id) DO NOTHING`;
    await sql`INSERT INTO lotbox_settings (id, data) VALUES (1, '{"currency":"RUB","commission":0}'::jsonb) ON CONFLICT (id) DO NOTHING`;
  })().catch(error => { ready = undefined; throw error; });
  await ready;
  return sql;
}
const check = (ok, message) => { if (!ok) throw new Error(message); };
const text = (s, max) => {
  check(typeof s === 'string' && s.trim() && s.trim().length <= max, 'Проверьте текстовые поля.');
  return s.trim();
};
const email = s => {
  const value = text(s, 254);
  check(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value), 'Укажите электронную почту.');
  return value;
};
const receipt = ({ email: _email, ...record }) => record;
const stamp = () => new Date().toISOString();
const id = prefix => prefix + '-' + randomUUID();
const round = n => Math.round(n * 100) / 100;

export async function publicCatalog() {
  const sql = await prepare();
  const [row] = await sql`SELECT listings FROM lotbox_catalog WHERE id = 1`;
  const [settings] = await sql`SELECT data FROM lotbox_settings WHERE id = 1`;
  return { games, categories, listings: row.listings.filter(l => l.status === 'published' && !l.sample),
    settings: settings.data, orders: [], tickets: [], database: true };
}
export async function createOrder(items, contact) {
  const buyerEmail = email(contact);
  check(Array.isArray(items) && items.length > 0 && items.length <= 100, 'Корзина пуста.');
  const quantities = new Map();
  for (const item of items) {
    check(typeof item.id === 'string' && Number.isInteger(item.quantity) && item.quantity > 0, 'Неверное количество.');
    quantities.set(item.id, (quantities.get(item.id) || 0) + item.quantity);
  }
  const sql = await prepare();
  for (let attempt = 0; attempt < 5; attempt++) {
    const [row] = await sql`SELECT listings, revision FROM lotbox_catalog WHERE id = 1`;
    const [setting] = await sql`SELECT data FROM lotbox_settings WHERE id = 1`;
    const listings = row.listings;
    const lines = [...quantities].map(([key, quantity]) => {
      const l = listings.find(x => x.id === key);
      check(l && l.status === 'published' && !l.sample && l.stock >= quantity, 'Товар недоступен для заказа.');
      l.stock -= quantity;
      return { id: l.id, title: l.title, game: l.game, seller: l.seller, price: l.price, quantity };
    });
    const total = round(lines.reduce((sum, l) => sum + l.price * l.quantity, 0));
    const order = { id: id('O'), lines, total, email: buyerEmail, currency: setting.data.currency,
      commission: round(total * setting.data.commission / 100), status: 'new', created: stamp() };
    const result = await sql`WITH changed AS (
      UPDATE lotbox_catalog SET listings = ${JSON.stringify(listings)}::jsonb, revision = revision + 1
      WHERE id = 1 AND revision = ${row.revision} RETURNING id
    ) INSERT INTO lotbox_orders (id, data)
      SELECT ${order.id}, ${JSON.stringify(order)}::jsonb FROM changed RETURNING data`;
    if (result.length) return receipt(result[0].data);
  }
  throw new Error('Остатки изменились. Попробуйте ещё раз.');
}
export async function createTicket(subject, message, contact) {
  const ticket = { id: id('T'), subject: text(subject, 120), message: text(message, 3000),
    email: email(contact), reply: '', status: 'open', created: stamp() };
  const sql = await prepare();
  await sql`INSERT INTO lotbox_tickets (id, data) VALUES (${ticket.id}, ${JSON.stringify(ticket)}::jsonb)`;
  return receipt(ticket);
}
// Used by the locally run management workspace.
export async function managementState() {
  const sql = await prepare();
  const [catalog] = await sql`SELECT listings FROM lotbox_catalog WHERE id = 1`;
  const [settings] = await sql`SELECT data FROM lotbox_settings WHERE id = 1`;
  const orders = await sql`SELECT data FROM lotbox_orders ORDER BY id`;
  const tickets = await sql`SELECT data FROM lotbox_tickets ORDER BY id`;
  return { games, categories, listings: catalog.listings, settings: settings.data,
    orders: orders.map(x => x.data), tickets: tickets.map(x => x.data) };
}
export async function manage(action, validateListing) {
  const sql = await prepare();
  if (action.type === 'settings.update') {
    const commission = Number(action.commission);
    check(Number.isFinite(commission) && commission >= 0 && commission <= 100, 'Комиссия должна быть от 0 до 100%.');
    const supportEmail = typeof action.supportEmail === 'string' ? action.supportEmail.trim() : '';
    check(!supportEmail || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(supportEmail), 'Проверьте адрес поддержки.');
    const settings = { currency: 'RUB', commission, supportEmail };
    await sql`UPDATE lotbox_settings SET data = ${JSON.stringify(settings)}::jsonb WHERE id = 1`;
    return settings;
  }
  if (action.type.startsWith('listing.')) {
    for (let attempt = 0; attempt < 5; attempt++) {
      const [row] = await sql`SELECT listings, revision FROM lotbox_catalog WHERE id = 1`;
      const listings = row.listings;
      let item = listings.find(l => l.id === action.id);
      if (action.type === 'listing.create') {
        item = { ...validateListing(action), id: id('L'), status: 'pending', sample: false, created: stamp() };
        listings.unshift(item);
      } else {
        check(item, 'Объявление не найдено.');
        if (action.type === 'listing.update') Object.assign(item, validateListing(action), { sample: false });
        else if (action.type === 'listing.status') {
          check(['published', 'pending', 'rejected', 'hidden'].includes(action.status), 'Неверный статус.');
          item.status = action.status;
        } else throw new Error('Неизвестное действие.');
      }
      const result = await sql`UPDATE lotbox_catalog SET listings = ${JSON.stringify(listings)}::jsonb,
        revision = revision + 1 WHERE id = 1 AND revision = ${row.revision} RETURNING id`;
      if (result.length) return item;
    }
    throw new Error('Каталог изменился. Повторите действие.');
  }
  if (action.type === 'ticket.reply') {
    const [row] = await sql`SELECT data FROM lotbox_tickets WHERE id = ${action.id}`;
    check(row, 'Обращение не найдено.');
    const ticket = { ...row.data, reply: text(action.reply, 3000), status: 'closed' };
    await sql`UPDATE lotbox_tickets SET data = ${JSON.stringify(ticket)}::jsonb WHERE id = ${action.id}`;
    return ticket;
  }
  if (action.type === 'order.status') {
    // Keep cancellation and stock restoration in the same database transaction.
    const [row] = await sql`SELECT data FROM lotbox_orders WHERE id = ${action.id}`;
    check(row, 'Заказ не найден.');
    const order = row.data;
    const next = { new: ['processing', 'cancelled'], processing: ['completed', 'cancelled'], completed: [], cancelled: [] };
    check(next[order.status]?.includes(action.status), 'Недопустимый переход статуса.');
    const changed = { ...order, status: action.status };
    if (action.status !== 'cancelled') {
      const updated = await sql`UPDATE lotbox_orders SET data = ${JSON.stringify(changed)}::jsonb
        WHERE id = ${action.id} AND data->>'status' = ${order.status} RETURNING id`;
      check(updated.length, 'Статус заказа изменился.'); return changed;
    }
    for (let attempt = 0; attempt < 5; attempt++) {
      const [catalog] = await sql`SELECT listings, revision FROM lotbox_catalog WHERE id = 1`;
      for (const line of order.lines) {
        const listing = catalog.listings.find(l => l.id === line.id);
        if (listing) listing.stock += line.quantity;
      }
      const result = await sql`WITH locked AS (
        SELECT id FROM lotbox_orders WHERE id = ${action.id} AND data->>'status' = ${order.status} FOR UPDATE
      ), changed AS (
        UPDATE lotbox_catalog SET listings = ${JSON.stringify(catalog.listings)}::jsonb, revision = revision + 1
        WHERE id = 1 AND revision = ${catalog.revision}
          AND EXISTS (SELECT 1 FROM locked)
        RETURNING id
      ) UPDATE lotbox_orders SET data = ${JSON.stringify(changed)}::jsonb
        WHERE id = ${action.id} AND EXISTS (SELECT 1 FROM changed) RETURNING id`;
      if (result.length) return changed;
    }
    throw new Error('Заказ изменился. Повторите действие.');
  }
  throw new Error('Неизвестное действие.');
}
