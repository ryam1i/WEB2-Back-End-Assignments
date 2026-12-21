import { randomUUID } from 'node:crypto';
import * as repository from '../repositories/assets.repository.js';
import AppError from '../utils/AppError.js';
import { validateAsset } from '../../modules/validator.js';

const SORT_FIELDS = ['symbol', 'amount', 'buyPrice', 'buyDate'];
const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 50;

function toPositiveInt(value, fallback) {
  const number = Number(value);
  return Number.isInteger(number) && number > 0 ? number : fallback;
}

function round(value) {
  return Math.round(value * 100) / 100;
}

function compare(a, b, field) {
  if (typeof a[field] === 'number') {
    return a[field] - b[field];
  }
  return String(a[field]).localeCompare(String(b[field]));
}

function validate(input) {
  const { errors, asset } = validateAsset(input);

  if (errors.length > 0) {
    throw new AppError(400, errors.join('; '));
  }

  return asset;
}

function notFound(id) {
  return new AppError(404, `Asset with ID ${id} does not exist`);
}

function checkDuplicate(assets, asset) {
  const duplicate = assets.find(
    (item) => item.id !== asset.id && item.symbol === asset.symbol && item.buyDate === asset.buyDate
  );

  if (duplicate) {
    throw new AppError(409, `Asset ${asset.symbol} bought on ${asset.buyDate} already exists`);
  }
}

export async function getAll(query = {}) {
  let assets = await repository.findAll();

  if (query.symbol) {
    const symbol = query.symbol.trim().toUpperCase();
    assets = assets.filter((asset) => asset.symbol === symbol);
  }

  if (query.search) {
    const search = query.search.trim().toLowerCase();
    assets = assets.filter(
      (asset) => asset.name.toLowerCase().includes(search) || asset.symbol.toLowerCase().includes(search)
    );
  }

  if (SORT_FIELDS.includes(query.sort)) {
    const direction = query.order === 'desc' ? -1 : 1;
    assets = [...assets].sort((a, b) => compare(a, b, query.sort) * direction);
  }

  const page = toPositiveInt(query.page, 1);
  const limit = Math.min(toPositiveInt(query.limit, DEFAULT_LIMIT), MAX_LIMIT);
  const totalItems = assets.length;
  const totalPages = Math.ceil(totalItems / limit);
  const start = (page - 1) * limit;

  return {
    data: assets.slice(start, start + limit),
    pagination: { page, limit, totalItems, totalPages },
  };
}

export async function getById(id) {
  const asset = await repository.findById(id);

  if (!asset) {
    throw notFound(id);
  }

  return asset;
}

export async function create(input) {
  const asset = { id: randomUUID(), ...validate(input) };
  const assets = await repository.findAll();

  checkDuplicate(assets, asset);
  return repository.save(asset);
}

export async function replace(id, input) {
  const assets = await repository.findAll();

  if (!assets.some((item) => item.id === id)) {
    throw notFound(id);
  }

  const asset = { id, ...validate(input) };

  checkDuplicate(assets, asset);
  return repository.save(asset);
}

export async function patch(id, input) {
  const assets = await repository.findAll();
  const current = assets.find((item) => item.id === id);

  if (!current) {
    throw notFound(id);
  }

  if (input === null || typeof input !== 'object' || Array.isArray(input)) {
    throw new AppError(400, 'Request body must be a JSON object');
  }

  const asset = { id, ...validate({ ...current, ...input }) };

  checkDuplicate(assets, asset);
  return repository.save(asset);
}

export async function remove(id) {
  const assets = await repository.findAll();
  const rest = assets.filter((item) => item.id !== id);

  if (rest.length === assets.length) {
    throw notFound(id);
  }

  await repository.replaceAll(rest);
}

export async function getStats() {
  const assets = await repository.findAll();
  const bySymbol = {};
  let totalInvested = 0;

  for (const asset of assets) {
    const invested = asset.amount * asset.buyPrice;
    totalInvested += invested;

    if (!bySymbol[asset.symbol]) {
      bySymbol[asset.symbol] = { amount: 0, invested: 0, positions: 0 };
    }

    bySymbol[asset.symbol].amount += asset.amount;
    bySymbol[asset.symbol].invested += invested;
    bySymbol[asset.symbol].positions += 1;
  }

  let topAsset = null;

  for (const [symbol, info] of Object.entries(bySymbol)) {
    info.amount = Number(info.amount.toFixed(8));
    info.invested = round(info.invested);

    if (!topAsset || info.invested > topAsset.invested) {
      topAsset = { symbol, invested: info.invested };
    }
  }

  return {
    totalInvested: round(totalInvested),
    positionsCount: assets.length,
    bySymbol,
    topAsset,
  };
}
