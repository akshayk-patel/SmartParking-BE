const mysqlService = require('../services/mysql.service');
const redisService = require('../services/redis.service');

/**
 * Attach db (MySQL pool) and redis (client) to app so routes can use:
 *   const db = req.app.db();
 *   const redis = req.app.redis();
 */
function attachServices(app) {
  app.db = function db() {
    return mysqlService.getPool();
  };
  app.redis = function redis() {
    return redisService.getClient();
  };
}

module.exports = attachServices;
