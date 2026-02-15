const mysql = require('mysql2/promise');
const fs = require('fs');
const path = require('path');
const config = require('../config');

async function initDb() {
  const cfg = { ...config.mysql, database: undefined };
  const connection = await mysql.createConnection(cfg);
  await connection.query(`CREATE DATABASE IF NOT EXISTS \`${config.mysql.database}\``);
  await connection.end();

  const pool = await mysql.createPool({ ...config.mysql, multipleStatements: true });
  const schemaPath = path.join(__dirname, '..', 'database', 'schema.sql');
  const schema = fs.readFileSync(schemaPath, 'utf8');
  await pool.query(schema);
  await pool.end();
  console.log('MySQL database and schema initialized');
}

initDb().catch((err) => {
  console.error(err);
  process.exit(1);
});
