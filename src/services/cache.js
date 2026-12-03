import pool from '../db/index.js';

export async function getCache(key) {
  const { rows } = await pool.query(
    'SELECT value FROM cache WHERE cache_key = $1 AND expires_at > NOW()',
    [key]
  );
  return rows[0]?.value ?? null;
}

export async function setCache(key, value, ttlSeconds = 3600) {
  await pool.query(
    `INSERT INTO cache (cache_key, value, expires_at)
     VALUES ($1, $2, NOW() + ($3 || ' seconds')::interval)
     ON CONFLICT (cache_key) DO UPDATE
       SET value = EXCLUDED.value, expires_at = EXCLUDED.expires_at`,
    [key, JSON.stringify(value), ttlSeconds]
  );
}

export async function evictExpired() {
  const { rowCount } = await pool.query('DELETE FROM cache WHERE expires_at <= NOW()');
  return rowCount;
}
