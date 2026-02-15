const parkingService = require('./parking.service');
const { success, error } = require('../../helpers/responseFormatter');
const { VALID_VEHICLE_TYPES } = require('../../constants');

async function checkIn(req, res, next) {
  try {
    const db = req.app.db();
    const redis = req.app.redis();
    const { licensePlate, vehicleType, lotId } = req.body;

    if (!licensePlate || !vehicleType) {
      return error(res, 'licensePlate and vehicleType are required', 400, 'VALIDATION_ERROR');
    }
    if (!VALID_VEHICLE_TYPES.includes(vehicleType)) {
      return error(res, 'Invalid vehicleType', 400, 'VALIDATION_ERROR');
    }

    const result = await parkingService.checkIn(db, redis, licensePlate, vehicleType, lotId ?? null);
    return success(res, result, 201);
  } catch (err) {
    if (err.code === 'ALREADY_PARKED') return error(res, err.message, 409, err.code);
    if (err.code === 'NO_SPOT_AVAILABLE') return error(res, err.message, 503, err.code);
    next(err);
  }
}

async function checkOut(req, res, next) {
  try {
    const db = req.app.db();
    const redis = req.app.redis();
    const { licensePlate } = req.body;

    if (!licensePlate) {
      return error(res, 'licensePlate is required', 400, 'VALIDATION_ERROR');
    }

    const result = await parkingService.checkOut(db, redis, licensePlate);
    return success(res, result);
  } catch (err) {
    if (err.code === 'NO_ACTIVE_SESSION') return error(res, err.message, 404, err.code);
    next(err);
  }
}

async function getAvailability(req, res, next) {
  try {
    const db = req.app.db();
    const redis = req.app.redis();
    const lotId = req.query.lotId ? parseInt(req.query.lotId, 10) : null;

    const data = await parkingService.getAvailability(db, redis, lotId);
    return success(res, data);
  } catch (err) {
    next(err);
  }
}

module.exports = {
  checkIn,
  checkOut,
  getAvailability,
};
