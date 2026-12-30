import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { categories, initial } from './market-seed.mjs';
import { validateGameListingFields } from './game-listing-fields.js';

const root = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.join(root, 'data');
const dataFile = path.join(dataDir, 'market.json');
const games = JSON.parse(fs.readFileSync(path.join(root, 'games.json'), 'utf8'));
const cloud = globalThis.process?.env?.DATABASE_URL ? await import('./lib/cloud-market.js') : null;
fs.mkdirSync(dataDir, { recursive: true });
let state = fs.existsSync(dataFile) ? JSON.parse(fs.readFileSync(dataFile, 'utf8')) : initial(games);
function save() {
  const temp = dataFile + '.tmp';
  fs.writeFileSync(temp, JSON.stringify(state, null, 2));
  fs.renameSync(temp, dataFile);
}
if (!fs.existsSync(dataFile)) save();
const id = prefix => prefix + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7);
const now = () => new Date().toISOString();
function requireValue(condition, message) { if (!condition) throw new Error(message); }
function text(value, max = 120) {
  requireValue(typeof value === 'string' && value.trim().length > 0 && value.trim().length <= max, 'Проверьте текстовые поля.');
  return value.trim();
}
function listingFields(b) {
  const game = Number(b.game), price = Number(b.price), stock = Number(b.stock);
  requireValue(games.some(g => g.id === game) && categories.includes(b.category), 'Выберите игру и категорию.');
  requireValue(Number.isFinite(price) && price > 0 && price <= 10000000 && Number.isInteger(stock) && stock >= 0 && stock <= 100000, 'Проверьте цену и количество.');
  let image = '';
  if (b.image) {
    const url = new URL(b.image);
    requireValue(['https:', 'http:'].includes(url.protocol), 'Укажите адрес изображения.');
    image = url.href;
  }
  const selectedGame = games.find(item => item.id === game);
  return { game, price: Math.round(price * 100) / 100, stock, category: b.category,
    gameFields: validateGameListingFields(b.gameFields, selectedGame?.name, b.category),
    title: text(b.title), seller: text(b.seller, 60), description: text(b.description, 2000), image };
}
function action(b) {
  if (b.type === 'settings.update') {
    const commission = Number(b.commission);
    requireValue(Number.isFinite(commission) && commission >= 0 && commission <= 100, 'Проверьте комиссию.');
    const supportEmail = String(b.supportEmail || '').trim();
    requireValue(!supportEmail || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(supportEmail), 'Проверьте адрес поддержки.');
    state.settings = { currency: 'RUB', commission, supportEmail };
    return state.settings;
  }
  if (b.type === 'listing.create') {
    const item = { ...listingFields(b), id: id('L'), status: 'pending', created: now(), sample: false };
    state.listings.unshift(item); return item;
  }
  if (b.type === 'listing.update') {
    const item = state.listings.find(x => x.id === b.id);
    requireValue(item, 'Объявление не найдено.');
    Object.assign(item, listingFields(b), { sample: false }); return item;
  }
  if (b.type === 'listing.status') {
    const item = state.listings.find(x => x.id === b.id);
    requireValue(item && ['published', 'pending', 'rejected', 'hidden'].includes(b.status), 'Неверный статус.');
    item.status = b.status; return item;
  }
  if (b.type === 'order.create') {
    requireValue(false, 'Оформление заказа станет доступно после подключения платёжного сервиса.');
    requireValue(Array.isArray(b.items) && b.items.length > 0 && b.items.length <= 100, 'Корзина пуста.');
    const quantities = new Map();
    for (const x of b.items) {
      requireValue(Number.isInteger(x.quantity) && x.quantity > 0, 'Неверное количество.');
      quantities.set(x.id, (quantities.get(x.id) || 0) + x.quantity);
    }
    const lines = [...quantities].map(([key, quantity]) => {
      const item = state.listings.find(x => x.id === key);
      requireValue(item && item.status === 'published' && item.stock >= quantity, 'Товар недоступен или недостаточно остатков.');
      return { id: key, title: item.title, game: item.game, price: item.price, quantity };
    });
    const order = { id: id('O'), lines, total: Math.round(lines.reduce((s, x) => s + x.price * x.quantity, 0) * 100) / 100,
      status: 'new', created: now() };
    for (const x of lines) state.listings.find(l => l.id === x.id).stock -= x.quantity;
    state.orders.unshift(order); return order;
  }
  if (b.type === 'order.status') {
    const order = state.orders.find(x => x.id === b.id);
    const next = { new: ['processing', 'cancelled'], processing: ['completed', 'cancelled'], completed: [], cancelled: [] };
    requireValue(order && next[order.status].includes(b.status), 'Недопустимый переход статуса.');
    if (b.status === 'cancelled') for (const x of order.lines) {
      const listing = state.listings.find(l => l.id === x.id);
      if (listing) listing.stock += x.quantity;
    }
    order.status = b.status; return order;
  }
  if (b.type === 'ticket.create') {
    const ticket = { id: id('T'), subject: text(b.subject), message: text(b.message, 3000),
      reply: '', status: 'open', created: now() };
    state.tickets.unshift(ticket); return ticket;
  }
  if (b.type === 'ticket.reply') {
    const ticket = state.tickets.find(x => x.id === b.id);
    requireValue(ticket, 'Обращение не найдено.');
    ticket.reply = text(b.reply, 3000); ticket.status = 'closed'; return ticket;
  }
  throw new Error('Неизвестное действие.');
}
const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.jpg': 'image/jpeg', '.png': 'image/png',
  '.webp': 'image/webp', '.svg': 'image/svg+xml', '.json': 'application/json; charset=utf-8' };
const files = new Map(['index.html', 'styles.css', 'app.js', 'deployment.js', 'covers.json', ...games.map(g => g.image).filter(Boolean)]
  .map(f => ['/' + f, f]));
function json(res, code, body) {
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(body));
}
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (req.method === 'GET' && url.pathname === '/api/state') {
    try { return json(res, 200, cloud ? await cloud.managementState() : { games, categories, ...state }); }
    catch { return json(res, 503, { error: 'База временно недоступна.' }); }
  }
  if (req.method === 'POST' && url.pathname === '/api/action') {
    try {
      let body = '';
      for await (const chunk of req) {
        body += chunk;
        if (body.length > 16000) throw new Error('Слишком большой запрос.');
      }
      const input = JSON.parse(body);
      let result;
      if (cloud) {
        if (input.type === 'order.create') result = await cloud.createOrder(input.items, input.email);
        else if (input.type === 'ticket.create') result = await cloud.createTicket(input.subject, input.message, input.email);
        else result = await cloud.manage(input, listingFields);
      } else { result = action(input); save(); }
      return json(res, 200, { result });
    } catch (e) { return json(res, 400, { error: e.message }); }
  }
  const file = files.get(url.pathname === '/' ? '/index.html' : url.pathname);
  if (req.method !== 'GET' || !file) { res.writeHead(404); return res.end('Not found'); }
  try {
    res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream' });
    res.end(fs.readFileSync(path.join(root, file)));
  } catch { res.end(); }
});
const port = Number(globalThis.process?.env?.PORT || 3000);
server.listen(port, '127.0.0.1', () => console.log('Лотбокс: http://127.0.0.1:' + port));
export { server, action };
