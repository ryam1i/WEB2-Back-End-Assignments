const API_URL = '/api/assets';
const DEFAULT_FILTERS = { search: '', symbol: '', sort: '', order: 'asc', page: 1 };

const state = { ...DEFAULT_FILTERS, limit: 10 };
const assetsOnPage = new Map();
let editingId = null;
let listRequestNumber = 0;
let notice = '';

const FIELD_NAMES = ['symbol', 'name', 'amount', 'buyPrice', 'buyDate'];

const $ = (id) => document.getElementById(id);

const toolbar = $('toolbar');
const searchInput = $('search');
const symbolInput = $('symbol-filter');
const sortSelect = $('sort');
const orderSelect = $('order');
const limitSelect = $('limit');
const resetFiltersButton = $('reset-filters');
const statusLine = $('status');
const assetsBody = $('assets-body');
const assetsTable = $('assets-table');
const prevButton = $('prev-page');
const nextButton = $('next-page');
const pageInfo = $('page-info');

const form = $('asset-form');
const formTitle = $('form-title');
const formError = $('form-error');
const submitButton = $('submit-button');
const cancelEditButton = $('cancel-edit');

const detailDialog = $('detail-dialog');
const detailBody = $('detail-body');

const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const usdPrecise = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 6 });
const formatAmount = (value) => Number(value).toLocaleString('en-US', { maximumFractionDigits: 8 });

function el(tag, { className, text, attrs = {}, onClick } = {}, children = []) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, value);
  if (onClick) node.addEventListener('click', onClick);
  node.append(...children);
  return node;
}

function debounce(fn, delay = 300) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
}

class ApiError extends Error {
  constructor(status, message, details = null) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

async function api(url, options = {}) {
  let response;
  try {
    response = await fetch(url, options);
  } catch {
    throw new ApiError(0, 'Cannot reach the server. Check that it is running and try again.');
  }

  let body = null;
  if (response.status !== 204) {
    try { body = await response.json(); } catch { body = null; }
  }

  if (!response.ok) {
    const details = Array.isArray(body?.details) ? body.details : null;
    const message = details
      ? 'Some fields need attention.'
      : body?.message || body?.error || `Request failed with status ${response.status}`;
    throw new ApiError(response.status, message, details);
  }
  return body;
}

function sendJson(method, url, payload) {
  return api(url, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

function setStatus(text, kind = '') {
  statusLine.textContent = text;
  statusLine.className = `status ${kind ? `is-${kind}` : ''}`.trim();
}

function messageRow(text, { isError = false, actionLabel, onAction } = {}) {
  const cell = el('td', { text, attrs: { colspan: '6' } });
  if (actionLabel) {
    cell.append(el('br'), el('button', { className: 'button', text: actionLabel, attrs: { type: 'button' }, onClick: onAction }));
  }
  assetsBody.replaceChildren(el('tr', { className: `message-row${isError ? ' is-error' : ''}` }, [cell]));
}

function filtersAreActive() {
  return Boolean(state.search || state.symbol);
}

function cell(label, text, className) {
  return el('td', { text, className, attrs: { 'data-label': label } });
}

function renderRows(assets) {
  assetsOnPage.clear();

  if (assets.length === 0) {
    if (filtersAreActive()) {
      messageRow('No purchases match these filters.', { actionLabel: 'Clear filters', onAction: resetFilters });
    } else {
      messageRow('No purchases yet. Add the first one with the form.');
    }
    return;
  }

  const rows = assets.map((asset) => {
    assetsOnPage.set(asset.id, asset);

    const assetCell = el('td', { className: 'asset-cell' }, [
      el('strong', { text: asset.symbol }),
      el('span', { text: asset.name }),
    ]);

    const actions = el('td', { className: 'actions' }, [
      el('button', {
        className: 'button button-small', text: 'Details',
        attrs: { type: 'button', 'aria-label': `Details for ${asset.symbol} bought on ${asset.buyDate}` },
        onClick: () => showDetails(asset.id),
      }),
      el('button', {
        className: 'button button-small', text: 'Edit',
        attrs: { type: 'button', 'aria-label': `Edit ${asset.symbol} bought on ${asset.buyDate}` },
        onClick: () => startEdit(asset),
      }),
      el('button', {
        className: 'button button-small button-danger', text: 'Delete',
        attrs: { type: 'button', 'aria-label': `Delete ${asset.symbol} bought on ${asset.buyDate}` },
        onClick: () => deleteAsset(asset),
      }),
    ]);

    const row = el('tr', { attrs: { 'data-id': asset.id } }, [
      assetCell,
      cell('Amount', formatAmount(asset.amount), 'num'),
      cell('Buy price', usdPrecise.format(asset.buyPrice), 'num'),
      cell('Invested', usd.format(asset.amount * asset.buyPrice), 'num'),
      cell('Bought on', asset.buyDate, 'date-cell'),
      actions,
    ]);
    if (asset.id === editingId) row.classList.add('is-editing');
    return row;
  });

  assetsBody.replaceChildren(...rows);
}

function renderPager(pagination) {
  if (!pagination) {
    prevButton.disabled = true;
    nextButton.disabled = true;
    pageInfo.textContent = 'Page \u2014';
    return;
  }
  const totalPages = Math.max(pagination.totalPages, 1);
  pageInfo.textContent = `Page ${pagination.page} of ${totalPages}`;
  prevButton.disabled = pagination.page <= 1;
  nextButton.disabled = pagination.page >= totalPages;
}

function queryString() {
  const params = new URLSearchParams();
  if (state.search) params.set('search', state.search);
  if (state.symbol) params.set('symbol', state.symbol.toUpperCase());
  if (state.sort) {
    params.set('sort', state.sort);
    params.set('order', state.order);
  }
  params.set('page', String(state.page));
  params.set('limit', String(state.limit));
  return params.toString();
}

async function loadAssets() {
  const requestNumber = ++listRequestNumber;
  assetsTable.setAttribute('aria-busy', 'true');
  messageRow('Loading purchases\u2026');
  setStatus('Loading\u2026');
  renderPager(null);

  try {
    const { data, pagination } = await api(`${API_URL}?${queryString()}`);
    if (requestNumber !== listRequestNumber) return;

    if (pagination.totalPages > 0 && state.page > pagination.totalPages) {
      state.page = pagination.totalPages;
      return loadAssets();
    }

    renderRows(data);
    renderPager(pagination);

    const from = data.length ? (pagination.page - 1) * pagination.limit + 1 : 0;
    const to = from ? from + data.length - 1 : 0;
    const summary = pagination.totalItems === 0
      ? '0 purchases found.'
      : `Showing ${from}\u2013${to} of ${pagination.totalItems} purchases.`;
    setStatus(notice ? `${notice} ${summary}` : summary, notice ? 'success' : '');
    notice = '';
  } catch (error) {
    if (requestNumber !== listRequestNumber) return;
    messageRow(error.message, { isError: true, actionLabel: 'Try again', onAction: loadAssets });
    setStatus('The list could not be loaded.', 'error');
    renderPager(null);
  } finally {
    if (requestNumber === listRequestNumber) assetsTable.removeAttribute('aria-busy');
  }
}

async function loadStats() {
  const errorLine = $('stats-error');
  try {
    const stats = await api(`${API_URL}/stats`);
    errorLine.hidden = true;

    $('stat-total').textContent = usd.format(stats.totalInvested ?? 0);
    $('stat-count').textContent = String(stats.positionsCount ?? 0);

    const top = $('stat-top');
    top.replaceChildren();
    if (stats.topAsset && typeof stats.topAsset === 'object') {
      const invested = stats.topAsset.invested ?? stats.topAsset.totalInvested;
      top.append(document.createTextNode(stats.topAsset.symbol ?? ''));
      if (invested !== undefined) top.append(document.createTextNode(' '), el('small', { text: usd.format(invested) }));
    } else {
      top.textContent = stats.topAsset ? String(stats.topAsset) : 'None yet';
    }

    fillSymbolOptions(stats.bySymbol);
  } catch (error) {
    errorLine.textContent = `Statistics are unavailable: ${error.message}`;
    errorLine.hidden = false;
  }
}

function fillSymbolOptions(bySymbol) {
  let symbols = [];
  if (Array.isArray(bySymbol)) symbols = bySymbol.map((item) => (typeof item === 'string' ? item : item.symbol));
  else if (bySymbol && typeof bySymbol === 'object') symbols = Object.keys(bySymbol);

  $('symbol-options').replaceChildren(
    ...symbols.filter(Boolean).sort().map((symbol) => el('option', { attrs: { value: symbol } }))
  );
}

async function showDetails(id) {
  detailBody.replaceChildren(el('p', { text: 'Loading\u2026' }));
  if (!detailDialog.open) detailDialog.showModal();

  try {
    const asset = await api(`${API_URL}/${encodeURIComponent(id)}`);
    const rows = [
      ['Symbol', asset.symbol],
      ['Name', asset.name],
      ['Amount', formatAmount(asset.amount)],
      ['Buy price', usdPrecise.format(asset.buyPrice)],
      ['Invested', usd.format(asset.amount * asset.buyPrice)],
      ['Bought on', asset.buyDate],
      ['ID', asset.id],
    ];
    const list = el('dl');
    for (const [label, value] of rows) list.append(el('dt', { text: label }), el('dd', { text: String(value) }));
    detailBody.replaceChildren(list);
  } catch (error) {
    detailBody.replaceChildren(el('p', { className: 'form-error', text: error.message }));
    if (error.status === 404) loadAssets();
  }
}

function clearFormErrors() {
  formError.textContent = '';
  for (const name of FIELD_NAMES) {
    $(`err-${name}`).textContent = '';
    const input = $(`f-${name}`);
    input.removeAttribute('aria-invalid');
    input.removeAttribute('aria-describedby');
  }
}

function showFormErrors(details) {
  const general = [];
  let firstInvalid = null;

  for (const { field, message } of details) {
    const errorNode = FIELD_NAMES.includes(field) ? $(`err-${field}`) : null;
    if (!errorNode) {
      general.push(message);
      continue;
    }
    errorNode.textContent = message;
    const input = $(`f-${field}`);
    input.setAttribute('aria-invalid', 'true');
    input.setAttribute('aria-describedby', errorNode.id);
    firstInvalid ??= input;
  }

  formError.textContent = general.join(' ');
  firstInvalid?.focus();
}

function detailsFromMessage(message) {
  return message.split('; ').map((text) => {
    const field = text.split(' ')[0];
    return {
      field: FIELD_NAMES.includes(field) ? field : 'body',
      message: text.charAt(0).toUpperCase() + text.slice(1),
    };
  });
}

function readForm() {
  const value = (name) => $(`f-${name}`).value.trim();
  const number = (name) => (value(name) === '' ? '' : Number(value(name)));
  return {
    symbol: value('symbol'),
    name: value('name'),
    amount: number('amount'),
    buyPrice: number('buyPrice'),
    buyDate: value('buyDate'),
  };
}

function markEditingRow() {
  for (const row of assetsBody.querySelectorAll('tr[data-id]')) {
    row.classList.toggle('is-editing', row.dataset.id === editingId);
  }
}

function startEdit(asset) {
  editingId = asset.id;
  for (const name of FIELD_NAMES) $(`f-${name}`).value = asset[name];
  clearFormErrors();
  formTitle.textContent = `Edit ${asset.symbol} purchase`;
  submitButton.textContent = 'Save changes';
  cancelEditButton.hidden = false;
  markEditingRow();
  $('f-symbol').focus();
  form.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}

function exitEdit() {
  editingId = null;
  form.reset();
  clearFormErrors();
  formTitle.textContent = 'Add a purchase';
  submitButton.textContent = 'Add purchase';
  cancelEditButton.hidden = true;
  markEditingRow();
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  clearFormErrors();

  const isEdit = editingId !== null;
  const url = isEdit ? `${API_URL}/${encodeURIComponent(editingId)}` : API_URL;
  submitButton.disabled = true;
  submitButton.textContent = isEdit ? 'Saving\u2026' : 'Adding\u2026';

  try {
    await sendJson(isEdit ? 'PUT' : 'POST', url, readForm());
    notice = isEdit ? 'Purchase updated.' : 'Purchase added.';
    exitEdit();
    await Promise.all([loadAssets(), loadStats()]);
  } catch (error) {
    const details = error.details || (error.status === 400 ? detailsFromMessage(error.message) : null);
    if (details) {
      showFormErrors(details);
    } else {
      formError.textContent = error.message;
      if (error.status === 404) loadAssets();
    }
  } finally {
    submitButton.disabled = false;
    submitButton.textContent = editingId !== null ? 'Save changes' : 'Add purchase';
  }
});

cancelEditButton.addEventListener('click', exitEdit);

async function deleteAsset(asset) {
  if (!window.confirm(`Delete ${asset.symbol} bought on ${asset.buyDate}? This cannot be undone.`)) return;

  try {
    await api(`${API_URL}/${encodeURIComponent(asset.id)}`, { method: 'DELETE' });
    notice = 'Purchase deleted.';
    if (editingId === asset.id) exitEdit();
    await Promise.all([loadAssets(), loadStats()]);
  } catch (error) {
    setStatus(`Could not delete: ${error.message}`, 'error');
    if (error.status === 404) loadAssets();
  }
}

function applyToolbar() {
  state.search = searchInput.value.trim();
  state.symbol = symbolInput.value.trim();
  state.sort = sortSelect.value;
  state.order = orderSelect.value;
  state.limit = Number(limitSelect.value);
  state.page = 1;
  loadAssets();
}

function resetFilters() {
  searchInput.value = '';
  symbolInput.value = '';
  sortSelect.value = '';
  orderSelect.value = 'asc';
  Object.assign(state, DEFAULT_FILTERS);
  loadAssets();
}

const applyToolbarSoon = debounce(applyToolbar);

toolbar.addEventListener('submit', (event) => event.preventDefault());
searchInput.addEventListener('input', applyToolbarSoon);
symbolInput.addEventListener('input', applyToolbarSoon);
for (const select of [sortSelect, orderSelect, limitSelect]) select.addEventListener('change', applyToolbar);
resetFiltersButton.addEventListener('click', resetFilters);

prevButton.addEventListener('click', () => { state.page -= 1; loadAssets(); });
nextButton.addEventListener('click', () => { state.page += 1; loadAssets(); });

loadStats();
loadAssets();
