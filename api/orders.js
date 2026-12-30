import { createOrder } from '../lib/cloud-market.js';

export default async function orders(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'Метод не поддерживается.' });
  try {
    return res.status(201).json({ result: await createOrder(req.body?.items, req.body?.email) });
  } catch (error) {
    return res.status(400).json({ error: error.message === 'Товар недоступен для заказа.'
      ? error.message : 'Не удалось оформить заказ. Проверьте корзину и повторите попытку.' });
  }
}
