const Redis  = require('ioredis');
const logger = require('./logger');

const redis = new Redis(process.env.REDIS_URL, {
  retryStrategy: (times) => {
    // Wait longer between each retry (max 2 seconds)
    return Math.min(times * 50, 2000);
  },
  lazyConnect: true
});

redis.on('connect',    ()    => logger.info('✅ Redis connected successfully'));
redis.on('error',      (err) => logger.error('Redis error: ' + err));
redis.on('close',      ()    => logger.warn('Redis connection closed'));

async function connectRedis() {
  try {
    await redis.connect();
  } catch (err) {
    logger.error('❌ Redis connection failed: ' + err.message);
  }
}

module.exports = { redis, connectRedis };