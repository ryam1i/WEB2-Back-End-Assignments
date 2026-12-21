const API_URL = '/api/assets';

const state = {
  page: 1,
  limit: 10,
  search: '',
  symbol: '',
  sort: '',
  order: 'asc',
  editingId: null,
};

const statsBox = document.getElementById('stats');
const holdingsList = document.getElementById('holdings');
const list = document.getElementById('list');
const notice = document.getElementById('notice');
const prevButton = document.getElementById('prev');
const nextButton = document.getElementById('next');
const pageInfo = document.getElementById('page-info');

const searchInput = document.getElementById('search');
const symbolSelect = document.getElementById('symbol');
const sortSelect = document.getElementById('sort');
const orderSelect = document.getElementById('order');
const limitSelect = document.getElementById('limit');

const formDialog = document.getElementById('form-dialog');
const assetForm = document.getElementById('asset-form');
const formTitle = document.getElementById('form-title');
const formErrors = document.getElementById('form-errors');

const detailDialog = document.getElementById('detail-dialog');
const detailTitle = document.getElementById('detail-title');
const detailList = document.getElementById('detail-list');

let noticeTimer;
let searchTimer;

function el(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) {
    node.textContent = text;
  }
  if (className) {
    node.className = className;
  }
  return node;
}

function money(value) {
  return '$' + Number(value).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function number(value) {
  return Number(value).toLocaleString('en-US', { maximumFractionDigits: 8 });
}

async function request(url, options) {
  const response = await fetch(url, options);

  if (response.status === 204) {
    return null;
  }

  const data = await response.json();

  if (!response.ok) {
    const error = new Error(data.message || data.error);
    error.details = data.details;
    throw error;
  }

  return data;
}

function showNotice(text, type) {
  clearTimeout(noticeTimer);
  notice.textContent = text;
  notice.className = `notice ${type}`;
  notice.hidden = false;

  if (type === 'success') {
    noticeTimer = setTimeout(() => {
      notice.hidden = true;
    }, 3000);
  }
}

function buildQuery() {
  const params = new URLSearchParams({ page: state.page, limit: state.limit });

  if (state.search) params.set('search', state.search);
  if (state.symbol) params.set('symbol', state.symbol);
  if (state.sort) {
    params.set('sort', state.sort);
    params.set('order', state.order);
  }

  return params;
}

async function loadStats() {
  try {
    const stats = await request(`${API_URL}/stats`);
    renderStats(stats);
  } catch (error) {
    statsBox.replaceChildren(el('p', `Could not load statistics: ${error.message}`, 'empty'));
  }
}

function renderStats(stats) {
  const top = stats.topAsset ? `${stats.topAsset.symbol} (${money(stats.topAsset.invested)})` : '-';
  const symbols = Object.keys(stats.bySymbol).sort();

  const cards = [
    ['Total invested', money(stats.totalInvested)],
    ['Positions', String(stats.positionsCount)],
    ['Different coins', String(symbols.length)],
    ['Biggest holding', top],
  ];

  statsBox.replaceChildren(
    ...cards.map(([label, value]) => {
      const card = el('div', undefined, 'stat');
      card.append(el('span', label), el('strong', value));
      return card;
    })
  );

  holdingsList.replaceChildren(
    ...symbols.map((symbol) => {
      const info = stats.bySymbol[symbol];
      return el('li', `${symbol}: ${number(info.amount)} (${money(info.invested)})`);
    })
  );

  fillSymbolSelect(symbols);
}

function fillSymbolSelect(symbols) {
  const current = state.symbol;
  const options = [new Option('All coins', '')];

  for (const symbol of symbols) {
    options.push(new Option(symbol, symbol));
  }

  symbolSelect.replaceChildren(...options);

  if (symbols.includes(current)) {
    symbolSelect.value = current;
  } else {
    state.symbol = '';
  }
}

async function loadAssets() {
  list.replaceChildren(el('p', 'Loading assets...', 'loading'));

  try {
    const result = await request(`${API_URL}?${buildQuery()}`);
    const { data, pagination } = result;

    if (data.length === 0 && pagination.totalPages > 0 && state.page > pagination.totalPages) {
      state.page = pagination.totalPages;
      return loadAssets();
    }

    renderAssets(data);
    renderPagination(pagination);
  } catch (error) {
    list.replaceChildren(el('p', error.message, 'empty'));
    showNotice(error.message, 'error');
    renderPagination({ page: 1, totalPages: 0, totalItems: 0 });
  }
}

function renderAssets(assets) {
  if (assets.length === 0) {
    list.replaceChildren(el('p', 'No assets found.', 'empty'));
    return;
  }

  const table = el('table');
  const head = el('tr');

  for (const [title, numeric] of [
    ['Symbol', false],
    ['Name', false],
    ['Amount', true],
    ['Buy price', true],
    ['Invested', true],
    ['Buy date', false],
    ['Staking', false],
    ['', false],
  ]) {
    head.append(el('th', title, numeric ? 'num' : ''));
  }

  const header = el('thead');
  header.append(head);
  table.append(header);

  const body = el('tbody');

  for (const asset of assets) {
    const row = el('tr');

    row.append(
      el('td', asset.symbol),
      el('td', asset.name),
      el('td', number(asset.amount), 'num'),
      el('td', money(asset.buyPrice), 'num'),
      el('td', money(asset.amount * asset.buyPrice), 'num'),
      el('td', asset.buyDate),
      el('td', asset.isStaking ? 'Yes' : 'No')
    );

    const actions = el('td', undefined, 'actions');
    const viewButton = el('button', 'View', 'secondary');
    const editButton = el('button', 'Edit', 'secondary');
    const deleteButton = el('button', 'Delete', 'danger');

    viewButton.addEventListener('click', () => showDetails(asset.id));
    editButton.addEventListener('click', () => openForm(asset));
    deleteButton.addEventListener('click', () => deleteAsset(asset));

    actions.append(viewButton, ' ', editButton, ' ', deleteButton);
    row.append(actions);
    body.append(row);
  }

  table.append(body);
  list.replaceChildren(table);
}

function renderPagination({ page, totalPages, totalItems }) {
  pageInfo.textContent = totalPages === 0
    ? 'No results'
    : `Page ${page} of ${totalPages} (${totalItems} assets)`;
  prevButton.disabled = page <= 1;
  nextButton.disabled = page >= totalPages;
}

async function showDetails(id) {
  try {
    const asset = await request(`${API_URL}/${encodeURIComponent(id)}`);

    detailTitle.textContent = `${asset.name} (${asset.symbol})`;

    const rows = [
      ['ID', asset.id],
      ['Amount', number(asset.amount)],
      ['Buy price', money(asset.buyPrice)],
      ['Invested', money(asset.amount * asset.buyPrice)],
      ['Buy date', asset.buyDate],
      ['Staking', asset.isStaking ? 'Yes' : 'No'],
    ];

    detailList.replaceChildren(
      ...rows.flatMap(([label, value]) => [el('dt', label), el('dd', value)])
    );

    detailDialog.showModal();
  } catch (error) {
    showNotice(error.message, 'error');
  }
}

function openForm(asset) {
  state.editingId = asset ? asset.id : null;
  formTitle.textContent = asset ? `Edit ${asset.symbol}` : 'Add asset';
  formErrors.replaceChildren();
  assetForm.reset();

  assetForm.elements.buyDate.max = new Date().toLocaleDateString('en-CA');

  if (asset) {
    assetForm.elements.symbol.value = asset.symbol;
    assetForm.elements.name.value = asset.name;
    assetForm.elements.amount.value = asset.amount;
    assetForm.elements.buyPrice.value = asset.buyPrice;
    assetForm.elements.buyDate.value = asset.buyDate;
    assetForm.elements.isStaking.checked = Boolean(asset.isStaking);
  }

  formDialog.showModal();
}

function readForm() {
  const form = assetForm.elements;

  return {
    symbol: form.symbol.value.trim(),
    name: form.name.value.trim(),
    amount: form.amount.value === '' ? undefined : Number(form.amount.value),
    buyPrice: form.buyPrice.value === '' ? undefined : Number(form.buyPrice.value),
    buyDate: form.buyDate.value || undefined,
    isStaking: form.isStaking.checked,
  };
}

async function refresh() {
  await loadStats();
  await loadAssets();
}

async function saveAsset(event) {
  event.preventDefault();
  formErrors.replaceChildren();

  const editing = state.editingId !== null;
  const url = editing ? `${API_URL}/${encodeURIComponent(state.editingId)}` : API_URL;

  try {
    await request(url, {
      method: editing ? 'PUT' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(readForm()),
    });
  } catch (error) {
    const messages = error.details
      ? error.details.map((item) => item.message)
      : [error.message];
    formErrors.replaceChildren(...messages.map((message) => el('li', message)));
    return;
  }

  formDialog.close();
  showNotice(editing ? 'Asset updated' : 'Asset added', 'success');
  await refresh();
}

async function deleteAsset(asset) {
  if (!confirm(`Delete ${asset.name} (${asset.symbol}) bought on ${asset.buyDate}?`)) {
    return;
  }

  try {
    await request(`${API_URL}/${encodeURIComponent(asset.id)}`, { method: 'DELETE' });
    showNotice('Asset deleted', 'success');
    await refresh();
  } catch (error) {
    showNotice(error.message, 'error');
  }
}

function resetFilters() {
  state.page = 1;
  state.search = '';
  state.symbol = '';
  state.sort = '';
  state.order = 'asc';
  searchInput.value = '';
  symbolSelect.value = '';
  sortSelect.value = '';
  orderSelect.value = 'asc';
}

function changeFilter(key, value) {
  state[key] = value;
  state.page = 1;
  loadAssets();
}

searchInput.addEventListener('input', () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => changeFilter('search', searchInput.value.trim()), 300);
});

symbolSelect.addEventListener('change', () => changeFilter('symbol', symbolSelect.value));
sortSelect.addEventListener('change', () => changeFilter('sort', sortSelect.value));
orderSelect.addEventListener('change', () => changeFilter('order', orderSelect.value));
limitSelect.addEventListener('change', () => changeFilter('limit', Number(limitSelect.value)));

document.getElementById('controls').addEventListener('submit', (event) => event.preventDefault());

document.getElementById('reset').addEventListener('click', () => {
  resetFilters();
  loadAssets();
});

document.getElementById('add').addEventListener('click', () => openForm(null));
document.getElementById('form-cancel').addEventListener('click', () => formDialog.close());
document.getElementById('detail-close').addEventListener('click', () => detailDialog.close());
assetForm.addEventListener('submit', saveAsset);

prevButton.addEventListener('click', () => {
  state.page -= 1;
  loadAssets();
});

nextButton.addEventListener('click', () => {
  state.page += 1;
  loadAssets();
});

refresh();
