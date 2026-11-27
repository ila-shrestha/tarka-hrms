import pool from '../config/db.js';

// Run several queries as ONE unit: either all of them are saved, or none.
// Usage: await withTransaction(async (client) => { ... pass `client` as the last argument ... })
export async function withTransaction(work) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await work(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}
