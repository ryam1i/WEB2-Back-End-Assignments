import * as repository from '../repositories/assets.repository.js';
import AppError from '../utils/AppError.js';
import { DEFAULT_LIMIT } from '../config/query.js';

function round(value) {
  return Math.round(value * 100) / 100;
}

function compare(a, b, field) {
  if (typeof a[field] === 'number') {
    return a[field] - b[field];
  }
  return String(a[field]).localeCompare(String(b[field]));
}

function pickFields(input) {
  const asset = {};

  if (input.coinId !== undefined) asset.coinId = input.coinId;
  if (input.amount !== undefined) asset.amount = input.amount;
  if (input.buyPrice !== undefined) asset.buyPrice = input.buyPrice;
  if (input.buyDate !== undefined) asset.buyDate = input.buyDate;

  return asset;
}

function notFound(id) {
  return new AppError(404, `Asset with ID ${id} does not exist`);
}

async function checkDuplicate(asset, excludeId = null) {
  const duplicate = await repository.findDuplicate(asset.coinId, asset.buyDate, excludeId);

  if (duplicate) {
    throw new AppError(409, `Asset ${duplicate.symbol} bought on ${asset.buyDate} already exists`);
  }
}

export async function getAll(query = {}) {
  // filter and search are done by the database (WHERE)
  let assets = await repository.findAll({
    symbol: query.symbol ? query.symbol.trim().toUpperCase() : undefined,
    search: query.search ? query.search.trim() : undefined,
  });

  if (query.sort) {
    const direction = query.order === 'desc' ? -1 : 1;
    assets = [...assets].sort((a, b) => compare(a, b, query.sort) * direction);
  }

  const page = Number(query.page) || 1;
  const limit = Number(query.limit) || DEFAULT_LIMIT;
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
  const asset = pickFields(input);

  await checkDuplicate(asset);
  return repository.create(asset);
}

export async function replace(id, input) {
  await getById(id);

  const asset = pickFields(input);

  await checkDuplicate(asset, id);

  const updated = await repository.update(id, asset);

  if (!updated) {
    throw notFound(id);
  }

  return updated;
}

export async function patch(id, input) {
  const current = await getById(id);
  const asset = {
    coinId: current.coinId,
    amount: current.amount,
    buyPrice: current.buyPrice,
    buyDate: current.buyDate,
    ...pickFields(input),
  };

  await checkDuplicate(asset, id);

  const updated = await repository.update(id, asset);

  if (!updated) {
    throw notFound(id);
  }

  return updated;
}

export async function remove(id) {
  const removed = await repository.remove(id);

  if (!removed) {
    throw notFound(id);
  }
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
