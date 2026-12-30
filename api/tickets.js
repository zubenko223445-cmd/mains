import { createTicket } from '../lib/cloud-market.js';

export default async function tickets(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'Метод не поддерживается.' });
  try {
    return res.status(201).json({ result: await createTicket(req.body?.subject, req.body?.message, req.body?.email) });
  } catch {
    return res.status(400).json({ error: 'Не удалось отправить обращение.' });
  }
}
