const { createPool } = require('../config/database');

let pool = null;

function init() {
  if (pool) return pool;
  pool = createPool();
  return pool;
}

function getPool() {
  if (!pool) throw new Error('MySQL pool not initialized. Call init() at server start.');
  return pool;
}

async function close() {
  if (pool) {
    await pool.end();
    pool = null;
  }
}

module.exports = {
  init,
  getPool,
  close,
};
