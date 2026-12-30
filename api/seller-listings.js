import { manage } from '../lib/cloud-market.js';
import games from '../games.json' with { type: 'json' };
import { categories } from '../market-seed.mjs';
import { validateGameListingFields } from '../game-listing-fields.js';

function listingFields(body) {
  const game = Number(body.game), price = Number(body.price), stock = Number(body.stock);
  const text = (value, max) => {
    if (typeof value !== 'string' || !value.trim() || value.trim().length > max) throw new Error('Проверьте поля объявления.');
    return value.trim();
  };
  if (!games.some(g => g.id === game) || !categories.includes(body.category)) throw new Error('Выберите игру и категорию.');
  if (!Number.isFinite(price) || price <= 0 || price > 10000000 || !Number.isInteger(stock) || stock < 0 || stock > 100000) {
    throw new Error('Проверьте цену и остаток.');
  }
  const image = typeof body.image === 'string' ? body.image : '';
  if (image && (image.length > 180000 || !/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(image))) {
    throw new Error('Выберите изображение JPEG, PNG или WebP.');
  }
  const server = typeof body.server === 'string' ? body.server.trim() : '';
  if (server.length > 80) throw new Error('Название сервера слишком длинное.');
  const selectedGame = games.find(item => item.id === game);
  return { game, category: body.category, gameFields: validateGameListingFields(body.gameFields, selectedGame?.name, body.category), price: Math.round(price * 100) / 100, stock, server,
    dealType: body.dealType === 'rent' ? 'rent' : 'sale',
    autoDelivery: body.autoDelivery === true || body.autoDelivery === 'true' || body.autoDelivery === 'on',
    title: text(body.title, 120), seller: text(body.seller, 60), description: text(body.description, 2000), image };
}

export default async function sellerListings(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'Метод не поддерживается.' });
  try {
    const result = await manage({ ...req.body, type: 'listing.create' }, listingFields);
    return res.status(201).json({ result: { id: result.id, status: result.status } });
  } catch (error) {
    return res.status(400).json({ error: error.message || 'Не удалось отправить объявление.' });
  }
}
