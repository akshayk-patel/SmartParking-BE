const repo = require('./parking.repository');
const { calculateFee } = require('../../helpers/feeCalculator');

/**
 * Check-in: allocate spot, create vehicle if needed, create active transaction.
 * Uses a single DB transaction so concurrent check-ins cannot get the same spot.
 */
async function checkIn(pool, redis, licensePlate, vehicleType, lotId = null) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const vehicle = await repo.findOrCreateVehicle(connection, licensePlate, vehicleType);
    const existing = await repo.getActiveTransactionByVehicle(connection, vehicle.id);
    if (existing) {
      const err = new Error('Vehicle already has an active parking session');
      err.code = 'ALREADY_PARKED';
      err.statusCode = 409;
      err.expose = true;
      throw err;
    }
    const spot = await repo.allocateSpotForVehicle(connection, vehicleType, lotId);
    if (!spot) {
      const err = new Error('No available spot for this vehicle type');
      err.code = 'NO_SPOT_AVAILABLE';
      err.statusCode = 503;
      err.expose = true;
      throw err;
    }
    const entryTime = new Date().toISOString().slice(0, 19).replace('T', ' ');
    const txn = await repo.createTransaction(connection, vehicle.id, spot.id, entryTime);
    await connection.commit();

    if (redis) {
      await redis.del(`availability:${lotId ?? 'all'}`).catch(() => {});
    }

    return {
      transactionId: txn.id,
      spotId: spot.id,
      spotNumber: spot.spot_number,
      floorId: spot.floor_id,
      size: spot.size,
      entryTime: txn.entry_time,
    };
  } catch (err) {
    await connection.rollback();
    throw err;
  } finally {
    connection.release();
  }
}

/**
 * Check-out: resolve active transaction by license, compute fee, release spot.
 */
async function checkOut(pool, redis, licensePlate) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const active = await repo.getActiveTransactionByVehicleLicense(connection, licensePlate);
    if (!active) {
      const err = new Error('No active parking session for this vehicle');
      err.code = 'NO_ACTIVE_SESSION';
      err.statusCode = 404;
      err.expose = true;
      throw err;
    }
    const vehicle = await repo.getVehicleById(pool, active.vehicle_id, connection);
    const exitTime = new Date().toISOString().slice(0, 19).replace('T', ' ');
    const fee = calculateFee(active.entry_time, exitTime, vehicle.vehicle_type);
    await repo.completeTransaction(connection, active.id, exitTime, fee);
    await repo.releaseSpot(pool, active.spot_id, connection);
    await connection.commit();

    if (redis) {
      await redis.del('availability:all').catch(() => {});
      await redis.del(`availability:${active.spot_id}`).catch(() => {});
    }

    return {
      transactionId: active.id,
      exitTime,
      fee,
      durationMinutes: Math.round(
        (new Date(exitTime) - new Date(active.entry_time)) / 60000
      ),
    };
  } catch (err) {
    await connection.rollback();
    throw err;
  } finally {
    connection.release();
  }
}

/**
 * Get real-time availability (optionally cached in Redis).
 */
async function getAvailability(pool, redis, lotId = null) {
  const cacheKey = `availability:${lotId ?? 'all'}`;
  if (redis) {
    const cached = await redis.get(cacheKey).catch(() => null);
    if (cached) return JSON.parse(cached);
  }
  const [summary, availableSpots] = await Promise.all([
    repo.getAvailabilitySummary(pool, lotId),
    repo.getSpotsByAvailability(pool, lotId),
  ]);
  const data = { summary, availableSpots };
  if (redis) {
    await redis.setex(cacheKey, 30, JSON.stringify(data)).catch(() => {});
  }
  return data;
}

module.exports = {
  checkIn,
  checkOut,
  getAvailability,
};
