import { exportCampaignVideo } from './brand/export-video.js';
import { preview } from './deployment.js';
import { initSellerWorkspace } from './seller-workspace.js';
import { renderGameListingFields, collectGameListingFields, gameListingFieldSchema } from './game-listing-fields.js';

const $ = s => document.querySelector(s);
const node = (tag, cls, text) => {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (text !== undefined) el.textContent = text;
  return el;
};
const button = (label, fn, cls = '') => {
  const el = node('button', cls, label);
  el.type = 'button'; el.onclick = fn; return el;
};
let displayCurrency = localStorage.getItem('kvestli-currency') || 'RUB';
let usdRate = null, usdRateDate = '';
const money = n => {
  const amount = displayCurrency === 'USD' && usdRate ? Number(n) * usdRate : Number(n);
  return new Intl.NumberFormat(displayCurrency === 'USD' ? 'en-US' : 'ru-RU', {
    style: 'currency', currency: displayCurrency, maximumFractionDigits: displayCurrency === 'USD' ? 2 : 2
  }).format(amount);
};
const date = value => new Date(value).toLocaleString('ru-RU', { dateStyle: 'short', timeStyle: 'short' });
const statusNames = { published: 'Опубликовано', pending: 'На проверке', rejected: 'Отклонено', hidden: 'Скрыто',
  new: 'Новый', processing: 'В работе', completed: 'Завершён', cancelled: 'Отменён', open: 'Открыто', closed: 'Закрыто' };
let state = { games: [], categories: [], listings: [], orders: [], tickets: [] };
let panelRole = sessionStorage.getItem('kvestli-panel-role') || '';
let panelKey = sessionStorage.getItem('kvestli-panel-key') || '';
let searchHistory = [];
try { searchHistory = JSON.parse(localStorage.getItem('kvestli-search-history') || '[]'); if (!Array.isArray(searchHistory)) searchHistory = []; }
catch { searchHistory = []; }
const sellerWorkspace = initSellerWorkspace({ getState: () => state, toast, money });
let cart = [], orderIds = [], ticketIds = [], favorites = [], favoriteGameIds = [], recentGameIds = [], page = 0, gamePage = 0, ownerTab = 'listings', modTab = 'pending', editing = '', offerMode = 'all', selectedSellerName = '';
let receipts = [];
let ticketReceipts = [];
let toastTimer;
function toast(message) {
  const el = $('#toast'); el.textContent = message; el.hidden = false;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.hidden = true, 3200);
}
try {
  cart = JSON.parse(localStorage.getItem('lotbox-cart') || '[]');
  orderIds = JSON.parse(localStorage.getItem('lotbox-orders') || '[]');
  ticketIds = JSON.parse(localStorage.getItem('lotbox-tickets') || '[]');
  receipts = JSON.parse(localStorage.getItem('lotbox-receipts') || '[]');
  ticketReceipts = JSON.parse(localStorage.getItem('lotbox-ticket-receipts') || '[]');
  favorites = JSON.parse(localStorage.getItem('kvestli-favorites') || '[]');
  favoriteGameIds = JSON.parse(localStorage.getItem('kvestli-favorite-games') || '[]');
  recentGameIds = JSON.parse(localStorage.getItem('kvestli-recent-games') || '[]');
  if (!Array.isArray(cart)) cart = [];
  if (!Array.isArray(orderIds)) orderIds = [];
  if (!Array.isArray(ticketIds)) ticketIds = [];
  if (!Array.isArray(receipts)) receipts = [];
  if (!Array.isArray(ticketReceipts)) ticketReceipts = [];
  if (!Array.isArray(favorites)) favorites = [];
  if (!Array.isArray(favoriteGameIds)) favoriteGameIds = [];
  if (!Array.isArray(recentGameIds)) recentGameIds = [];
} catch { cart = []; orderIds = []; ticketIds = []; receipts = []; ticketReceipts = []; favorites = []; favoriteGameIds = []; recentGameIds = []; }
function remember() {
  try {
    localStorage.setItem('lotbox-cart', JSON.stringify(cart));
    localStorage.setItem('lotbox-orders', JSON.stringify(orderIds));
    localStorage.setItem('lotbox-tickets', JSON.stringify(ticketIds));
    localStorage.setItem('lotbox-receipts', JSON.stringify(receipts));
    localStorage.setItem('lotbox-ticket-receipts', JSON.stringify(ticketReceipts));
    localStorage.setItem('kvestli-favorites', JSON.stringify(favorites));
    localStorage.setItem('kvestli-favorite-games', JSON.stringify(favoriteGameIds));
    localStorage.setItem('kvestli-recent-games', JSON.stringify(recentGameIds));
  } catch { /* Browser storage may be unavailable. */ }
}
async function refresh() {
  if (panelRole && panelKey && ['owner','moderator'].includes(panelRole)) {
    try {
      const panel = await fetch('/api/panel', { headers: { Authorization: 'Bearer ' + panelKey } });
      if (panel.ok) { state = await panel.json(); $('#connection').hidden = true; return; }
      sessionStorage.removeItem('kvestli-panel-role'); sessionStorage.removeItem('kvestli-panel-key');
      panelRole = ''; panelKey = '';
    } catch { /* Continue with the public catalog if the panel is offline. */ }
  }
  let response = await fetch(preview ? '/api/catalog' : '/api/state');
  if (preview && !response.ok) response = await fetch('/catalog-preview.json');
  if (!response.ok) throw new Error('Сервер недоступен.');
  state = await response.json();
  if (preview && state.database) {
    $('#connection').hidden = true;
  } else if (preview) {
    $('#connection').hidden = false;
    $('#connection').textContent = 'Облачная база недоступна. Показана сохранённая витрина.';
  }
  if (!preview) $('#connection').hidden = true;
}
async function mutate(payload) {
  const panelAction = payload.type === 'settings.update' || payload.type === 'order.status' ||
    payload.type === 'ticket.reply' || payload.type === 'listing.create' ||
    payload.type === 'listing.update' || payload.type === 'listing.status' || payload.type === 'listing.aiReview';
  if (panelAction && panelKey && panelRole) {
    const response = await fetch('/api/panel', { method: 'POST', headers: {
      'Content-Type': 'application/json', Authorization: 'Bearer ' + panelKey
    }, body: JSON.stringify(payload) });
    const body = await response.json();
    if (!response.ok) throw new Error(body.error || 'Не удалось сохранить.');
    await refresh(); return body.result;
  }
  const endpoint = preview ? (payload.type === 'order.create' ? '/api/orders' : payload.type === 'ticket.create' ? '/api/tickets' : '') : '/api/action';
  if (!endpoint || (preview && !state.database)) throw new Error('Облачная база недоступна.');
  const response = await fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
  const body = await response.json();
  if (!response.ok) throw new Error(body.error || 'Не удалось сохранить.');
  await refresh(); return body.result;
}
function guarded(fn) {
  return async (...args) => {
    try { await fn(...args); } catch (e) { toast(e.message || 'Произошла ошибка.'); }
  };
}
function game(id) { return state.games.find(g => g.id === Number(id)); }
function listing(id) { return state.listings.find(l => l.id === id); }
let coverSerial = 0;
function coverDecoration(id, name = '') {
  const n = Number(id) || 0, hue = (n * 43 + 245) % 360, key = 'cover-gradient-' + (++coverSerial);
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 400 220');
  svg.setAttribute('class', 'cover-decoration');
  svg.setAttribute('aria-hidden', 'true');
  const shapes = [
    '<path d="m284 28 53 61-53 94-53-94Z"/><path d="m284 28 14 61-14 94-14-94Z" fill-opacity=".32"/>',
    '<circle cx="281" cy="95" r="52"/><ellipse cx="281" cy="95" rx="83" ry="22" transform="rotate(-24 281 95)" fill="none" stroke="currentColor" stroke-width="3"/>',
    '<path d="m281 34 59 33-59 34-59-34Z"/><path d="m222 67 59 34v65l-59-34Z" fill-opacity=".42"/><path d="m281 101 59-34v65l-59 34Z" fill-opacity=".72"/>',
    '<path d="m281 32 63 63-63 63-63-63Z"/><path d="m281 54 41 41-41 41-41-41Z" fill-opacity=".35"/>'
  ];
  const motif = /space|star|galaxy|orbit|cosmic|honkai/i.test(name) ? 1 :
    /craft|builder|block|city|simulator/i.test(name) ? 2 : n % shapes.length;
  svg.innerHTML = '<defs><linearGradient id="' + key + '" x2="1" y2="1"><stop stop-color="hsl(' + hue + ' 90% 80%)"/><stop offset="1" stop-color="hsl(' + ((hue + 45) % 360) + ' 75% 52%)"/></linearGradient>' +
    '<radialGradient id="' + key + '-glow"><stop stop-color="hsl(' + hue + ' 85% 72%)" stop-opacity=".6"/><stop offset="1" stop-color="hsl(' + hue + ' 80% 50%)" stop-opacity="0"/></radialGradient></defs>' +
    '<ellipse cx="280" cy="94" rx="135" ry="110" fill="url(#' + key + '-glow)"/>' +
    '<g stroke="currentColor" opacity=".15" fill="none"><path d="M0 44h400M0 88h400M0 132h400M0 176h400M48 0v220M96 0v220M144 0v220M192 0v220M240 0v220M288 0v220M336 0v220M384 0v220"/><circle cx="281" cy="95" r="88"/><circle cx="281" cy="95" r="70"/></g>' +
    '<path d="M0 174 58 140 103 158 165 120 228 160 303 133 400 162v58H0Z" fill="hsl(' + hue + ' 45% 24%)" opacity=".6"/>' +
    '<g fill="url(#' + key + ')" color="hsl(' + hue + ' 80% 78%)">' + shapes[motif] + '</g>' +
    '<g fill="currentColor" opacity=".7"><circle cx="181" cy="44" r="2"/><circle cx="360" cy="43" r="2"/><path d="m209 75 2 6 6 2-6 2-2 6-2-6-6-2 6-2Z"/></g>';
  return svg;
}
function cover(g) {
  const box = node('div', 'cover');
  if (g?.artStyle === 'icon') box.classList.add('icon-art');
  box.style.setProperty('--cover-hue', String(((g?.id || 0) * 43 + 245) % 360));
  box.append(coverDecoration(g?.id, g?.name));
  const src = g?.image ? (/^https:\/\//i.test(g.image) ? g.image : '/' + g.image) : '';
  if (src) {
    const image = node('img'); image.alt = ''; image.loading = 'lazy';
    image.onload = () => box.classList.add('has-art');
    let fallback = g.imageFallback;
    image.onerror = () => {
      if (fallback) { const next = fallback; fallback = ''; image.src = next; return; }
      image.remove(); box.classList.remove('has-art');
    };
    image.src = src; box.append(image);
  }
  box.append(node('span', 'cover-name', g?.name || 'Игра')); return box;
}
function listingCover(l) {
  const box = cover(game(l.game));
  if (l.image) {
    box.querySelector('img')?.remove();
    box.classList.remove('has-art');
    const image = node('img'); image.alt = ''; image.loading = 'lazy';
    image.onload = () => box.classList.add('has-art');
    image.onerror = () => { image.remove(); box.classList.remove('has-art'); };
    image.src = l.image; box.append(image);
  }
  return box;
}
function empty(message) { return node('div', 'empty muted', message); }
function option(select, value, label) { select.add(new Option(label, value)); }
function fillOptions() {
  for (const c of state.categories) {
    option($('#category'), c, c); option($('#listing-form').elements.category, c, c);
  }
  const chips = $('#category-chips');
  for (const c of ['', ...state.categories]) {
    const chip = button(c || 'Все предложения', () => {
      $('#category').value = c; page = 0; renderShop();
    }, 'category-chip');
    chip.dataset.category = c; chips.append(chip);
  }
  for (const g of state.games) {
    option($('#game-filter'), g.id, g.name); option($('#listing-form').elements.game, g.id, g.name);
  }
  $('#header-game-search').placeholder = 'Поиск по ' + state.games.length + ' играм';
  refreshOwnerGameFields();
}
function refreshOwnerGameFields(values = null) {
  const form = $('#listing-form');
  if (!form || !$('#owner-game-fields')) return;
  const game = state.games.find(g => g.id === Number(form.elements.game.value));
  renderGameListingFields($('#owner-game-fields'), game?.name || '', form.elements.category.value,
    values || collectGameListingFields($('#owner-game-fields')));
}
function updateCartCount() { const count = $('#cart-count'); if (count) count.textContent = cart.reduce((n, x) => n + x.quantity, 0); }
function addToCart(id) {
  const l = listing(id); if (!l || !l.stock) return toast('Товар закончился.');
  const entry = cart.find(x => x.id === id);
  if ((entry?.quantity || 0) >= l.stock) return toast('Достигнут доступный остаток.');
  if (entry) entry.quantity++; else cart.push({ id, quantity: 1 });
  remember(); updateCartCount(); toast('Добавлено в корзину');
}
function product(l) {
  const card = node('article', 'product');
  const g = game(l.game);
  const artwork = listingCover(l); artwork.classList.add('product-cover');
  artwork.style.setProperty('--cover-hue', String((l.game * 43 + 245) % 360));
  const availability = node('span', 'availability', l.stock ? 'В наличии' : 'Нет в наличии');
  if (!l.stock) availability.classList.add('sold-out');
  artwork.append(availability); card.append(artwork);
  const body = node('div', 'product-body');
  const labels = node('div', 'product-labels');
  labels.append(node('span', 'tag', l.category));
  labels.append(node('span', 'tag deal-tag', l.dealType === 'rent' ? 'Аренда' : 'Продажа'));
  if (l.server) labels.append(node('span', 'tag server-tag', l.server));
  if (l.autoDelivery) labels.append(node('span', 'tag delivery-tag', 'Автовыдача'));
  if (l.sample) labels.append(node('span', 'sample-label', 'Пример'));
  const favorite = button(favorites.includes(l.id) ? '♥' : '♡', () => {
    favorites = favorites.includes(l.id) ? favorites.filter(id => id !== l.id) : [...favorites, l.id];
    remember(); renderShop(); if (!$('#favorites-view').hidden) renderFavorites();
    toast(favorites.includes(l.id) ? 'Добавлено в избранное' : 'Удалено из избранного');
  }, 'favorite-button');
  favorite.setAttribute('aria-label', favorites.includes(l.id) ? 'Убрать из избранного' : 'Добавить в избранное');
  favorite.setAttribute('aria-pressed', String(favorites.includes(l.id)));
  artwork.append(favorite);
  const seller = node('div', 'seller-info');
  seller.append(node('span', 'seller-avatar', l.seller.slice(0, 1).toUpperCase()),
    node('span', '', l.seller));
  body.append(labels, node('h3', '', l.title), seller);
  const bottom = node('div', 'product-bottom');
  const price = node('div', 'price-block');
  price.append(node('span', 'price-caption', 'Цена'), node('strong', 'price', money(l.price)));
  const open = button('Подробнее →', () => detail(l), 'detail-button');
  bottom.append(price, open);
  body.append(bottom); card.append(body); return card;
}
function detail(l) {
  const box = $('#product-detail'); box.replaceChildren();
  const layout = node('div', 'checkout-layout'), main = node('div', 'checkout-main'), sellerPanel = node('aside', 'checkout-seller-panel');
  const cover = listingCover(l); cover.classList.add('checkout-cover');
  const info = node('div', 'checkout-listing-info');
  const title = game(l.game)?.name || 'Игровое предложение';
  info.append(node('span', 'kicker', 'ОФОРМЛЕНИЕ ЗАКАЗА'), node('h2', '', l.title));
  const facts = node('div', 'checkout-facts');
  for (const [label, value] of [['Игра', title], ['Категория', l.category], ['Сервер', l.server || 'Не указан'], ['Тип', l.dealType === 'rent' ? 'Аренда' : 'Продажа']]) {
    const item = node('div', 'checkout-fact'); item.append(node('span', '', label), node('strong', '', value)); facts.append(item);
  }
  info.append(facts, node('h3', 'checkout-subheading', 'Описание'), node('p', 'checkout-description', l.description));
  const gameFields = Object.entries(l.gameFields || {});
  if (gameFields.length) {
    const attributes = node('dl', 'checkout-game-attributes');
    const selectedGame = game(l.game)?.name || '';
    const labels = new Map(gameListingFieldSchema(selectedGame, l.category).map(field => [field.key, field.label]));
    for (const [key, value] of gameFields) {
      const row = node('div', 'checkout-game-attribute');
      row.append(node('dt', '', labels.get(key) || key), node('dd', '', String(value)));
      attributes.append(row);
    }
    info.append(node('h3', 'checkout-subheading', 'Характеристики предложения'), attributes);
  }
  if (l.autoDelivery) info.append(node('span', 'checkout-fast-tag', '⚡ Автоматическая доставка'));
  if (l.autoDelivery) info.append(node('p', 'notice delivery-status-note', 'Продавец отметил автоматическую выдачу. Передача данных станет доступна после подключения оплаты и защищённого подтверждения заказа.'));
  const payment = node('section', 'payment-section');
  payment.append(node('h3', 'checkout-subheading', 'Способ оплаты'), node('p', 'muted payment-note', 'Оплата пока не подключена. Способы станут доступны после настройки платёжного сервиса.'));
  const methods = [
    ['▰','Банковская карта RU'],['▰','СБП (оплата по QR)'],['●','Apple Pay'],['G','Google Pay'],
    ['▰','Банковская карта BY'],['▰','ЕРИП (Беларусь)'],['◇','USDT TRC20'],['Ł','Litecoin']
  ];
  const methodList = node('div', 'payment-method-list');
  for (const [icon, name] of methods) {
    const row = node('button', 'payment-method', ''); row.type = 'button'; row.disabled = true;
    row.append(node('span', 'payment-method-icon', icon), node('span', 'payment-method-name', name), node('span', 'payment-method-state', 'Недоступно'));
    methodList.append(row);
  }
  payment.append(methodList);
  const quantitySection = node('section', 'checkout-quantity-section');
  const multiple = button('Купить несколько штук', () => { quantityWrap.hidden = false; quantity.focus(); }, 'checkout-multiple');
  const quantityWrap = node('div', 'checkout-quantity-row'); quantityWrap.hidden = true;
  const quantityLabel = node('label', '', 'Количество');
  const quantity = node('input'); quantity.type = 'number'; quantity.min = '1'; quantity.max = String(Math.max(1, l.stock)); quantity.step = '1'; quantity.value = '1'; quantity.setAttribute('aria-label','Количество товара'); quantityLabel.append(quantity);
  const total = node('strong', 'checkout-total', money(l.price));
  quantity.oninput = () => { const amount = Math.max(1, Math.min(l.stock || 1, Math.floor(Number(quantity.value) || 1))); quantity.value = String(amount); total.textContent = money(l.price * amount); };
  quantityWrap.append(quantityLabel, node('span', 'checkout-times', '×'), total);
  quantitySection.append(multiple, quantityWrap);
  const buy = button('Купить', () => {
    const count = Math.max(1, Math.min(l.stock || 1, Math.floor(Number(quantity.value) || 1)));
    summary.replaceChildren(node('span','kicker','ПРОВЕРЬТЕ ДЕТАЛИ'),node('h2','','Подтверждение заказа'));
    for (const [label, value] of [['Игра',title],['Категория',l.category],['Продавец',l.seller],['Количество',String(count)],['Сумма',money(l.price*count)]]) {
      const row = node('p','confirmation-row'); row.append(node('span','',label),node('strong','',value)); summary.append(row);
    }
    summary.append(node('p','notice','Платёжный сервис не подключён, поэтому заказ и списание средств пока недоступны.'));
    buy.hidden = true; confirmationActions.hidden = false; payment.hidden = true; quantitySection.hidden = true;
  }, 'primary checkout-buy');
  if (!l.stock) buy.disabled = true;
  const confirmationActions = node('div', 'checkout-confirmation-actions'); confirmationActions.hidden = true;
  const back = button('← Назад к предложению', () => { summary.hidden = true; payment.hidden = false; quantitySection.hidden = false; buy.hidden = false; confirmationActions.hidden = true; }, 'checkout-back');
  const pay = button('Оплатить ' + money(l.price), () => {}, 'primary'); pay.disabled = true;
  confirmationActions.append(back, pay);
  const summary = node('section', 'checkout-confirmation'); summary.hidden = true;
  main.append(cover, info, payment, quantitySection, buy, confirmationActions, summary);
  const avatar = node('div', 'checkout-seller-avatar', l.seller.slice(0,1).toUpperCase());
  const online = l.sellerOnline === true;
  const sellerHead = node('div','checkout-seller-head','');
  const sellerLink = button(l.seller, () => { selectedSellerName = l.seller; $('#product-dialog').close(); location.hash = 'seller-profile'; }, 'checkout-seller-link');
  sellerHead.append(avatar, sellerLink);
  sellerPanel.append(sellerHead, node('span',online?'seller-online':'seller-offline',online?'Онлайн':'Продавец'));
  sellerPanel.append(node('div','checkout-seller-rating','Рейтинг продавца появится после подключения отзывов.'), node('div','checkout-chat-placeholder','Переписка с продавцом станет доступна после подключения аккаунтов.'));
  layout.append(main,sellerPanel); box.append(layout);
  const source = game(l.game)?.storeUrl;
  if (source && /^https:\/\/apps\.apple\.com\//i.test(source)) {
    const link = node('a', 'art-source', 'Страница игры в App Store ↗');
    link.href = source; link.target = '_blank'; link.rel = 'noopener'; main.append(link);
  }
  const report = button('Пожаловаться на объявление', guarded(async () => {
    const email = prompt('Почта для ответа поддержки');
    if (!email) return;
    const ticket = await mutate({ type: 'ticket.create', email, subject: 'Жалоба на объявление ' + l.id,
      message: 'Объявление «' + l.title + '» продавца «' + l.seller + '». Опишите причину жалобы.' });
    ticketIds.unshift(ticket.id); ticketReceipts.unshift(ticket); remember(); $('#product-dialog').close(); toast('Жалоба отправлена модератору');
  }));
  box.append(report);
  const similar = state.listings.filter(item => item.status === 'published' && item.id !== l.id && (item.category === l.category || item.game === l.game)).slice(0, 3);
  if (similar.length) {
    box.append(node('h3', 'similar-heading', 'Похожие предложения'));
    const related = node('div', 'similar-products');
    for (const item of similar) related.append(button(item.title + ' · ' + money(item.price), () => detail(item), 'similar-product'));
    box.append(related);
  }
  $('#product-dialog').showModal();
}
function renderFavorites() {
  const items = favorites.map(id => listing(id)).filter(item => item?.status === 'published');
  $('#favorites-grid').replaceChildren(...(items.length ? items.map(product) : [empty('Пока ничего нет. Нажми ♡ на карточке предложения, чтобы сохранить его.')] ));
}
function renderShop() {
  const q = $('#search').value.trim().toLocaleLowerCase(), cat = $('#category').value, g = $('#game-filter').value;
  const min = $('#price-min').value === '' ? 0 : Number($('#price-min').value);
  const max = $('#price-max').value === '' ? Infinity : Number($('#price-max').value);
  const gameSelected = g !== '';
  const selectedGame = gameSelected ? game(Number(g)) : null;
  $('#shop-view').classList.toggle('game-selected', gameSelected);
  const gamePanel = $('#game-market-panel');
  gamePanel.hidden = !gameSelected;
  if (selectedGame) {
    $('#game-market-title').textContent = selectedGame.name;
    const categoryRoot = $('#game-market-categories');
    const gameListings = state.listings.filter(item => item.status === 'published' && item.game === Number(g));
    const categories = state.categories;
    categoryRoot.replaceChildren(...(categories.length ? categories.map(category => {
      const link = button(category, () => { $('#category').value = $('#category').value === category ? '' : category; page = 0; renderShop(); }, 'game-market-category');
      if ($('#category').value === category) link.setAttribute('aria-current', 'page');
      return link;
    }) : [node('span', 'game-market-empty-category', 'Категории появятся вместе с предложениями')]));
    const servers = [...new Set(gameListings.map(item => item.server).filter(Boolean))].sort((a,b) => a.localeCompare(b, 'ru'));
    const serverSelect = $('#game-server-filter'), serverValue = serverSelect.value;
    serverSelect.replaceChildren(new Option('Все серверы', ''), ...servers.map(server => new Option(server, server)));
    serverSelect.value = servers.includes(serverValue) ? serverValue : '';
    document.querySelectorAll('[data-offer-mode]').forEach(item => item.setAttribute('aria-pressed', String(item.dataset.offerMode === offerMode)));
  }
  $('#category-chips').querySelectorAll('button').forEach(b => {
    b.setAttribute('aria-pressed', String(b.dataset.category === cat));
  });
  const descriptionQuery = gameSelected ? $('#game-description-search').value.trim().toLocaleLowerCase() : '';
  const combinedQuery = [q, descriptionQuery].filter(Boolean).join(' ');
  const items = state.listings.filter(l => l.status === 'published' && (!cat || l.category === cat)
    && (g === '' || l.game === Number(g)) && l.price >= min && l.price <= max
    && (!gameSelected || !$('#game-server-filter').value || l.server === $('#game-server-filter').value)
    && (!gameSelected || offerMode === 'all' || (l.dealType || 'sale') === offerMode)
    && (!gameSelected || !$('#game-online-filter').checked || l.sellerOnline === true)
    && (!gameSelected || !$('#game-auto-filter').checked || l.autoDelivery === true)
    && (l.title + ' ' + l.description + ' ' + game(l.game)?.name + ' ' + l.seller).toLocaleLowerCase().includes(combinedQuery));
  const sort = $('#sort').value;
  if (sort === 'low') items.sort((a, b) => a.price - b.price);
  if (sort === 'high') items.sort((a, b) => b.price - a.price);
  const pages = Math.max(1, Math.ceil(items.length / 12)); page = Math.min(page, pages - 1);
  $('#product-grid').replaceChildren(...(items.length ? items.slice(page * 12, page * 12 + 12).map(product) : [empty('Предложения не найдены.')]));
  $('#result-count').textContent = 'Предложений · ' + items.length;
  $('#page-label').textContent = (page + 1) + ' / ' + pages;
  $('#prev').disabled = page === 0; $('#next').disabled = page + 1 >= pages;
}
function openGame(gameId, category = '') {
  recentGameIds = [Number(gameId), ...recentGameIds.filter(id => Number(id) !== Number(gameId))].slice(0, 8);
  remember();
  $('#game-filter').value = String(gameId); $('#category').value = category; $('#search').value = '';
  page = 0;
  if (location.hash === '#shop') renderShop(); else location.hash = 'shop';
}
function toggleGameFavorite(gameId) {
  const id = Number(gameId);
  favoriteGameIds = favoriteGameIds.includes(id) ? favoriteGameIds.filter(item => item !== id) : [id, ...favoriteGameIds];
  remember(); renderGames();
}
function renderGames() {
  const q = $('#game-search').value.trim().toLocaleLowerCase();
  const games = state.games.filter(g => g.name.toLocaleLowerCase().includes(q)).sort((a,b) => a.name.localeCompare(b.name, 'ru'));
  const letters = new Map();
  for (const item of games) {
    const first = item.name.trim().charAt(0).toLocaleUpperCase('ru');
    const letter = /[A-ZА-ЯЁ]/u.test(first) ? first : '#';
    if (!letters.has(letter)) letters.set(letter, []);
    letters.get(letter).push(item);
  }
  const order = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ', ...'АБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯ', '#'];
  const active = order.filter(letter => letters.has(letter));
  $('#games-count').textContent = 'Игр · ' + games.length;
  const yourGames = $('#your-games'), yourList = $('#your-games-list');
  const pinnedIds = [...favoriteGameIds, ...recentGameIds].filter((id, index, all) => all.indexOf(id) === index);
  const pinned = pinnedIds.map(id => game(id)).filter(Boolean);
  yourGames.hidden = pinned.length === 0;
  yourList.replaceChildren(...pinned.map(item => {
    const card = node('div', 'your-game-card');
    card.append(button(item.name, () => openGame(item.id), 'your-game-open'));
    if (favoriteGameIds.includes(item.id)) card.append(button('★', () => toggleGameFavorite(item.id), 'your-game-favorite active'));
    return card;
  }));
  const index = $('#game-index'), directory = $('#game-directory');
  index.replaceChildren(...active.map(letter => {
    const link = document.createElement('a'); link.href = '#game-letter-' + encodeURIComponent(letter); link.textContent = letter;
    link.setAttribute('aria-label', 'Игры на букву ' + letter); return link;
  }));
  const sections = active.map(letter => {
    const section = node('section', 'game-letter-group');
    section.id = 'game-letter-' + letter;
    section.append(node('h2', 'game-letter-heading', letter));
    const grid = node('div', 'game-directory-grid');
    for (const item of letters.get(letter)) {
      const entry = node('article', 'game-directory-card');
      const open = button(item.name, () => openGame(item.id), 'game-directory-title');
      const star = button(favoriteGameIds.includes(item.id) ? '★' : '☆', () => toggleGameFavorite(item.id), 'game-favorite-toggle');
      star.setAttribute('aria-label', favoriteGameIds.includes(item.id) ? 'Убрать игру из избранного' : 'Добавить игру в избранное');
      star.setAttribute('aria-pressed', String(favoriteGameIds.includes(item.id)));
      entry.append(star);
      entry.append(open);
      const types = node('div', 'game-directory-types');
      const available = state.categories;
      for (const category of available) {
        const categoryLink = button(category, () => {
          openGame(item.id, category);
        });
        types.append(categoryLink, document.createTextNode(' · '));
      }
      if (types.lastChild) types.lastChild.remove();
      entry.append(types); grid.append(entry);
    }
    section.append(grid); return section;
  });
  directory.replaceChildren(...(sections.length ? sections : [empty('Игры не найдены.')]));
}
function renderCart() {
  const root = $('#cart-content'); root.replaceChildren();
  let total = 0;
  for (const entry of cart) {
    const l = listing(entry.id); if (!l) continue;
    const card = node('article', 'record');
    card.append(node('h3', '', l.title), node('p', 'muted', game(l.game)?.name + ' · ' + money(l.price)));
    const actions = node('div', 'actions');
    actions.append(button('−', () => { entry.quantity--; if (entry.quantity <= 0) cart = cart.filter(x => x !== entry); remember(); updateCartCount(); renderCart(); }),
      node('span', '', String(entry.quantity)),
      button('+', () => { addToCart(l.id); renderCart(); }),
      button('Убрать', () => { cart = cart.filter(x => x !== entry); remember(); updateCartCount(); renderCart(); }));
    card.append(actions); root.append(card); total += l.price * entry.quantity;
  }
  if (!root.children.length) { root.append(empty('Корзина пуста. Добавьте товар из витрины.')); return; }
  const summary = node('div', 'record'); summary.append(node('strong', 'price', 'Итого · ' + money(total)));
  const samples = cart.some(x => listing(x.id)?.sample);
  summary.append(node('p', 'notice', samples
    ? 'Примеры объявлений нельзя заказать.'
    : 'Оформление временно недоступно: платёжный сервис ещё не подключён. Остаток не будет списан и заказ не создастся.'));
  root.append(summary);
}
function orderCard(o, manage = false) {
  const card = node('article', 'record');
  card.append(node('span', 'tag', statusNames[o.status] || o.status), node('h3', '', 'Заказ ' + o.id),
    node('p', 'muted', date(o.created)));
  if (manage && o.email) card.append(node('p', 'muted', 'Контакт · ' + o.email));
  if (manage && o.commission !== undefined) card.append(node('p', 'muted', 'Комиссия · ' + money(o.commission)));
  for (const l of o.lines) card.append(node('p', '', l.title + ' × ' + l.quantity + ' · ' + money(l.price * l.quantity)));
  card.append(node('strong', 'price', money(o.total)));
  if (!manage) card.append(button('Открыть спор по заказу', guarded(async () => {
    const email = prompt('Почта для ответа поддержки');
    if (!email) return;
    const ticket = await mutate({ type: 'ticket.create', email,
      subject: 'Спор по заказу ' + o.id,
      message: 'Нужна помощь по заказу ' + o.id + '. Опишите проблему с товаром или выдачей.' });
    ticketIds.unshift(ticket.id); ticketReceipts.unshift(ticket); remember();
    toast('Обращение отправлено в поддержку');
  })));
  if (manage) {
    const actions = node('div', 'actions');
    const next = o.status === 'new' ? [['В работу', 'processing'], ['Отменить', 'cancelled']]
      : o.status === 'processing' ? [['Отметить выдачу', 'completed'], ['Отменить', 'cancelled']] : [];
    for (const [label, status] of next) actions.append(button(label, guarded(async () => {
      await mutate({ type: 'order.status', id: o.id, status }); renderAdmin(); toast('Статус обновлён');
    })));
    card.append(actions);
  }
  return card;
}
function renderOrders() {
  const available = [...state.orders, ...receipts];
  const orders = orderIds.map(id => available.find(o => o.id === id)).filter(Boolean);
  $('#orders-content').replaceChildren(...(orders.length ? orders.map(o => orderCard(o)) : [empty('Заказов в этом браузере пока нет.')]));
}
function renderSupport() {
  const contact = $('#support-contact'), email = state.settings?.supportEmail;
  contact.hidden = !email;
  if (email) { const link = node('a', '', email); link.href = 'mailto:' + email; contact.replaceChildren('Почта поддержки · ', link); }
  const available = [...state.tickets, ...ticketReceipts];
  const tickets = ticketIds.map(id => available.find(t => t.id === id)).filter(Boolean);
  const cards = tickets.map(t => {
    const card = node('article', 'record');
    card.append(node('span', 'tag', statusNames[t.status]), node('h3', '', t.subject), node('p', '', t.message));
    if (t.reply) card.append(node('p', 'success', 'Ответ: ' + t.reply));
    return card;
  });
  $('#my-tickets').replaceChildren(...(cards.length ? cards : [empty('Обращений пока нет.')]));
}
function renderAdvertiserRequests() {
  const requests = ticketReceipts.filter(ticket => /рекламное размещение/i.test(ticket.subject));
  const root = $('#advertiser-requests');
  if (!root) return;
  root.replaceChildren(...(requests.length ? requests.map(ticket => {
    const card = node('article', 'record');
    card.append(node('span', 'tag', statusNames[ticket.status] || 'Отправлено'),
      node('h3', '', ticket.subject), node('p', 'muted', ticket.id + ' · ' + date(ticket.created)),
      node('p', '', ticket.message));
    if (ticket.reply) card.append(node('p', 'success', 'Ответ: ' + ticket.reply));
    return card;
  }) : [empty('Заявок пока нет.')]));
}
function openListing(l = null) {
  editing = l?.id || '';
  const form = $('#listing-form'); form.reset();
  $('#listing-title').textContent = l ? 'Редактировать объявление' : 'Новое объявление';
  if (l) for (const key of ['title', 'game', 'category', 'price', 'stock', 'server', 'dealType', 'seller', 'description', 'image']) form.elements[key].value = l[key] ?? '';
  form.elements.autoDelivery.checked = Boolean(l?.autoDelivery);
  form.elements.autoDelivery.checked = Boolean(l?.autoDelivery);
  refreshOwnerGameFields(l?.gameFields || {});
  $('#listing-dialog').showModal();
}
function listingAdmin(l, moderate = false) {
  const card = node('article', 'record');
  card.append(node('span', 'tag', statusNames[l.status]), node('h3', '', l.title),
    node('p', 'muted', game(l.game)?.name + ' · ' + l.seller + ' · Остаток ' + l.stock),
    node('p', '', l.description), node('strong', 'price', money(l.price)));
  if (moderate) {
    const report = l.aiReview;
    const summary = node('div', report ? `ai-review ${report.decision}` : 'ai-review pending');
    summary.append(node('strong', '', report ? (report.decision === 'clear' ? 'AI: явных флагов нет' : 'AI: нужна ручная проверка') : 'AI-проверка не запускалась'));
    if (report?.categories?.length) summary.append(node('p', '', 'Категории: ' + report.categories.join(', ')));
    if (report?.policySignals?.length) summary.append(node('p', '', 'Сигналы правил: ' + report.policySignals.join(', ')));
    if (report?.reviewedAt) summary.append(node('small', 'muted', 'Проверено ' + date(report.reviewedAt) + ' · решение остаётся за модератором'));
    card.append(summary);
  }
  const actions = node('div', 'actions');
  const change = status => guarded(async () => {
    await mutate({ type: 'listing.status', id: l.id, status }); renderAdmin(); toast('Статус обновлён');
  });
  if (moderate) {
    actions.append(button('Проверить нейросетью', guarded(async () => {
      await mutate({ type: 'listing.aiReview', id: l.id }); renderAdmin(); toast('AI-проверка завершена; проверьте результат вручную');
    })));
    actions.append(button('Одобрить', change('published'), 'primary'), button('Отклонить', change('rejected')));
  } else {
    actions.append(button('Редактировать', () => openListing(l)));
    actions.append(button(l.status === 'published' ? 'Скрыть' : 'Опубликовать', change(l.status === 'published' ? 'hidden' : 'published')));
  }
  card.append(actions); return card;
}
function ticketCard(t) {
  const card = node('article', 'record');
  card.append(node('span', 'tag', statusNames[t.status]), node('h3', '', t.subject), node('p', '', t.message),
    node('p', 'muted', t.id + ' · ' + date(t.created)));
  if (t.email) card.append(node('p', 'muted', 'Контакт · ' + t.email));
  if (t.reply) card.append(node('p', 'success', 'Ответ: ' + t.reply));
  else {
    const form = node('form', 'form-card'), input = node('textarea');
    input.required = true; input.maxLength = 3000; input.placeholder = 'Ответ поддержки'; form.append(input);
    const submit = node('button', 'primary', 'Ответить'); form.append(submit);
    form.onsubmit = guarded(async e => {
      e.preventDefault(); await mutate({ type: 'ticket.reply', id: t.id, reply: input.value }); renderAdmin(); toast('Ответ сохранён');
    });
    card.append(form);
  }
  return card;
}
function renderAdmin() {
  $('#owner-stats').replaceChildren(...[
    [state.listings.filter(l => l.status === 'published').length, 'Публикаций'],
    [state.orders.filter(o => ['new', 'processing'].includes(o.status)).length, 'Активных заказов'],
    [money(state.orders.filter(o => o.status === 'completed').reduce((n, o) => n + Number(o.total || 0), 0)), 'Продажи · завершённые'],
    [money(state.orders.filter(o => o.status === 'completed').reduce((n, o) => n + Number(o.commission || 0), 0)), 'Комиссия · завершённые'],
    [state.tickets.filter(t => t.status === 'open').length, 'Открытых обращений']
  ].map(([n, label]) => {
    const el = node('div', 'stat'); el.append(node('strong', '', String(n)), node('span', '', label)); return el;
  }));
  const ownerItems = ownerTab === 'listings' ? state.listings.map(l => listingAdmin(l))
    : ownerTab === 'orders' ? state.orders.map(o => orderCard(o, true))
    : ownerTab === 'settings' ? [settingsForm()]
    : ownerTab === 'ads' ? state.tickets.filter(t => /реклам|партнёр|партнер|блогер/i.test(t.subject)).map(ticketCard)
    : ownerTab === 'users' ? [empty('Управление пользователями появится после подключения входа и регистрации.')]
    : state.tickets.map(ticketCard);
  $('#owner-content').replaceChildren(...(ownerItems.length ? ownerItems : [empty('Записей пока нет.')]));
  const modItems = modTab === 'pending' ? state.listings.filter(l => l.status === 'pending').map(l => listingAdmin(l, true))
    : modTab === 'disputes' ? state.tickets.filter(t => /спор|возврат|заказ/i.test(t.subject)).map(ticketCard)
    : state.tickets.map(ticketCard);
  $('#moderation-content').replaceChildren(...(modItems.length ? modItems : [empty('Записей пока нет.')]));
  for (const [selector, tab] of [['#owner-tabs', ownerTab], ['#moderation-tabs', modTab]]) {
    $(selector).querySelectorAll('button').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
  }
}
function settingsForm() {
  const form = node('form', 'form-card');
  const settings = state.settings || { currency: 'RUB', commission: 0 };
  const currency = node('p', 'muted', 'Валюта каталога · RUB (₽)');
  const commission = node('input'); commission.type = 'number'; commission.min = '0'; commission.max = '100';
  commission.step = '0.01'; commission.required = true; commission.value = settings.commission ?? 0;
  const email = node('input'); email.type = 'email'; email.value = settings.supportEmail || '';
  const a = node('label', '', 'Комиссия, %'); a.append(commission);
  const b = node('label', '', 'Почта поддержки'); b.append(email);
  const submit = node('button', 'primary', 'Сохранить');
  form.append(currency, a, b, submit);
  form.onsubmit = guarded(async e => {
    e.preventDefault();
    await mutate({ type: 'settings.update', commission: commission.value, supportEmail: email.value });
    renderAdmin(); toast('Настройки сохранены');
  });
  return form;
}
function route() {
  const key = location.hash.slice(1) || 'games';
  const routes = ['shop', 'games', 'cart', 'favorites', 'account', 'seller', 'seller-profile', 'orders', 'messages', 'finance', 'settings', 'profile', 'owner', 'moderation', 'support', 'rules', 'advertising', 'privacy', 'cookies'];
  const name = routes.includes(key) ? key : 'shop';
  document.querySelectorAll('.view').forEach(el => el.hidden = el.id !== name + '-view');
  document.querySelectorAll('.topbar a[href^="#"], .footer-links a').forEach(link => {
    if (link.getAttribute('href') === '#' + name) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
  document.querySelectorAll('.manage-menu, .profile-menu').forEach(menu => { menu.open = false; });
  if (name === 'shop') renderShop();
  if (name === 'games') renderGames();
  if (name === 'cart') renderCart();
  if (name === 'favorites') renderFavorites();
  if (name === 'seller') sellerWorkspace.render();
  if (name === 'orders') renderOrders();
  if (name === 'messages') $('#inbox-conversations').replaceChildren(empty('Новых диалогов пока нет.'));
  if (name === 'finance') renderFinance();
  if (name === 'settings') renderProfileSettings();
  if (name === 'profile') renderProfilePage();
  if (name === 'seller-profile') renderSellerProfile();
  if (name === 'support') renderSupport();
  if (name === 'owner' || name === 'moderation') renderAdmin();
  if (name === 'advertising') renderAdvertiserRequests();
  if (name === 'owner' || name === 'moderation') {
    const requiredRole = name === 'owner' ? 'owner' : 'moderator';
    const allowed = panelRole === requiredRole;
    $('#' + name + '-access-form').hidden = allowed;
    if (name === 'owner') $('#owner-new').hidden = !allowed;
    document.querySelector('#' + name + '-view .stats')?.toggleAttribute('hidden', !allowed);
    document.querySelector('#' + name + '-view .tabs')?.toggleAttribute('hidden', !allowed);
    document.querySelector('#' + name + '-view #owner-content, #' + name + '-view #moderation-content')?.toggleAttribute('hidden', !allowed);
  }
  window.scrollTo(0, 0);
}
function addSearchHistory(value) {
  const query = value.trim();
  if (!query) return;
  searchHistory = [query, ...searchHistory.filter(item => item.toLocaleLowerCase() !== query.toLocaleLowerCase())].slice(0, 8);
  try { localStorage.setItem('kvestli-search-history', JSON.stringify(searchHistory)); } catch {}
  renderSearchHistory();
}
function renderSearchHistory() {
  const root = $('#search-history');
  root.replaceChildren();
  if (!searchHistory.length) { root.hidden = true; return; }
  root.hidden = false;
  root.append(node('span', 'search-history-title', 'Недавние запросы'));
  for (const query of searchHistory) {
    const item = button(query, () => { $('#header-game-search').value = query; $('#game-search').value = query; root.hidden = true; location.hash = 'games'; renderGames(); }, 'search-history-item');
    root.append(item);
  }
  const clear = button('Очистить историю', () => { searchHistory = []; localStorage.removeItem('kvestli-search-history'); renderSearchHistory(); }, 'search-history-clear');
  root.append(clear);
}
function renderFinance() {
  const rows = receipts.map(order => ({ date: order.created || order.createdAt || order.date, title: 'Заказ ' + (order.id || ''), status: order.status || 'Оформлен', amount: Number(order.total || 0) }))
    .sort((a,b) => new Date(b.date || 0) - new Date(a.date || 0));
  $('#finance-purchases').textContent = money(rows.reduce((sum, row) => sum + row.amount, 0));
  $('#finance-count').textContent = String(rows.length);
  const body = $('#finance-rows');
  body.replaceChildren(...(rows.length ? rows.map(row => {
    const tr = document.createElement('tr');
    for (const value of [row.date ? date(row.date) : '—', row.title, statusNames[row.status] || row.status, '− ' + money(row.amount)]) {
      const td = document.createElement('td'); td.textContent = value; tr.append(td);
    }
    return tr;
  }) : [(() => { const tr = document.createElement('tr'), td = document.createElement('td'); td.colSpan = 4; td.textContent = 'Операций пока нет'; tr.append(td); return tr; })()]));
}
function renderProfileSettings() {
  const saved = (() => { try { return JSON.parse(localStorage.getItem('kvestli-profile-settings') || '{}'); } catch { return {}; } })();
  const form = $('#profile-settings-form');
  form.elements.name.value = saved.name || '';
  form.elements.email.value = saved.email || '';
  $('#settings-avatar-image').src = saved.avatar || '/brand/mark.svg';
}
function renderProfilePage() {
  let saved = {}; try { saved = JSON.parse(localStorage.getItem('kvestli-profile-settings') || '{}'); } catch {}
  const name = saved.name || 'Профиль Квестли';
  $('#profile-page-name').textContent = name;
  $('#profile-page-avatar').src = saved.avatar || '/brand/mark.svg';
  const menuName = $('#profile-menu-name'); if (menuName) menuName.textContent = saved.name || 'Профиль';
  $('#profile-order-count').textContent = String(receipts.length);
}
function renderSellerProfile() {
  const name = selectedSellerName;
  if (!name) { $('#seller-profile-listings').replaceChildren(empty('Выберите продавца в карточке предложения.')); return; }
  const offers = state.listings.filter(item => item.status === 'published' && item.seller === name);
  $('#seller-profile-name').textContent = name;
  $('#seller-profile-avatar').textContent = name.slice(0,1).toLocaleUpperCase();
  $('#seller-profile-status').textContent = offers.some(item => item.sellerOnline === true) ? 'Онлайн' : 'Профиль продавца Квестли';
  $('#seller-profile-offer-count').textContent = String(offers.length);
  $('#seller-profile-listings').replaceChildren(...(offers.length ? offers.map(product) : [empty('У продавца пока нет активных предложений.') ]));
}
$('#search').oninput = $('#category').onchange = $('#game-filter').onchange = $('#sort').onchange = $('#price-min').oninput = $('#price-max').oninput = () => { page = 0; renderShop(); };
$('#game-server-filter').onchange = $('#game-online-filter').onchange = $('#game-auto-filter').onchange = $('#game-description-search').oninput = () => { page = 0; renderShop(); };
document.querySelectorAll('[data-offer-mode]').forEach(item => item.onclick = () => { offerMode = item.dataset.offerMode; page = 0; renderShop(); });
$('#game-sell-button').onclick = () => $('#new-listing').click();
$('#reset').onclick = () => { for (const s of ['#search', '#category', '#game-filter', '#price-min', '#price-max', '#game-description-search']) $(s).value = ''; $('#game-server-filter').value = ''; $('#game-online-filter').checked = false; $('#game-auto-filter').checked = false; offerMode = 'all'; $('#sort').value = 'new'; page = 0; renderShop(); };
$('#prev').onclick = () => { page--; renderShop(); };
$('#next').onclick = () => { page++; renderShop(); };
$('#game-search').oninput = () => { gamePage = 0; renderGames(); };
$('#new-listing').onclick = () => { location.hash = 'seller'; sellerWorkspace.open(); };
$('#owner-new').onclick = () => openListing();
$('#advert-contact').onclick = () => { $('#ticket-form').elements.subject.value = 'Рекламное размещение'; };
$('#footer-year').textContent = new Date().getFullYear();
const siteUrl = location.origin + location.pathname;
$('#share-telegram').href = 'https://t.me/share/url?url=' + encodeURIComponent(siteUrl);
$('#share-vk').href = 'https://vk.com/share.php?url=' + encodeURIComponent(siteUrl);
$('#copy-site').onclick = guarded(async () => {
  await navigator.clipboard.writeText(siteUrl);
  toast('Ссылка скопирована');
});
fetch('/brand/social.json').then(r => r.json()).then(({ discordUrl }) => {
  if (!discordUrl) return;
  const url = new URL(discordUrl);
  if (url.protocol !== 'https:' || !['discord.gg', 'discord.com', 'www.discord.com'].includes(url.hostname)) return;
  const link = $('#discord-link');
  link.href = url.href;
  link.target = '_blank';
  link.rel = 'noopener';
  link.removeAttribute('aria-disabled');
  link.removeAttribute('tabindex');
  link.setAttribute('aria-label', 'Наш Discord');
  link.title = 'Наш Discord';
}).catch(() => {});
const formats = {
  tiktok: {
    title: 'TikTok', size: '1080 × 1920 · 9:16',
    description: 'Вертикальная плашка для короткого ролика.',
    script: 'Ищешь игровые предметы или ключи? Загляни в каталог Квестли.',
    guide: 'Добавьте SVG поверх видео в редакторе. Плашка расположена в нижней левой части. Проверьте, что она не перекрывает подписи и кнопки TikTok.'
  },
  youtube: {
    title: 'YouTube', size: '1920 × 1080 · 16:9',
    description: 'Горизонтальная плашка для упоминания бренда в ролике.',
    script: 'Знакомьтесь, Квестли — площадка игровых предложений. Ссылку на каталог можно добавить в описание ролика.',
    guide: 'Добавьте SVG на отдельную дорожку поверх видео и задайте длительность показа. Для анимированного появления можно использовать URL оверлея в браузерном источнике редактора.'
  },
  twitch: {
    title: 'Twitch', size: '1920 × 1080 · 16:9',
    description: 'Прозрачный оверлей для трансляции с логотипом и акцентами по краям.',
    script: 'Друзья, загляните в Квестли. Ссылку на каталог я оставлю под стримом.',
    guide: 'В OBS добавьте источник «Браузер», вставьте URL и задайте размер 1920 × 1080. Анимация будет работать в браузерном источнике.'
  }
};
let selectedFormat = 'tiktok';
let selectedScene = 'overlay';
function updateScene() {
  const suffix = selectedScene === 'intro' ? 'intro' : 'animated';
  $('#download-svg').href = '/brand/campaign/' + selectedFormat + '-' + suffix + '.svg';
  $('#overlay-frame').src = '/brand/overlay.html?format=' + selectedFormat + '&scene=' + selectedScene + '&preview=1';
  document.querySelectorAll('[data-scene]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.scene === selectedScene)));
  $('#replay-overlay').hidden = selectedFormat === 'twitch' && selectedScene === 'overlay';
}
document.querySelectorAll('[data-scene]').forEach(b => { b.onclick = () => { selectedScene = b.dataset.scene; updateScene(); }; });
function selectFormat(format) {
  if (!formats[format]) return;
  selectedFormat = format;
  const item = formats[format];
  document.querySelectorAll('[data-format]').forEach(el => {
    if (el.matches('button')) el.setAttribute('aria-pressed', String(el.dataset.format === format));
  });
  $('#overlay-preview').dataset.format = format;
  $('#overlay-frame').src = '/brand/overlay.html?format=' + format + '&preview=1';
  $('#format-size').textContent = item.size;
  $('#format-title').textContent = item.title;
  $('#format-description').textContent = item.description;
  $('#format-guide').textContent = item.guide;
  $('#format-script').textContent = item.script;
  updateScene();
  $('#copy-overlay').textContent = format === 'twitch' ? 'Скопировать URL для OBS' : 'Скопировать URL анимации';

}
document.querySelectorAll('.partner-tabs [data-format]').forEach(button => {
  button.onclick = () => selectFormat(button.dataset.format);
});
selectFormat('tiktok');
$('#copy-overlay').onclick = guarded(async () => {
  await navigator.clipboard.writeText(location.origin + '/brand/overlay.html?format=' + selectedFormat + '&scene=' + selectedScene);
  toast('URL оверлея скопирован');
});
$('#replay-overlay').onclick = () => {
  $('#overlay-frame').src = '/brand/overlay.html?format=' + selectedFormat + '&scene=' + selectedScene + '&play=' + Date.now();
};
$('#copy-script').onclick = guarded(async () => {
  await navigator.clipboard.writeText(formats[selectedFormat].script);
  toast('Текст скопирован');
});
$('#listing-close').onclick = () => $('#listing-dialog').close();
const providerIcons = {
  Google: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M21.6 12.2c0-.7-.1-1.4-.2-2.1H12v4h5.4a4.6 4.6 0 0 1-2 3v2.6h3.3c1.9-1.8 2.9-4.3 2.9-7.5Z"/><path fill="#34A853" d="M12 22c2.7 0 5-.9 6.7-2.3l-3.3-2.6a6 6 0 0 1-9-3.2H3v2.7A10 10 0 0 0 12 22Z"/><path fill="#FBBC05" d="M6.4 13.9a6 6 0 0 1 0-3.8V7.4H3a10 10 0 0 0 0 9.2Z"/><path fill="#EA4335" d="M12 6c1.5 0 2.8.5 3.9 1.5l2.9-2.9A9.7 9.7 0 0 0 12 2a10 10 0 0 0-9 5.4l3.4 2.7A6 6 0 0 1 12 6Z"/></svg>',
  Telegram: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="#2CA5E0"/><path d="m5.3 11.6 12.8-5c.6-.2 1 .2.8.9l-2.2 10.4c-.2.7-.7.9-1.3.5l-3.4-2.5-1.7 1.6c-.2.2-.3.3-.6.3l.2-3.5 6.4-5.8c.3-.3-.1-.4-.5-.2l-7.9 5-3.4-1.1c-.7-.2-.7-.6.8-1.1Z" fill="white"/></svg>',
  Discord: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#8589ff" d="M19.7 5.5a18 18 0 0 0-4.5-1.4l-.6 1.2a16.5 16.5 0 0 0-5.2 0l-.6-1.2a18 18 0 0 0-4.5 1.4C1.5 9.8.7 14 1.1 18.2a18 18 0 0 0 5.5 2.7l1.1-1.8-1.7-.8.4-.3c3.6 1.7 7.7 1.7 11.2 0l.5.3-1.7.8 1.1 1.8a18 18 0 0 0 5.5-2.7c.5-4.8-.8-9.3-3.3-12.7ZM8.7 15.5c-1 0-1.8-1-1.8-2.2s.8-2.2 1.8-2.2 1.8 1 1.8 2.2-.8 2.2-1.8 2.2Zm6.6 0c-1 0-1.8-1-1.8-2.2s.8-2.2 1.8-2.2 1.8 1 1.8 2.2-.8 2.2-1.8 2.2Z"/></svg>'
};
document.querySelectorAll('[data-providers]').forEach(container => {
  const verb = container.dataset.providers === 'login' ? 'Войти через ' : 'Зарегистрироваться через ';
  container.innerHTML = Object.entries(providerIcons).map(([name, icon]) =>
    '<button type="button" class="account-provider" aria-label="' + verb + name + '" title="' + verb + name + '" disabled>' + icon +
    '<span>' + name + '</span></button>'
  ).join('');
});
const accountTabs = [...document.querySelectorAll('.account-tabs [role="tab"]')];
function selectAccountTab(tab) {
  accountTabs.forEach(button => {
    const active = button === tab;
    button.setAttribute('aria-selected', String(active));
    button.tabIndex = active ? 0 : -1;
    document.getElementById(button.getAttribute('aria-controls')).hidden = !active;
  });
}
accountTabs.forEach((tab, index) => {
  tab.onclick = () => selectAccountTab(tab);
  tab.onkeydown = event => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? accountTabs.length - 1 :
      (index + (event.key === 'ArrowRight' ? 1 : -1) + accountTabs.length) % accountTabs.length;
    selectAccountTab(accountTabs[next]);
    accountTabs[next].focus();
  };
});
for (const link of document.querySelectorAll('[data-account-tab]')) {
  link.addEventListener('click', () => {
    const tab = accountTabs.find(item => item.id === (link.dataset.accountTab === 'register' ? 'register-tab' : 'login-tab'));
    if (tab) selectAccountTab(tab);
  });
}
const languages = {
  ru: ['🇷🇺','По-русски'], en: ['🇬🇧','English'], uk: ['🇺🇦','Українська']
};
function setLanguage(code) {
  if (!languages[code]) return;
  localStorage.setItem('kvestli-language', code);
  $('#language-summary').innerHTML = '<span aria-hidden="true">' + languages[code][0] + '</span> <span id="language-label">' + languages[code][1] + '</span> <span aria-hidden="true">⌄</span>';
  document.documentElement.lang = code;
  document.querySelectorAll('.header-dropdown').forEach(item => item.open = false);
}
setLanguage(localStorage.getItem('kvestli-language') || 'ru');
document.querySelectorAll('[data-language]').forEach(button => button.onclick = () => setLanguage(button.dataset.language));
function renderCurrencyLabel() {
  $('#currency-symbol').textContent = displayCurrency === 'USD' ? '$' : '₽';
  $('#currency-label').textContent = displayCurrency === 'USD' ? 'Доллары' : 'Рубли';
  const note = $('#currency-note');
  note.hidden = displayCurrency !== 'USD';
  note.textContent = displayCurrency === 'USD'
    ? 'Показан справочный курс RUB → USD от ' + (usdRateDate || 'последней публикации Frankfurter').replaceAll('-', '.') + '. Заказ и оплата рассчитываются в рублях.'
    : '';
  document.querySelectorAll('.header-dropdown').forEach(item => item.open = false);
}
async function setCurrency(code) {
  if (code === 'USD') {
    try {
      const response = await fetch('https://api.frankfurter.dev/v2/rate/rub/usd');
      if (!response.ok) throw new Error();
      const quote = await response.json();
      if (!(quote.rate > 0)) throw new Error();
      usdRate = quote.rate; usdRateDate = quote.date;
    } catch {
      toast('Курс доллара пока недоступен. Оставили рубли.');
      return;
    }
  }
  displayCurrency = code === 'USD' ? 'USD' : 'RUB';
  localStorage.setItem('kvestli-currency', displayCurrency);
  renderCurrencyLabel(); renderShop(); renderFavorites();
}
document.querySelectorAll('[data-currency]').forEach(button => button.onclick = () => setCurrency(button.dataset.currency));
renderCurrencyLabel();
if (displayCurrency === 'USD') setCurrency('USD');
document.querySelectorAll('.help-dropdown a[data-help-request]').forEach(link => link.onclick = () => {
  setTimeout(() => $('#ticket-form').elements.subject.value = 'Запрос в центр помощи', 0);
});
$('#header-game-search').oninput = event => {
  $('#game-search').value = event.target.value;
  renderSearchHistory();
  if (location.hash !== '#games') location.hash = 'games';
  else renderGames();
};
$('#header-game-search').onkeydown = event => {
  if (event.key === 'Enter') { event.preventDefault(); addSearchHistory(event.target.value); $('#search-history').hidden = true; location.hash = 'games'; }
  if (event.key === 'Escape') { event.target.value = ''; $('#game-search').value = ''; renderGames(); }
};
$('#header-game-search').onfocus = renderSearchHistory;
document.addEventListener('click', event => { if (!event.target.closest('.header-search')) $('#search-history').hidden = true; });
$('#search').onkeydown = event => { if (event.key === 'Enter') addSearchHistory(event.currentTarget.value); };
$('#profile-settings-form').onsubmit = event => {
  event.preventDefault(); const values = Object.fromEntries(new FormData(event.currentTarget));
  let previous = {}; try { previous = JSON.parse(localStorage.getItem('kvestli-profile-settings') || '{}'); } catch {}
  localStorage.setItem('kvestli-profile-settings', JSON.stringify({ ...previous, ...values })); renderProfilePage(); toast('Настройки сохранены в этом браузере');
};
const avatarInput = $('#settings-avatar-file');
$('#settings-avatar-button').onclick = $('#settings-avatar-change').onclick = () => avatarInput.click();
avatarInput.onchange = guarded(async event => {
  const file = event.currentTarget.files?.[0]; if (!file) return;
  if (!['image/jpeg','image/png','image/webp'].includes(file.type)) { toast('Выберите PNG, JPEG или WebP.'); return; }
  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement('canvas');
  const scale = Math.min(1, 256 / Math.max(bitmap.width, bitmap.height));
  canvas.width = Math.max(1, Math.round(bitmap.width * scale)); canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height); bitmap.close();
  const avatar = canvas.toDataURL('image/jpeg', .78);
  try {
    const saved = JSON.parse(localStorage.getItem('kvestli-profile-settings') || '{}');
    localStorage.setItem('kvestli-profile-settings', JSON.stringify({ ...saved, avatar }));
    renderProfileSettings(); renderProfilePage(); toast('Аватар обновлён в этом браузере');
  } catch { toast('Не удалось сохранить аватар. Попробуйте изображение поменьше.'); }
  event.currentTarget.value = '';
});
document.querySelectorAll('[data-settings-section]').forEach(button => button.onclick = () => {
  document.querySelectorAll('[data-settings-section]').forEach(item => item.removeAttribute('aria-current'));
  button.setAttribute('aria-current', 'page');
  document.getElementById(button.dataset.settingsSection)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
});
document.querySelectorAll('[data-search-history-clear]').forEach(button => button.onclick = () => {
  searchHistory = []; localStorage.removeItem('kvestli-search-history'); renderSearchHistory(); document.querySelector('.profile-menu').open = false; toast('История поиска очищена');
});
document.querySelectorAll('[data-signout]').forEach(button => button.onclick = () => {
  document.querySelector('.profile-menu').open = false; location.hash = 'account'; toast('Подключите вход, чтобы завершать сеанс аккаунта');
});
async function unlockPanel(event, role) {
  event.preventDefault();
  const form = event.currentTarget;
  const key = form.elements.key.value.trim();
  try {
    const response = await fetch('/api/panel', { headers: { Authorization: 'Bearer ' + key } });
    const body = await response.json();
    if (!response.ok) throw new Error(body.error || 'Не удалось открыть панель.');
    if (body.role !== role) throw new Error('Этот ключ предназначен для другой панели.');
    panelRole = role; panelKey = key;
    sessionStorage.setItem('kvestli-panel-role', role);
    sessionStorage.setItem('kvestli-panel-key', key);
    state = body;
    form.reset();
    route();
    renderAdmin();
    toast('Панель открыта');
  } catch (error) { toast(error.message || 'Не удалось открыть панель.'); }
}
$('#owner-access-form').onsubmit = event => unlockPanel(event, 'owner');
$('#moderation-access-form').onsubmit = event => unlockPanel(event, 'moderator');
$('#listing-form').onsubmit = guarded(async e => {
  e.preventDefault(); const fields = Object.fromEntries(new FormData(e.currentTarget));
  fields.autoDelivery = e.currentTarget.elements.autoDelivery.checked;
  fields.gameFields = collectGameListingFields($('#owner-game-fields'));
  fields.game = Number(fields.game); fields.price = Number(fields.price); fields.stock = Number(fields.stock);
  await mutate({ ...fields, type: editing ? 'listing.update' : 'listing.create', id: editing });
  $('#listing-dialog').close(); renderAdmin(); renderShop(); toast(editing ? 'Изменения сохранены' : 'Объявление отправлено на проверку');
});
$('#listing-form').elements.game.onchange = () => refreshOwnerGameFields();
$('#listing-form').elements.category.onchange = () => refreshOwnerGameFields();
$('#ticket-form').onsubmit = guarded(async e => {
  e.preventDefault(); const form = e.currentTarget, fields = Object.fromEntries(new FormData(form));
  const ticket = await mutate({ ...fields, type: 'ticket.create' });
  ticketIds.unshift(ticket.id); ticketReceipts.unshift(ticket); remember(); form.reset(); renderSupport(); toast('Обращение отправлено');
});
$('#advertiser-form').onsubmit = guarded(async event => {
  event.preventDefault();
  const form = event.currentTarget;
  const fields = Object.fromEntries(new FormData(form));
  const ticket = await mutate({
    type: 'ticket.create',
    email: fields.email,
    subject: 'Рекламное размещение · ' + fields.platform,
    message: 'Формат: ' + fields.format + '\nКанал: ' + fields.channel +
      '\nАудитория: ' + (fields.audience || 'не указана') + '\n\n' + fields.message
  });
  ticketIds.unshift(ticket.id); ticketReceipts.unshift(ticket); remember();
  form.reset(); renderAdvertiserRequests(); toast('Заявка отправлена');
});
$('#owner-tabs').onclick = e => { const b = e.target.closest('[data-tab]'); if (b) { ownerTab = b.dataset.tab; renderAdmin(); } };
$('#moderation-tabs').onclick = e => { const b = e.target.closest('[data-tab]'); if (b) { modTab = b.dataset.tab; renderAdmin(); } };
window.addEventListener('hashchange', guarded(async () => { await refresh(); route(); }));
window.addEventListener('focus', guarded(async () => {
  await refresh();
  if (location.hash === '#orders') renderOrders();
  if (location.hash === '#support') renderSupport();
  if (location.hash === '#owner' || location.hash === '#moderation') renderAdmin();
}));
async function start() {
  try {
    if (preview) {
      $('#connection').hidden = false;
      $('#connection').textContent = 'Каталог загружается из облачной базы.';
      $('.manage-menu').hidden = true;
      $('#new-listing').hidden = true;
    }
    await refresh();
    fillOptions(); updateCartCount(); route();
  } catch {
    $('#connection').hidden = false;
    $('#connection').textContent = 'Сервер недоступен. Запустите приложение через server.mjs.';
  }
}
start();

$('#export-video').onclick = guarded(async () => {
  const button = $('#export-video');
  const format = selectedFormat;
  button.disabled = true;
  try {
    await exportCampaignVideo(format, progress => { button.textContent = 'Экспорт ' + progress + '%'; }, selectedScene);
    toast('Видео подготовлено');
  } finally { button.disabled = false; button.textContent = 'Экспорт WebM'; }
});
