import { pool } from '../config/db.js';

// Columns of an asset as the API shows it. NUMERIC and DATE are converted
// here, because pg returns NUMERIC as a string and DATE as a JS Date object.
const ASSET_COLUMNS = `
  a.id,
  a.coin_id AS "coinId",
  c.symbol,
  c.name,
  a.amount::float8 AS amount,
  a.buy_price::float8 AS "buyPrice",
  a.buy_date::text AS "buyDate"`;

// INSERT and UPDATE use a CTE: the row is saved and read back with the coin name in one query.
function selectSaved() {
  return `SELECT ${ASSET_COLUMNS} FROM saved a JOIN coins c ON c.id = a.coin_id`;
}

export async function findAll({ symbol, search } = {}) {
  const { rows } = await pool.query(
    `SELECT ${ASSET_COLUMNS}
     FROM assets a
     JOIN coins c ON c.id = a.coin_id
     WHERE ($1::text IS NULL OR c.symbol = $1)
       AND ($2::text IS NULL
            OR strpos(lower(c.name), lower($2)) > 0
            OR strpos(lower(c.symbol), lower($2)) > 0)
     ORDER BY a.id`,
    [symbol ?? null, search ?? null]
  );
  return rows;
}

export async function findById(id) {
  const { rows } = await pool.query(
    `SELECT ${ASSET_COLUMNS}
     FROM assets a
     JOIN coins c ON c.id = a.coin_id
     WHERE a.id = $1`,
    [id]
  );
  return rows[0] ?? null;
}

// Returns { id, symbol } of another asset with the same coin and date, or null.
export async function findDuplicate(coinId, buyDate, excludeId = null) {
  const { rows } = await pool.query(
    `SELECT a.id, c.symbol
     FROM assets a
     JOIN coins c ON c.id = a.coin_id
     WHERE a.coin_id = $1
       AND a.buy_date = $2
       AND ($3::int IS NULL OR a.id <> $3)
     LIMIT 1`,
    [coinId, buyDate, excludeId]
  );
  return rows[0] ?? null;
}

export async function create({ coinId, amount, buyPrice, buyDate }) {
  const { rows } = await pool.query(
    `WITH saved AS (
       INSERT INTO assets (coin_id, amount, buy_price, buy_date)
       VALUES ($1, $2, $3, $4)
       RETURNING *
     )
     ${selectSaved()}`,
    [coinId, amount, buyPrice, buyDate]
  );
  return rows[0];
}

export async function update(id, { coinId, amount, buyPrice, buyDate }) {
  const { rows } = await pool.query(
    `WITH saved AS (
       UPDATE assets
       SET coin_id = $2, amount = $3, buy_price = $4, buy_date = $5
       WHERE id = $1
       RETURNING *
     )
     ${selectSaved()}`,
    [id, coinId, amount, buyPrice, buyDate]
  );
  return rows[0] ?? null;
}

export async function remove(id) {
  const result = await pool.query('DELETE FROM assets WHERE id = $1', [id]);
  return result.rowCount > 0;
}
