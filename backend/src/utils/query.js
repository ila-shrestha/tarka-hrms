import pg from 'pg';
import pool from '../config/db.js';

// Make the database return values the way JSON and JavaScript expect them:
//  - DATE stays a plain "2026-12-01" string (no time zone shift)
//  - NUMERIC (days, hours, ratings) becomes a number instead of a string
//  - COUNT() (bigint) becomes a number
pg.types.setTypeParser(1082, (value) => value);
pg.types.setTypeParser(1700, (value) => parseFloat(value));
pg.types.setTypeParser(20, (value) => parseInt(value, 10));

const toCamel = (name) => name.replace(/_([a-z])/g, (_, c) => c.toUpperCase());

const camelRow = (row) =>
  Object.fromEntries(Object.entries(row).map(([key, value]) => [toCamel(key), value]));

// Run a query, get back an array of rows with camelCase keys.
// `db` is the pool by default, or a client when inside a transaction.
export async function many(text, params = [], db = pool) {
  const result = await db.query(text, params);
  return result.rows.map(camelRow);
}

// Run a query, get back the first row or null.
export async function one(text, params = [], db = pool) {
  const rows = await many(text, params, db);
  return rows[0] ?? null;
}

export { pool };
