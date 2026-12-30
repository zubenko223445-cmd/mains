import { renderGameListingFields, collectGameListingFields } from './game-listing-fields.js';

export function initSellerWorkspace({ getState, toast, money }) {
  const $ = s => document.querySelector(s);
  const el = (tag, cls = '', text = '') => {
    const n = document.createElement(tag);
    n.className = cls;
    n.textContent = text;
    return n;
  };
  const btn = (label, action, cls = '') => {
    const b = el('button', cls, label);
    b.type = 'button';
    b.onclick = () => Promise.resolve().then(action).catch(e => toast(e.message || 'Не удалось выполнить действие.'));
    return b;
  };
  let tab = 'listings', editing = null, image = '', store, busy = false;
  let data = { listings: [], sales: [], payouts: [] };
  const db = new Promise((resolve, reject) => {
    const request = indexedDB.open('kvestli-seller', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('workspace');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(new Error('Хранилище браузера недоступно.'));
  });
  async function read() {
    store = await db;
    return new Promise((resolve, reject) => {
      const request = store.transaction('workspace').objectStore('workspace').get('data');
      request.onsuccess = () => resolve(request.result);
      request.onerror = reject;
    });
  }
  async function save() {
    store = store || await db;
    return new Promise((resolve, reject) => {
      const tx = store.transaction('workspace', 'readwrite');
      tx.objectStore('workspace').put(data, 'data');
      tx.oncomplete = resolve;
      tx.onerror = () => reject(new Error('Не удалось сохранить записи в браузере.'));
    });
  }
  const ready = read().then(saved => { if (saved) data = saved; }).catch(e => toast(e.message));
  async function post(url, payload) {
    const response = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'Не удалось отправить запрос.');
    return result.result;
  }
  function photoPreview() {
    const img = $('#seller-image-preview');
    img.hidden = !image;
    if (image) img.src = image; else img.removeAttribute('src');
    $('#seller-image-remove').hidden = !image;
  }
  function open(item = null) {
    editing = item;
    image = item?.image || '';
    const form = $('#seller-form'), state = getState();
    form.reset();
    for (const [name, values] of [
      ['game', state.games.map(g => [g.id, g.name])],
      ['category', state.categories.map(c => [c, c])]
    ]) {
      form.elements[name].replaceChildren(...values.map(([value, label]) => new Option(label, value)));
    }
    if (item) for (const key of ['title','game','category','price','stock','server','dealType','seller','description']) form.elements[key].value = item[key] ?? '';
    form.elements.autoDelivery.checked = Boolean(item?.autoDelivery);
    const selectedGame = state.games.find(g => g.id === Number(form.elements.game.value));
    renderGameListingFields($('#seller-game-fields'), selectedGame?.name || '', form.elements.category.value, item?.gameFields || {});
    $('#seller-form-title').textContent = item ? 'Редактировать черновик' : 'Новое объявление';
    photoPreview();
    $('#seller-dialog').showModal();
  }
  $('#seller-image').onchange = async event => {
    const file = event.target.files[0];
    if (!file) return;
    try {
      if (!['image/jpeg','image/png','image/webp'].includes(file.type)) throw new Error('Выберите JPEG, PNG или WebP.');
      const bitmap = await createImageBitmap(file);
      const scale = Math.min(1, 960 / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      bitmap.close();
      let output = canvas.toDataURL('image/jpeg', .82);
      for (let quality = .72; output.length > 180000 && quality >= .22; quality -= .1) output = canvas.toDataURL('image/jpeg', quality);
      if (output.length > 180000) throw new Error('Изображение слишком большое.');
      image = output; photoPreview();
    } catch (e) { toast(e.message || 'Не удалось прочитать изображение.'); }
  };
  $('#seller-image-remove').onclick = () => { image = ''; $('#seller-image').value = ''; photoPreview(); };
  $('#seller-close').onclick = () => $('#seller-dialog').close();
  function fields() {
    const f = $('#seller-form');
    return { ...Object.fromEntries(new FormData(f)), game: Number(f.elements.game.value),
      price: Number(f.elements.price.value), stock: Number(f.elements.stock.value),
      autoDelivery: f.elements.autoDelivery.checked, image,
      gameFields: collectGameListingFields($('#seller-game-fields')) };
  }
  function refreshGameFields() {
    const form = $('#seller-form'), state = getState();
    const values = collectGameListingFields($('#seller-game-fields'));
    const selectedGame = state.games.find(g => g.id === Number(form.elements.game.value));
    renderGameListingFields($('#seller-game-fields'), selectedGame?.name || '', form.elements.category.value, values);
  }
  $('#seller-form').elements.game.onchange = refreshGameFields;
  $('#seller-form').elements.category.onchange = refreshGameFields;
  async function saveDraft(submit) {
    if (busy) return;
    if (submit && !$('#seller-form').reportValidity()) return;
    busy = true;
    try {
      const record = { ...fields(), localId: editing?.localId || crypto.randomUUID(), status: 'draft', updated: new Date().toISOString() };
      if (submit) {
        const result = await post('/api/seller-listings', record);
        record.listingId = result.id;
        record.status = 'submitted';
      }
      data.listings = [record, ...data.listings.filter(l => l.localId !== record.localId)];
      await save();
      $('#seller-dialog').close();
      tab = 'listings'; render();
      toast(submit ? 'Объявление отправлено на проверку' : 'Черновик сохранён');
    } finally { busy = false; }
  }
  $('#seller-save').onclick = () => saveDraft(false).catch(e => toast(e.message));
  $('#seller-form').onsubmit = event => {
    event.preventDefault(); saveDraft(true).catch(e => toast(e.message));
  };
  async function requestChange(record, hide) {
    let change = 'Прошу снять объявление с продажи.';
    if (!hide) {
      const price = prompt('Новая цена, ₽', String(record.price));
      if (price === null) return;
      const stock = prompt('Новый остаток', String(record.stock));
      if (stock === null) return;
      if (!(Number(price) > 0) || !Number.isFinite(Number(price)) ||
          !Number.isInteger(Number(stock)) || Number(stock) < 0 || stock.trim() === '') {
        throw new Error('Проверьте цену и остаток.');
      }
      change = 'Прошу изменить цену на ' + price + ' ₽ и остаток на ' + stock + '.';
    }
    const email = prompt('Электронная почта для ответа поддержки');
    if (!email) return;
    await post('/api/tickets', { email, subject: hide ? 'Снятие объявления' : 'Изменение объявления',
      message: 'Объявление ' + record.listingId + ' · ' + record.title + '\n' + change });
    toast('Запрос передан в поддержку');
  }
  function card(title, subtitle) {
    const n = el('article', 'seller-record');
    n.append(el('h3', '', title), el('p', 'muted', subtitle)); return n;
  }
  function render() {
    document.querySelectorAll('[data-seller-tab]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.sellerTab === tab)));
    const content = $('#seller-content'); content.replaceChildren();
    if (tab === 'listings') {
      if (!data.listings.length) content.append(el('p', 'empty muted', 'Здесь появятся ваши черновики и отправленные объявления.'));
      for (const item of data.listings) {
        const published = getState().listings.some(l => l.id === item.listingId);
        const status = item.status === 'draft' ? 'Черновик' : published ? 'Опубликовано' : 'Передано на проверку';
        const n = card(item.title || 'Без названия', status + (item.price ? ' · ' + money(item.price) : '') + ' · Остаток ' + (item.stock || 0));
        if (item.image) { const img = el('img', 'seller-thumb'); img.src = item.image; img.alt = ''; n.prepend(img); }
        const actions = el('div', 'actions');
        if (item.status === 'draft') {
          actions.append(btn('Редактировать', () => open(item)), btn('Удалить черновик', async () => {
            if (!confirm('Удалить черновик?')) return;
            data.listings = data.listings.filter(l => l.localId !== item.localId); await save(); render();
          }));
        } else {
          actions.append(btn('Изменить цену и остаток', () => requestChange(item, false)),
            btn('Снять с продажи', () => requestChange(item, true)));
          n.append(el('p', 'muted', 'Изменения отправляются на рассмотрение поддержки.'));
        }
        n.append(actions); content.append(n);
      }
    } else if (tab === 'sales') {
      content.append(el('p', 'muted', 'Личные записи о продажах в этом браузере. Автоматическая история заказов появится после подключения кабинетов.'));
      content.append(btn('＋ Записать продажу', async () => {
        const order = prompt('Номер заказа'); if (!order) return;
        const amount = Number(prompt('Сумма продажи, ₽')); if (!(amount > 0) || !Number.isFinite(amount)) return toast('Укажите сумму.');
        data.sales.unshift({ order, amount, created: new Date().toISOString() }); await save(); render();
      }, 'primary'));
      for (const sale of data.sales) content.append(card('Заказ ' + sale.order, money(sale.amount) + ' · ' + new Date(sale.created).toLocaleDateString('ru-RU')));
    } else {
      content.append(el('p', 'muted', 'Заявки передаются поддержке. Денежные переводы на сайте пока недоступны.'));
      content.append(btn('＋ Запросить выплату', async () => {
        const order = prompt('Номер заказа'); if (!order) return;
        const amount = Number(prompt('Запрашиваемая сумма, ₽')); if (!(amount > 0) || !Number.isFinite(amount)) return toast('Укажите сумму.');
        const email = prompt('Электронная почта для ответа'); if (!email) return;
        const result = await post('/api/tickets', { email, subject: 'Заявка на выплату',
          message: 'Заказ ' + order + '. Запрашиваемая сумма: ' + money(amount) + '.' });
        data.payouts.unshift({ order, amount, id: result.id }); await save(); render(); toast('Заявка отправлена');
      }, 'primary'));
      for (const payout of data.payouts) content.append(card('Заявка ' + payout.id, money(payout.amount) + ' · Заказ ' + payout.order));
    }
  }
  document.querySelectorAll('[data-seller-tab]').forEach(b => b.onclick = () => { tab = b.dataset.sellerTab; render(); });
  $('#seller-create').onclick = () => open();
  return { render: () => ready.then(render), open: () => open() };
}
