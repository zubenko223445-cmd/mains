const platformOptions = ['PC', 'PlayStation', 'Xbox', 'Nintendo Switch', 'Android', 'iOS', 'Другая'];
const regionOptions = ['Европа', 'Северная Америка', 'Южная Америка', 'Азия', 'Океания', 'СНГ', 'Другой регион'];
const select = (key, label, options, placeholder = 'Выберите') => ({ key, label, type: 'select', options, placeholder });
const text = (key, label, placeholder = '') => ({ key, label, type: 'text', placeholder, maxLength: 120 });
const number = (key, label, placeholder = '') => ({ key, label, type: 'number', placeholder, min: 0, max: 100000000 });
const textarea = (key, label, placeholder = '') => ({ key, label, type: 'textarea', placeholder, maxLength: 500 });

const exactAccountFields = {
  'Genshin Impact': [select('region', 'Сервер Genshin Impact', ['Европа', 'Америка', 'Азия', 'TW / HK / MO']), number('adventureRank', 'Ранг приключений', 'Например, 58'), number('rareCharacters', 'Количество легендарных персонажей'), textarea('keyCharacters', 'Персонажи и оружие', 'Укажите главных персонажей, созвездия и оружие')],
  'Honkai: Star Rail': [select('region', 'Сервер Honkai: Star Rail', ['Европа', 'Америка', 'Азия', 'TW / HK / MO']), number('trailblazeLevel', 'Уровень Освоения'), number('rareCharacters', 'Количество персонажей 5★'), textarea('keyCharacters', 'Персонажи и конусы', 'Укажите ключевых персонажей и световые конусы')],
  'Zenless Zone Zero': [select('region', 'Сервер Zenless Zone Zero', ['Европа', 'Америка', 'Азия', 'TW / HK / MO']), number('interKnotLevel', 'Уровень Интернота'), number('rareAgents', 'Количество агентов S-ранга'), textarea('keyAgents', 'Агенты и амплификаторы', 'Укажите основных агентов и амплификаторы')],
  'Fortnite': [select('platform', 'Платформа Fortnite', platformOptions), select('region', 'Регион Fortnite', regionOptions), number('accountLevel', 'Уровень аккаунта'), number('skins', 'Количество обликов'), textarea('rareItems', 'Редкие предметы', 'Укажите редкие облики и предметы')],
  'Valorant': [select('region', 'Регион Valorant', ['Европа', 'Северная Америка', 'Бразилия', 'Латинская Америка', 'Тихоокеанский']), text('rank', 'Ранг Valorant', 'Например, Ascendant 2'), number('accountLevel', 'Уровень аккаунта'), number('skins', 'Количество обликов оружия')],
  'Dota 2': [select('region', 'Регион Dota 2', regionOptions), text('rank', 'Медаль / ранг', 'Например, Divine'), number('mmr', 'Рейтинг MMR'), number('behaviorScore', 'Порядочность')],
  'Counter-Strike 2': [select('platform', 'Платформа', ['Steam']), select('prime', 'Статус Prime', ['Есть', 'Нет']), number('premierRating', 'Рейтинг Premier'), number('inventoryValue', 'Примерная стоимость инвентаря, ₽'), textarea('accountNotes', 'Особенности аккаунта', 'Укажите ограничения и важные детали')],
  'Apex Legends': [select('platform', 'Платформа Apex Legends', ['PC', 'PlayStation', 'Xbox', 'Nintendo Switch']), select('region', 'Регион Apex Legends', regionOptions), text('rank', 'Ранг сезона', 'Например, Diamond'), number('accountLevel', 'Уровень аккаунта'), number('heirlooms', 'Наборы наследия')],
  'PUBG': [select('platform', 'Платформа PUBG', ['PC', 'PlayStation', 'Xbox', 'Android', 'iOS']), select('region', 'Регион PUBG', regionOptions), text('rank', 'Текущий ранг'), number('accountLevel', 'Уровень аккаунта'), number('skins', 'Количество обликов')],
  'Minecraft': [select('edition', 'Издание Minecraft', ['Java', 'Bedrock', 'Java + Bedrock']), select('accountType', 'Тип аккаунта', ['Microsoft', 'Mojang Legacy', 'Другое']), text('nickname', 'Игровой ник'), textarea('accountNotes', 'Косметика и особенности', 'Укажите плащи, редкие предметы и ограничения')],
  'Roblox': [number('robux', 'Баланс Robux'), number('accountLevel', 'Уровень / прогресс'), number('limiteds', 'Количество Limited-предметов'), textarea('accountNotes', 'Игры и особенности аккаунта', 'Укажите основные игры, предметы и ограничения')],
  'League of Legends': [select('region', 'Регион League of Legends', ['EUW', 'EUNE', 'NA', 'KR', 'BR', 'LAN', 'Другой']), text('rank', 'Ранг текущего сезона', 'Например, Emerald'), number('level', 'Уровень аккаунта'), number('champions', 'Количество чемпионов'), number('skins', 'Количество обликов')],
  'World of Warcraft': [select('region', 'Регион World of Warcraft', ['Европа', 'Америка', 'Азия']), text('realm', 'Игровой мир'), text('classLevel', 'Класс и уровень персонажа'), text('progress', 'Прогресс рейдов / подземелий')],
  'Grand Theft Auto V': [select('platform', 'Платформа GTA V', ['PC', 'PlayStation', 'Xbox']), number('rank', 'Ранг персонажа'), text('balance', 'Баланс игровой валюты'), textarea('accountNotes', 'Имущество и прогресс', 'Укажите транспорт, недвижимость и важные детали')],
  'GTA 5': [select('platform', 'Платформа GTA 5', ['PC', 'PlayStation', 'Xbox']), number('rank', 'Ранг персонажа'), text('balance', 'Баланс игровой валюты'), textarea('accountNotes', 'Имущество и прогресс', 'Укажите транспорт, недвижимость и важные детали')],
  'Rust': [select('platform', 'Платформа Rust', ['PC', 'PlayStation', 'Xbox']), text('hours', 'Часы в игре'), number('skins', 'Количество предметов в инвентаре'), textarea('accountNotes', 'Особенности аккаунта', 'Укажите блокировки, регион и важные детали')]
};

function familyAccountFields(gameName) {
  const name = gameName || 'игры';
  if (/(genshin|honkai|zenless|wuthering|tower of fantasy|arknights|blue archive|reverse: 1999|summoners war)/i.test(name)) {
    return [select('region', `Сервер ${name}`, regionOptions), number('accountLevel', `Уровень / прогресс ${name}`), number('rareUnits', 'Количество редких персонажей'), textarea('keyUnits', 'Персонажи и предметы', `Укажите основные отряды и ценные предметы ${name}`)];
  }
  if (/(dota|league of legends|league of legends: wild rift|mobile legends|smite|heroes of the storm|honor of kings)/i.test(name)) {
    return [select('region', `Регион ${name}`, regionOptions), text('rank', `Ранг в ${name}`, 'Укажите лигу и дивизион'), number('accountLevel', 'Уровень аккаунта'), number('heroes', 'Количество героев / чемпионов')];
  }
  if (/(valorant|counter.?strike|cs2|apex|fortnite|pubg|call of duty|overwatch|rainbow six|escape from tarkov|battlefield)/i.test(name)) {
    return [select('platform', `Платформа ${name}`, platformOptions), select('region', `Регион ${name}`, regionOptions), text('rank', `Ранг / рейтинг ${name}`, 'Укажите текущий ранг'), number('accountLevel', 'Уровень аккаунта'), number('skins', 'Количество обликов / предметов')];
  }
  if (/(world of warcraft|final fantasy|elder scrolls|black desert|guild wars|lost ark|albion|runescape|aion|eve online|new world|lineage|archeage|tera|metin)/i.test(name)) {
    return [select('region', `Регион ${name}`, regionOptions), text('realm', `Сервер / мир ${name}`, 'Укажите название'), text('character', 'Класс и уровень персонажа'), textarea('progress', 'Прогресс аккаунта', `Укажите персонажей, достижения и прогресс ${name}`)];
  }
  if (/(minecraft|roblox|terraria|palworld|ark:|satisfactory|rust|dayz|gta|red dead|the sims)/i.test(name)) {
    return [select('platform', `Платформа ${name}`, platformOptions), text('accountLevel', `Уровень / прогресс ${name}`), number('inventory', 'Количество предметов / дополнений'), textarea('accountNotes', `Особенности аккаунта ${name}`, 'Укажите содержимое, ограничения и способ передачи')];
  }
  return [select('platform', `Платформа ${name}`, platformOptions), select('region', `Регион ${name}`, regionOptions), text('accountLevel', `Уровень / прогресс ${name}`), textarea('accountNotes', `Особенности аккаунта ${name}`, `Опишите прогресс, состав и ограничения аккаунта ${name}`)];
}

export function gameListingFieldSchema(gameName, category) {
  if (category === 'Аккаунты') return exactAccountFields[gameName] || familyAccountFields(gameName);
  if (category === 'Валюта') return [select('region', `Регион ${gameName}`, regionOptions), number('amount', 'Количество валюты'), text('delivery', 'Способ выдачи', 'Например, обмен или внутриигровая почта')];
  if (category === 'Предметы') return [select('region', `Сервер / регион ${gameName}`, regionOptions), number('amount', 'Количество предметов'), text('delivery', 'Способ передачи')];
  if (category === 'Ключи') return [select('platform', `Платформа ${gameName}`, platformOptions), select('region', 'Регион активации', regionOptions), select('activation', 'Тип активации', ['Ключ', 'Подарок', 'Активация на аккаунте'])];
  if (category === 'Подписки') return [select('platform', `Платформа ${gameName}`, platformOptions), select('region', 'Регион подписки', regionOptions), select('duration', 'Срок', ['1 месяц', '3 месяца', '6 месяцев', '12 месяцев', 'Другой'])];
  if (category === 'Услуги' || category === 'Бустинг') return [select('platform', `Платформа ${gameName}`, platformOptions), text('serviceScope', 'Что входит в услугу', 'Кратко опишите результат'), text('timeframe', 'Срок выполнения', 'Например, 1–2 дня')];
  return [select('platform', `Платформа ${gameName}`, platformOptions), textarea('offerDetails', `Детали предложения для ${gameName}`, 'Укажите состав, условия и способ передачи')];
}

export function renderGameListingFields(container, gameName, category, values = {}) {
  const schema = gameListingFieldSchema(gameName, category);
  container.replaceChildren();
  container.hidden = schema.length === 0;
  if (!schema.length) return;
  container.append(Object.assign(document.createElement('h3'), { className: 'dynamic-fields-title', textContent: `Параметры ${gameName || 'предложения'}` }));
  const grid = document.createElement('div'); grid.className = 'dynamic-fields-grid';
  for (const field of schema) {
    const label = document.createElement('label'); label.className = 'dynamic-field';
    const caption = document.createElement('span'); caption.textContent = field.label; label.append(caption);
    let input;
    if (field.type === 'select') {
      input = document.createElement('select');
      input.append(new Option(field.placeholder || 'Выберите', ''));
      for (const value of field.options) input.append(new Option(value, value));
    } else if (field.type === 'textarea') {
      input = document.createElement('textarea'); input.rows = 2;
    } else {
      input = document.createElement('input'); input.type = field.type;
      if (field.min !== undefined) input.min = String(field.min);
      if (field.max !== undefined) input.max = String(field.max);
    }
    input.dataset.gameField = field.key;
    input.maxLength = field.maxLength || 160;
    input.placeholder = field.placeholder || '';
    input.value = values[field.key] ?? '';
    label.append(input); grid.append(label);
  }
  container.append(grid);
}

export function collectGameListingFields(container) {
  return Object.fromEntries([...container.querySelectorAll('[data-game-field]')]
    .map(input => [input.dataset.gameField, String(input.value || '').trim()]).filter(([, value]) => value));
}

export function validateGameListingFields(values, gameName, category) {
  if (values == null) return {};
  if (typeof values !== 'object' || Array.isArray(values)) throw new Error('Проверьте параметры игры.');
  const schema = new Map(gameListingFieldSchema(gameName, category).map(field => [field.key, field]));
  const result = {};
  for (const [key, raw] of Object.entries(values)) {
    const field = schema.get(key);
    if (!field || typeof raw !== 'string') throw new Error('Параметры не соответствуют выбранной игре.');
    const value = raw.trim();
    if (value.length > (field.maxLength || 160)) throw new Error(`Слишком длинное значение поля «${field.label}».`);
    if (field.type === 'select' && value && !field.options.includes(value)) throw new Error(`Выберите допустимое значение поля «${field.label}».`);
    if (field.type === 'number' && value && (!/^\d+(?:\.\d+)?$/.test(value) || Number(value) < (field.min ?? 0) || Number(value) > (field.max ?? 100000000))) {
      throw new Error(`Проверьте значение поля «${field.label}».`);
    }
    if (value) result[key] = value;
  }
  return result;
}
