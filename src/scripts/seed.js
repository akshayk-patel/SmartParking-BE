const mysql = require('mysql2/promise');
const config = require('../config');

async function seed() {
  const pool = await mysql.createPool(config.mysql);

  await pool.execute('INSERT IGNORE INTO parking_lot (id, name) VALUES (1, ?)', ['Main Lot']);

  await pool.execute('INSERT IGNORE INTO floor (id, lot_id, level) VALUES (1, 1, 1), (2, 1, 2)');

  const spots = [
    [1, 'M1', 'MOTORCYCLE'],
    [1, 'M2', 'MOTORCYCLE'],
    [1, 'C1', 'CAR'],
    [1, 'C2', 'CAR'],
    [1, 'C3', 'CAR'],
    [1, 'B1', 'BUS'],
    [2, 'M1', 'MOTORCYCLE'],
    [2, 'M2', 'MOTORCYCLE'],
    [2, 'C1', 'CAR'],
    [2, 'C2', 'CAR'],
    [2, 'C3', 'CAR'],
    [2, 'C4', 'CAR'],
    [2, 'B1', 'BUS'],
    [2, 'B2', 'BUS'],
  ];
  for (const [floorId, spotNumber, size] of spots) {
    await pool.execute(
      'INSERT IGNORE INTO parking_spot (floor_id, spot_number, size) VALUES (?, ?, ?)',
      [floorId, spotNumber, size]
    );
  }

  await pool.end();
  console.log('Seeded parking lot with 2 floors and 14 spots.');
}

seed().catch((err) => {
  console.error(err);
  process.exit(1);
});
