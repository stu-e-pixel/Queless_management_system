const { client: redisClient } = require("../config/redis");

const getCache = async (key) => {
  try {
    const data = await redisClient.get(key);
    if (!data) return null;

    return JSON.parse(data);
  } catch (error) {
    console.error("Redis get Error:", error);
    return false;
  }
};

const setCache = async (key, data, expiry = 300) => {
  try {
    await redisClient.set(key, JSON.stringify(data), {
      EX: expiry,
    });

    return true;
  } catch (error) {
    console.error("Redis set Error:", error);
    return false;
  }
};

const delCache = async (key) => {
  try {
    return await redisClient.del(key);
  } catch (error) {
    console.error("Redis del Error:", error);
    return false;
  }
};

const delCacheByPattern = async (pattern) => {
  try {
    let deletedCount = 0;
    let batch = [];

    for await (const key of redisClient.scanIterator({
      MATCH: pattern,
      COUNT: 100,
    })) {
      batch.push(key);

      if (batch.length >= 100) {
        deletedCount += await redisClient.unlink(batch);
        batch = [];
      }
    }

    if (batch.length > 0) {
      deletedCount += await redisClient.unlink(batch);
    }

    console.log("Redis cache invalidation result:", {
      pattern,
      deletedCount,
    });

    return deletedCount;
  } catch (error) {
    console.error("Redis cache invalidation error:", error);
    return false;
  }
};

module.exports = {
  getCache,
  setCache,
  delCache,
  delCacheByPattern,
};