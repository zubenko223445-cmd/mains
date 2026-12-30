const suspiciousRules = [
  ['Внешние контакты', /(?:t\.me\/|telegram\.me\/|discord\.gg\/|wa\.me\/|whatsapp|vk\.com\/|instagram\.com\/|\+?\d[\d\s()\-]{8,}\d)/i],
  ['Оплата вне площадки', /(?:перевод(?:ите)? на карту|оплат(?:а|ите) напрямую|без комиссии площадки|вне площадки|скиньте деньги|предоплата на)/i],
  ['Запрос пароля или кода', /(?:пришлите|отправьте|сообщите).{0,35}(?:парол|код подтверждения|резервн(?:ый|ого) код)/i]
];

export async function reviewListingWithAI(listing, gameName) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) throw new Error('AI_MODERATION_NOT_CONFIGURED');
  const source = [gameName, listing.category, listing.title, listing.description, listing.server]
    .filter(Boolean).join('\n').slice(0, 12000);
  const response = await fetch('https://api.openai.com/v1/moderations', {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: 'omni-moderation-latest', input: source }),
    signal: AbortSignal.timeout(15000)
  });
  if (!response.ok) throw new Error('AI_MODERATION_FAILED');
  const payload = await response.json();
  const result = payload.results?.[0];
  if (!result) throw new Error('AI_MODERATION_FAILED');
  const signals = suspiciousRules.filter(([, pattern]) => pattern.test(source)).map(([label]) => label);
  const categories = Object.entries(result.categories || {}).filter(([, flagged]) => flagged).map(([name]) => name);
  return { provider: 'OpenAI Moderation API', model: payload.model || 'omni-moderation-latest',
    flagged: Boolean(result.flagged), categories, policySignals: signals,
    decision: result.flagged || signals.length ? 'review' : 'clear', reviewedAt: new Date().toISOString() };
}
