const {
  getCache,
  setCache,
} = require("../utils/redisCache");

const { client: redisClient } = require("../config/redis");
const COUNTER_CACHE_VERSION_KEY = "Counter:list:version";

const getCounterCache = async (key) => {
  return getCache(key);
};

const setCounterCache = async (key, data, expiry = 300) => {
  return setCache(key, data, expiry);
};

const getCounterCacheVersion = async () => {
  const version = await redisClient.get(COUNTER_CACHE_VERSION_KEY);
  return version || "0";
};


const invalidateCounterCache = async () => {
  return await redisClient.incr(COUNTER_CACHE_VERSION_KEY);
};

module.exports = {
  getCounterCache,
  setCounterCache,
  getCounterCacheVersion,
  invalidateCounterCache,
};