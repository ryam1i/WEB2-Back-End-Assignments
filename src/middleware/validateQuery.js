import AppError from '../utils/AppError.js';
import { SORT_FIELDS, MAX_LIMIT } from '../config/query.js';

const SYMBOL_PATTERN = /^[A-Za-z0-9]{1,10}$/;
const INTEGER_PATTERN = /^\d+$/;

export default function validateQuery(req, res, next) {
  const { symbol, search, sort, order, page, limit } = req.query;
  const details = [];

  for (const [field, value] of Object.entries({ symbol, search, sort, order, page, limit })) {
    if (value !== undefined && typeof value !== 'string') {
      details.push({ field, message: `${field} must be sent only once` });
    }
  }

  if (details.length === 0) {
    if (symbol !== undefined && !SYMBOL_PATTERN.test(symbol.trim())) {
      details.push({ field: 'symbol', message: 'Symbol must be 1-10 letters or digits' });
    }

    if (search !== undefined && search.length > 50) {
      details.push({ field: 'search', message: 'Search must be at most 50 characters' });
    }

    if (sort !== undefined && !SORT_FIELDS.includes(sort)) {
      details.push({ field: 'sort', message: `Sort must be one of: ${SORT_FIELDS.join(', ')}` });
    }

    if (order !== undefined && order !== 'asc' && order !== 'desc') {
      details.push({ field: 'order', message: 'Order must be asc or desc' });
    }

    if (page !== undefined && (!INTEGER_PATTERN.test(page) || Number(page) < 1)) {
      details.push({ field: 'page', message: 'Page must be a positive integer' });
    }

    if (limit !== undefined && (!INTEGER_PATTERN.test(limit) || Number(limit) < 1 || Number(limit) > MAX_LIMIT)) {
      details.push({ field: 'limit', message: `Limit must be an integer from 1 to ${MAX_LIMIT}` });
    }
  }

  if (details.length > 0) {
    throw new AppError(400, 'Validation failed', details);
  }

  next();
}
