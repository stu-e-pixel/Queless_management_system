const {
  getCache,
  setCache,
} = require("../utils/redisCache");

const { client: redisClient } = require("../config/redis");

const USER_CACHE_PREFIX = "User:list:";
const USER_CACHE_VERSION_KEY = "User:list:version";

const getUserCache = async (key) => {
  return getCache(key);
};

const setUserCache = async (key, data, expiry = 300) => {
  return setCache(key, data, expiry);
};

// Get current cache version
const getUserCacheVersion = async () => {
  const version = await redisClient.get(USER_CACHE_VERSION_KEY);
  return version || "0";
};

// Increase cache version after user update
const invalidateUserCache = async () => {
  return await redisClient.incr(USER_CACHE_VERSION_KEY);
};

module.exports = {
  getUserCache,
  setUserCache,
  getUserCacheVersion,
  invalidateUserCache,
};