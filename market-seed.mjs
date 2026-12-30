export const categories = ['Аккаунты', 'Валюта', 'Предметы', 'Ключи', 'Подписки', 'Услуги', 'Бустинг', 'Прочее'];
const templates = [
  ['Набор игровых предметов', 'Предметы', 590],
  ['Игровая валюта', 'Валюта', 350],
  ['Цифровой ключ', 'Ключи', 1290],
  ['Подписка на месяц', 'Подписки', 790],
  ['Помощь с настройкой', 'Услуги', 450]
];
export function initial(games) {
  return {
    listings: games.slice(0, 15).map((g, i) => {
      const [title, category, price] = templates[i % templates.length];
      return { id: 'L' + (i + 1), game: g.id, title, category, price: price + i * 20,
        stock: 8, seller: ['NordFox', 'Orbit', 'KeyHouse'][i % 3],
        description: 'Пример предложения для заполнения витрины. Замените его актуальными данными.',
        status: 'published', created: new Date().toISOString(), sample: true };
    }),
    orders: [], tickets: []
  };
}
