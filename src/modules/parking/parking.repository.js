const { VEHICLE_TO_ELIGIBLE_SPOTS } = require('../../constants');

/**
 * Parking data access. All methods accept optional connection for transactions.
 * When connection is provided, caller is responsible for commit/rollback/release.
 */
async function getSpotsByAvailability(pool, lotId = null, connection = null) {
  const conn = connection || await pool.getConnection();
  try {
    let sql = `
      SELECT ps.id, ps.floor_id, ps.spot_number, ps.size, ps.status,
             f.level AS floor_level, f.lot_id
      FROM parking_spot ps
      JOIN floor f ON ps.floor_id = f.id
      WHERE ps.status = 'AVAILABLE'
    `;
    const params = [];
    if (lotId != null) {
      sql += ' AND f.lot_id = ?';
      params.push(lotId);
    }
    sql += ' ORDER BY f.level, ps.spot_number';
    const [rows] = await conn.execute(sql, params);
    return rows;
  } finally {
    if (!connection) conn.release();
  }
}

/**
 * Allocate one available spot for vehicle type and mark OCCUPIED.
 * Must be called with connection inside a transaction (for locking).
 */
async function allocateSpotForVehicle(connection, vehicleType, lotId = null) {
  const eligibleSizes = VEHICLE_TO_ELIGIBLE_SPOTS[vehicleType];
  if (!eligibleSizes?.length) return null;

  const placeholders = eligibleSizes.map(() => '?').join(',');
  let sql = `
    SELECT ps.id, ps.floor_id, ps.spot_number, ps.size
    FROM parking_spot ps
    JOIN floor f ON ps.floor_id = f.id
    WHERE ps.status = 'AVAILABLE' AND ps.size IN (${placeholders})
  `;
  const params = [...eligibleSizes];
  if (lotId != null) {
    sql += ' AND f.lot_id = ?';
    params.push(lotId);
  }
  sql += ` ORDER BY FIELD(ps.size, 'MOTORCYCLE', 'CAR', 'BUS'), f.level, ps.spot_number LIMIT 1 FOR UPDATE`;
  const [rows] = await connection.execute(sql, params);
  const row = rows[0];
  if (!row) return null;

  await connection.execute('UPDATE parking_spot SET status = ? WHERE id = ?', ['OCCUPIED', row.id]);
  return row;
}

async function releaseSpot(pool, spotId, connection = null) {
  const conn = connection || await pool.getConnection();
  try {
    const [result] = await conn.execute('UPDATE parking_spot SET status = ? WHERE id = ?', ['AVAILABLE', spotId]);
    return result.affectedRows > 0;
  } finally {
    if (!connection) conn.release();
  }
}

async function getAvailabilitySummary(pool, lotId = null, connection = null) {
  const conn = connection || await pool.getConnection();
  try {
  let sql = `
    SELECT ps.size, ps.status, COUNT(*) AS count
    FROM parking_spot ps
    JOIN floor f ON ps.floor_id = f.id
  `;
  const params = [];
  if (lotId != null) {
    sql += ' WHERE f.lot_id = ?';
    params.push(lotId);
  }
  sql += ' GROUP BY ps.size, ps.status';
    const [rows] = await conn.execute(sql, params);
    return rows;
  } finally {
    if (!connection) conn.release();
  }
}

async function findOrCreateVehicle(connection, licensePlate, vehicleType) {
  const [existing] = await connection.execute(
    'SELECT id, license_plate, vehicle_type FROM vehicle WHERE license_plate = ?',
    [licensePlate]
  );
  if (existing.length > 0) return existing[0];

  const [ins] = await connection.execute(
    'INSERT INTO vehicle (license_plate, vehicle_type) VALUES (?, ?)',
    [licensePlate, vehicleType]
  );
  const [rows] = await connection.execute('SELECT id, license_plate, vehicle_type FROM vehicle WHERE id = ?', [
    ins.insertId,
  ]);
  return rows[0];
}

async function getVehicleById(pool, id, connection = null) {
  const conn = connection || await pool.getConnection();
  try {
    const [rows] = await conn.execute('SELECT id, license_plate, vehicle_type FROM vehicle WHERE id = ?', [id]);
    return rows[0] || null;
  } finally {
    if (!connection) conn.release();
  }
}

async function getActiveTransactionByVehicle(connection, vehicleId) {
  const [rows] = await connection.execute(
    'SELECT * FROM parking_transaction WHERE vehicle_id = ? AND status = ?',
    [vehicleId, 'ACTIVE']
  );
  return rows[0] || null;
}

async function getActiveTransactionByVehicleLicense(connection, licensePlate) {
  const [rows] = await connection.execute(
    `SELECT t.* FROM parking_transaction t
     JOIN vehicle v ON t.vehicle_id = v.id
     WHERE v.license_plate = ? AND t.status = 'ACTIVE'`,
    [licensePlate]
  );
  return rows[0] || null;
}

async function createTransaction(connection, vehicleId, spotId, entryTime) {
  const entry = entryTime || new Date().toISOString().slice(0, 19).replace('T', ' ');
  const [result] = await connection.execute(
    'INSERT INTO parking_transaction (vehicle_id, spot_id, entry_time, status) VALUES (?, ?, ?, ?)',
    [vehicleId, spotId, entry, 'ACTIVE']
  );
  const [rows] = await connection.execute('SELECT * FROM parking_transaction WHERE id = ?', [result.insertId]);
  return rows[0];
}

async function completeTransaction(connection, transactionId, exitTime, feePaid) {
  const exit =
    typeof exitTime === 'string' && exitTime.includes('T')
      ? exitTime.slice(0, 19).replace('T', ' ')
      : exitTime;
  await connection.execute(
    'UPDATE parking_transaction SET exit_time = ?, fee_paid = ?, status = ? WHERE id = ?',
    [exit, feePaid, 'COMPLETED', transactionId]
  );
  const [rows] = await connection.execute('SELECT * FROM parking_transaction WHERE id = ?', [transactionId]);
  return rows[0];
}

module.exports = {
  getSpotsByAvailability,
  allocateSpotForVehicle,
  releaseSpot,
  getAvailabilitySummary,
  findOrCreateVehicle,
  getVehicleById,
  getActiveTransactionByVehicle,
  getActiveTransactionByVehicleLicense,
  createTransaction,
  completeTransaction,
};
