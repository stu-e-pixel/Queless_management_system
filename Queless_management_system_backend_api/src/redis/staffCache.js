const {
  getCache,
  setCache,
} = require("../utils/redisCache");

const { client: redisClient } = require("../config/redis");
const STAFF_CACHE_VERSION_KEY = "Staff:list:version";

const getStaffCache = async (key) => {
  return getCache(key);
};

const setStaffCache = async (key, data, expiry = 300) => {
  return setCache(key, data, expiry);
};

const getStaffCacheVersion = async () => {
  const version = await redisClient.get(STAFF_CACHE_VERSION_KEY);
  return version || "0";
};


const invalidateStaffCache = async () => {
  return await redisClient.incr(STAFF_CACHE_VERSION_KEY);
};

module.exports = {
  getStaffCache,
  setStaffCache,
  getStaffCacheVersion,
  invalidateStaffCache,
};