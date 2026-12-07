const {
  getCache,
  setCache,
} = require("../utils/redisCache");

const { client: redisClient } = require("../config/redis");
const CACHE_VERSION_PREFIX = "Department:list:version";

const getDepartmentCache = async (key) => {
  return getCache(key);
};

const setDepartmentCache = async (key, data, expiry = 300) => {
  return setCache(key, data, expiry);
};

const getDepartmentCacheVersion = async () => {
  const version = await redisClient.get(CACHE_VERSION_PREFIX);
  return version || "0";
};

const invalidateDepartmentCache = async () => {
  return await redisClient.incr(CACHE_VERSION_PREFIX);
};

module.exports = {
  getDepartmentCache,
  setDepartmentCache,
  getDepartmentCacheVersion,
  invalidateDepartmentCache,
};