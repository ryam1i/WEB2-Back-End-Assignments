import { pool } from '../config/db.js';

export async function findAll() {
  const { rows } = await pool.query('SELECT id, symbol, name FROM coins ORDER BY symbol');
  return rows;
}
