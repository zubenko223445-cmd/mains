import { exportCampaignVideo } from './brand/export-video.js';
import { preview } from './deployment.js';
import { initSellerWorkspace } from './seller-workspace.js';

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
const money = n => new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'RUB', maximumFractionDigits: 2 }).format(n);
const date = value => new Date(value).toLocaleString('ru-RU', { dateStyle: 'short', timeStyle: 'short' });
const statusNames = { published: 'Опубликовано', pending: 'На проверке', rejected: 'Отклонено', hidden: 'Скрыто',
  new: 'Новый', processing: 'В работе', completed: 'Завершён', cancelled: 'Отменён', open: 'Открыто', closed: 'Закрыто' };
let state = { games: [], categories: [], listings: [], orders: [], tickets: [] };
const sellerWorkspace = initSellerWorkspace({ getState: () => state, toast, money });
let cart = [], orderIds = [], ticketIds = [], page = 0, gamePage = 0, ownerTab = 'listings', modTab = 'pending', editing = '';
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
  if (!Array.isArray(cart)) cart = [];
  if (!Array.isArray(orderIds)) orderIds = [];
  if (!Array.isArray(ticketIds)) ticketIds = [];
  if (!Array.isArray(receipts)) receipts = [];
  if (!Array.isArray(ticketReceipts)) ticketReceipts = [];
} catch { cart = []; orderIds = []; ticketIds = []; receipts = []; ticketReceipts = []; }
function remember() {
  try {
    localStorage.setItem('lotbox-cart', JSON.stringify(cart));
    localStorage.setItem('lotbox-orders', JSON.stringify(orderIds));
    localStorage.setItem('lotbox-tickets', JSON.stringify(ticketIds));
    localStorage.setItem('lotbox-receipts', JSON.stringify(receipts));
    localStorage.setItem('lotbox-ticket-receipts', JSON.stringify(ticketReceipts));
  } catch { /* Browser storage may be unavailable. */ }
}
async function refresh() {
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
}
function updateCartCount() { $('#cart-count').textContent = cart.reduce((n, x) => n + x.quantity, 0); }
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
  if (l.sample) labels.append(node('span', 'sample-label', 'Пример'));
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
  const box = $('#product-detail'); box.replaceChildren(listingCover(l), node('h2', '', l.title),
    node('p', 'muted', l.category + ' · ' + l.seller), node('p', '', l.description), node('p', 'price', money(l.price)));
  const source = game(l.game)?.storeUrl;
  if (source && /^https:\/\/apps\.apple\.com\//i.test(source)) {
    const link = node('a', 'art-source', 'Страница игры в App Store ↗');
    link.href = source; link.target = '_blank'; link.rel = 'noopener'; box.append(link);
  }
  const add = button('В корзину', () => { addToCart(l.id); $('#product-dialog').close(); }, 'primary');
  add.disabled = !l.stock; box.append(add); $('#product-dialog').showModal();
}
function renderShop() {
  const q = $('#search').value.trim().toLocaleLowerCase(), cat = $('#category').value, g = $('#game-filter').value;
  $('#category-chips').querySelectorAll('button').forEach(b => {
    b.setAttribute('aria-pressed', String(b.dataset.category === cat));
  });
  const items = state.listings.filter(l => l.status === 'published' && (!cat || l.category === cat)
    && (g === '' || l.game === Number(g)) && (l.title + ' ' + game(l.game)?.name + ' ' + l.seller).toLocaleLowerCase().includes(q));
  const sort = $('#sort').value;
  if (sort === 'low') items.sort((a, b) => a.price - b.price);
  if (sort === 'high') items.sort((a, b) => b.price - a.price);
  const pages = Math.max(1, Math.ceil(items.length / 12)); page = Math.min(page, pages - 1);
  $('#product-grid').replaceChildren(...(items.length ? items.slice(page * 12, page * 12 + 12).map(product) : [empty('Предложения не найдены.')]));
  $('#result-count').textContent = 'Предложений · ' + items.length;
  $('#page-label').textContent = (page + 1) + ' / ' + pages;
  $('#prev').disabled = page === 0; $('#next').disabled = page + 1 >= pages;
}
function renderGames() {
  const q = $('#game-search').value.trim().toLocaleLowerCase();
  const games = state.games.filter(g => g.name.toLocaleLowerCase().includes(q));
  const pages = Math.max(1, Math.ceil(games.length / 24)); gamePage = Math.min(gamePage, pages - 1);
  const tiles = games.slice(gamePage * 24, gamePage * 24 + 24).map(g => {
    const tile = button('', () => {
      $('#game-filter').value = String(g.id); $('#category').value = ''; $('#search').value = ''; page = 0; location.hash = 'shop';
    }, 'game-tile');
    tile.append(cover(g)); return tile;
  });
  $('#game-grid').replaceChildren(...(tiles.length ? tiles : [empty('Игры не найдены.')]));
  $('#games-count').textContent = 'Игр · ' + games.length;
  $('#games-page').textContent = (gamePage + 1) + ' / ' + pages;
  $('#games-prev').disabled = gamePage === 0; $('#games-next').disabled = gamePage + 1 >= pages;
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
  const actions = node('div', 'actions');
  const email = node('input'); email.type = 'email'; email.placeholder = 'Почта для выдачи заказа'; email.required = true;
  if (preview) { const label = node('label', '', 'Контактная почта'); label.append(email); summary.append(label); }
  actions.append(button('Оформить заказ', guarded(async e => {
    if (preview && !email.reportValidity()) return;
    const submit = e.currentTarget; submit.disabled = true;
    let order;
    try { order = await mutate({ type: 'order.create', items: cart, email: email.value }); }
    finally { submit.disabled = false; }
    orderIds.unshift(order.id); receipts.unshift(order); cart = []; remember(); updateCartCount(); location.hash = 'orders'; route(); toast('Заказ создан');
  }), 'primary'));
  if (preview) {
    const samples = cart.some(x => listing(x.id)?.sample);
    summary.append(node('p', 'muted', samples ? 'Примеры объявлений нельзя заказать.' : 'Заказ будет создан без оплаты.'));
    if (state.database && !samples) summary.append(actions);
  } else summary.append(actions);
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
  const orders = orderIds.map(id => (preview ? receipts : state.orders).find(o => o.id === id)).filter(Boolean);
  $('#orders-content').replaceChildren(...(orders.length ? orders.map(o => orderCard(o)) : [empty('Заказов в этом браузере пока нет.')]));
}
function renderSupport() {
  const contact = $('#support-contact'), email = state.settings?.supportEmail;
  contact.hidden = !email;
  if (email) { const link = node('a', '', email); link.href = 'mailto:' + email; contact.replaceChildren('Почта поддержки · ', link); }
  const tickets = ticketIds.map(id => (preview ? ticketReceipts : state.tickets).find(t => t.id === id)).filter(Boolean);
  const cards = tickets.map(t => {
    const card = node('article', 'record');
    card.append(node('span', 'tag', statusNames[t.status]), node('h3', '', t.subject), node('p', '', t.message));
    if (t.reply) card.append(node('p', 'success', 'Ответ: ' + t.reply));
    return card;
  });
  $('#my-tickets').replaceChildren(...(cards.length ? cards : [empty('Обращений пока нет.')]));
}
function openListing(l = null) {
  editing = l?.id || '';
  const form = $('#listing-form'); form.reset();
  $('#listing-title').textContent = l ? 'Редактировать объявление' : 'Новое объявление';
  if (l) for (const key of ['title', 'game', 'category', 'price', 'stock', 'seller', 'description', 'image']) form.elements[key].value = l[key] ?? '';
  $('#listing-dialog').showModal();
}
function listingAdmin(l, moderate = false) {
  const card = node('article', 'record');
  card.append(node('span', 'tag', statusNames[l.status]), node('h3', '', l.title),
    node('p', 'muted', game(l.game)?.name + ' · ' + l.seller + ' · Остаток ' + l.stock),
    node('p', '', l.description), node('strong', 'price', money(l.price)));
  const actions = node('div', 'actions');
  const change = status => guarded(async () => {
    await mutate({ type: 'listing.status', id: l.id, status }); renderAdmin(); toast('Статус обновлён');
  });
  if (moderate) {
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
    [state.tickets.filter(t => t.status === 'open').length, 'Открытых обращений']
  ].map(([n, label]) => {
    const el = node('div', 'stat'); el.append(node('strong', '', String(n)), node('span', '', label)); return el;
  }));
  const ownerItems = ownerTab === 'listings' ? state.listings.map(l => listingAdmin(l))
    : ownerTab === 'orders' ? state.orders.map(o => orderCard(o, true))
    : ownerTab === 'settings' ? [settingsForm()] : state.tickets.map(ticketCard);
  $('#owner-content').replaceChildren(...(ownerItems.length ? ownerItems : [empty('Записей пока нет.')]));
  const modItems = modTab === 'pending' ? state.listings.filter(l => l.status === 'pending').map(l => listingAdmin(l, true))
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
  const key = location.hash.slice(1) || 'shop';
  const routes = preview ? ['shop', 'games', 'cart', 'account', 'seller', 'orders', 'support', 'rules', 'advertising', 'privacy', 'cookies'] : ['shop', 'games', 'cart', 'account', 'seller', 'orders', 'owner', 'moderation', 'support', 'rules', 'advertising', 'privacy', 'cookies'];
  const name = routes.includes(key) ? key : 'shop';
  document.querySelectorAll('.view').forEach(el => el.hidden = el.id !== name + '-view');
  document.querySelectorAll('.topbar a[href^="#"], .footer-links a').forEach(link => {
    if (link.getAttribute('href') === '#' + name) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
  document.querySelector('.manage-menu').open = false;
  if (name === 'shop') renderShop();
  if (name === 'games') renderGames();
  if (name === 'cart') renderCart();
  if (name === 'seller') sellerWorkspace.render();
  if (name === 'orders') renderOrders();
  if (name === 'support') renderSupport();
  if (name === 'owner' || name === 'moderation') renderAdmin();
  window.scrollTo(0, 0);
}
$('#search').oninput = $('#category').onchange = $('#game-filter').onchange = $('#sort').onchange = () => { page = 0; renderShop(); };
$('#reset').onclick = () => { for (const s of ['#search', '#category', '#game-filter']) $(s).value = ''; $('#sort').value = 'new'; page = 0; renderShop(); };
$('#prev').onclick = () => { page--; renderShop(); };
$('#next').onclick = () => { page++; renderShop(); };
$('#game-search').oninput = () => { gamePage = 0; renderGames(); };
$('#games-prev').onclick = () => { gamePage--; renderGames(); };
$('#games-next').onclick = () => { gamePage++; renderGames(); };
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
  const verb = container.dataset.providers === 'login' ? 'Войти' : 'Зарегистрироваться';
  container.innerHTML = Object.entries(providerIcons).map(([name, icon]) =>
    '<button type="button" class="account-provider" disabled>' + icon +
    '<span>' + verb + ' через ' + name + '</span><span class="provider-arrow" aria-hidden="true">→</span></button>'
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
$('#listing-form').onsubmit = guarded(async e => {
  e.preventDefault(); const fields = Object.fromEntries(new FormData(e.currentTarget));
  await mutate({ ...fields, type: editing ? 'listing.update' : 'listing.create', id: editing });
  $('#listing-dialog').close(); renderAdmin(); renderShop(); toast(editing ? 'Изменения сохранены' : 'Объявление отправлено на проверку');
});
$('#ticket-form').onsubmit = guarded(async e => {
  e.preventDefault(); const form = e.currentTarget, fields = Object.fromEntries(new FormData(form));
  const ticket = await mutate({ ...fields, type: 'ticket.create' });
  ticketIds.unshift(ticket.id); ticketReceipts.unshift(ticket); remember(); form.reset(); renderSupport(); toast('Обращение отправлено');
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
