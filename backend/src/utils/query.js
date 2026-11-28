import pool from '../config/db.js';

export { pool };

// Convert PostgreSQL snake_case column names to JavaScript camelCase.
function camelizeRow(row) {
  if (!row) return null;

  return Object.fromEntries(
    Object.entries(row).map(([key, value]) => [
      key.replace(/_([a-z])/g, (_, letter) => letter.toUpperCase()),
      value,
    ])
  );
}

// Execute a query and return the first row, or null.
export async function one(text, params = [], db = pool) {
  const result = await db.query(text, params);
  return camelizeRow(result.rows[0] ?? null);
}

// Execute a query and return all rows.
export async function many(text, params = [], db = pool) {
  const result = await db.query(text, params);
  return result.rows.map(camelizeRow);
}
