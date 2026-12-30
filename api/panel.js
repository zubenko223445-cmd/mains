import { timingSafeEqual } from 'node:crypto';
import { managementState, manage } from '../lib/cloud-market.js';
import games from '../games.json' with { type: 'json' };
import { categories } from '../market-seed.mjs';
import { validateGameListingFields } from '../game-listing-fields.js';
import { reviewListingWithAI } from '../lib/ai-moderation.js';

function sameSecret(actual, expected) {
  if (!actual || !expected) return false;
  const a = Buffer.from(actual), b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}
function access(req) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) return '';
  const token = header.slice(7);
  if (sameSecret(token, process.env.KVESTLI_OWNER_KEY)) return 'owner';
  if (sameSecret(token, process.env.KVESTLI_MODERATOR_KEY)) return 'moderator';
  return '';
}
function validateListing(body) {
  const game = Number(body.game), price = Number(body.price), stock = Number(body.stock);
  const text = (value, max) => {
    if (typeof value !== 'string' || !value.trim() || value.trim().length > max) throw new Error('Проверьте поля объявления.');
    return value.trim();
  };
  if (!games.some(g => g.id === game) || !categories.includes(body.category)) throw new Error('Выберите игру и категорию.');
  if (!Number.isFinite(price) || price <= 0 || price > 10000000 || !Number.isInteger(stock) || stock < 0 || stock > 100000) throw new Error('Проверьте цену и остаток.');
  const image = typeof body.image === 'string' ? body.image : '';
  if (image && !(image.length <= 180000 && (/^https:\/\//i.test(image) || /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(image)))) {
    throw new Error('Проверьте фотографию объявления.');
  }
  const server = typeof body.server === 'string' ? body.server.trim() : '';
  const dealType = body.dealType === 'rent' ? 'rent' : 'sale';
  if (server.length > 80) throw new Error('Название сервера слишком длинное.');
  const selectedGame = games.find(item => item.id === game);
  return { game, price: Math.round(price * 100) / 100, stock, category: body.category,
    gameFields: validateGameListingFields(body.gameFields, selectedGame?.name, body.category), server, dealType,
    autoDelivery: body.autoDelivery === true || body.autoDelivery === 'true' || body.autoDelivery === 'on',
    title: text(body.title,120), seller: text(body.seller,60), description: text(body.description,2000), image };
}

export default async function panel(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const role = access(req);
  if (!role) return res.status(401).json({ error: 'Нет доступа к панели.' });
  if (!process.env.DATABASE_URL) return res.status(503).json({ error: 'База данных не настроена.' });
  if (req.method === 'GET') {
    try { return res.status(200).json({ role, ...(await managementState()) }); }
    catch { return res.status(503).json({ error: 'Не удалось загрузить данные панели.' }); }
  }
  if (req.method !== 'POST') return res.status(405).json({ error: 'Метод не поддерживается.' });
  const action = req.body || {};
  if (role === 'moderator' && !['listing.status','listing.aiReview','ticket.reply'].includes(action.type)) {
    return res.status(403).json({ error: 'У модератора нет доступа к этому действию.' });
  }
  try {
    if (action.type === 'listing.aiReview') {
      const state = await managementState();
      const listing = state.listings.find(item => item.id === action.id);
      if (!listing) return res.status(404).json({ error: 'Объявление не найдено.' });
      const selectedGame = games.find(item => item.id === listing.game);
      const review = await reviewListingWithAI(listing, selectedGame?.name || '');
      const result = await manage({ type: 'listing.aiReview.save', id: listing.id, review }, validateListing);
      return res.status(200).json({ result });
    }
    return res.status(200).json({ result: await manage(action, validateListing) });
  } catch (error) {
    if (error.message === 'AI_MODERATION_NOT_CONFIGURED') return res.status(503).json({ error: 'Для AI-проверки добавьте OPENAI_API_KEY в переменные Vercel.' });
    if (error.message === 'AI_MODERATION_FAILED') return res.status(502).json({ error: 'AI-проверка не ответила. Попробуйте позже или проверьте объявление вручную.' });
    return res.status(400).json({ error: error.message || 'Не удалось сохранить изменения.' });
  }
}
