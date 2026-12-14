const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim() !== '';
}

function isValidNumber(value) {
  return typeof value === 'number' && Number.isFinite(value);
}

function isRealDate(value) {
  if (typeof value !== 'string' || !DATE_PATTERN.test(value)) {
    return false;
  }
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function today() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}

export function validateAsset(body) {
  if (body === null || typeof body !== 'object' || Array.isArray(body)) {
    return { errors: ['Request body must be a JSON object'] };
  }

  const errors = [];
  const { symbol, name, amount, buyPrice, buyDate, isStaking } = body;

  if (!isNonEmptyString(symbol)) {
    errors.push('symbol is required and must be a non-empty string');
  }

  if (!isNonEmptyString(name)) {
    errors.push('name is required and must be a non-empty string');
  }

  if (!isValidNumber(amount) || amount <= 0) {
    errors.push('amount must be a number greater than 0');
  }

  if (!isValidNumber(buyPrice) || buyPrice < 0) {
    errors.push('buyPrice must be a number not less than 0');
  }

  if (!isRealDate(buyDate)) {
    errors.push('buyDate must be a valid date in format YYYY-MM-DD');
  } else if (buyDate > today()) {
    errors.push('buyDate cannot be in the future');
  }

  if (isStaking !== undefined && typeof isStaking !== 'boolean') {
    errors.push('isStaking must be true or false');
  }

  if (errors.length > 0) {
    return { errors };
  }

  const asset = {
    symbol: symbol.trim().toUpperCase(),
    name: name.trim(),
    amount,
    buyPrice,
    buyDate,
  };

  if (isStaking !== undefined) {
    asset.isStaking = isStaking;
  }

  return { errors: [], asset };
}
