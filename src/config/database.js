const mysql = require('mysql2/promise');
const config = require('./index');

function createPool() {
  return mysql.createPool(config.mysql);
}

module.exports = { createPool };
