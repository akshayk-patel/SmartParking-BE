const app = require('./app');
const config = require('./config');
const mysqlService = require('./services/mysql.service');
const redisService = require('./services/redis.service');

const PORT = config.port;

async function start() {
  try {
    mysqlService.init();
    redisService.init();
    console.log('MySQL pool and Redis client initialized');
  } catch (err) {
    console.error('Failed to initialize services:', err);
    process.exit(1);
  }

  app.listen(PORT, () => {
    console.log(`Smart Parking API listening on port ${PORT}`);
  });
}

start().catch((err) => {
  console.error(err);
  process.exit(1);
});
