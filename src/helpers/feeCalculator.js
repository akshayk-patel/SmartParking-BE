const { HOURLY_RATE_BY_VEHICLE, MIN_CHARGE_HOURS } = require('../constants');

/**
 * Calculate parking fee based on duration and vehicle type.
 * Rounded up to next hour (or minimum charge); rate per hour by vehicle type.
 */
function calculateFee(entryTime, exitTime, vehicleType) {
  const rate = HOURLY_RATE_BY_VEHICLE[vehicleType];
  if (rate == null) return 0;

  const entry = new Date(entryTime).getTime();
  const exit = new Date(exitTime).getTime();
  const durationMs = Math.max(0, exit - entry);
  const durationHours = durationMs / (1000 * 60 * 60);
  const billableHours = Math.max(MIN_CHARGE_HOURS, Math.ceil(durationHours));

  return Math.round(billableHours * rate * 100) / 100;
}

module.exports = { calculateFee };
