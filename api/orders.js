export default async function orders(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'Метод не поддерживается.' });
  return res.status(503).json({ error: 'Оформление заказа станет доступно после подключения платёжного сервиса.' });
}
