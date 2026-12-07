const {
  getCache,
  setCache,
} = require("../utils/redisCache");

const { client: redisClient } = require("../config/redis");
const COUNTER_ASSIGNMENT_CACHE_VERSION_KEY = "counterAssignment:list:version";

const getCounterAssignmentCache = async (key) => {
  return getCache(key);
};

const setCounterAssignmentCache = async (key, data, expiry = 300) => {
  return setCache(key, data, expiry);
};

const getCounterAssignmentCacheVersion = async () => {
  const version = await redisClient.get(COUNTER_ASSIGNMENT_CACHE_VERSION_KEY);
  return version || "0";
};


const invalidateCounterAssignmentCache = async () => {
  return await redisClient.incr(COUNTER_ASSIGNMENT_CACHE_VERSION_KEY);
};

module.exports = {
  getCounterAssignmentCache,
  setCounterAssignmentCache,
  getCounterAssignmentCacheVersion,
  invalidateCounterAssignmentCache,
};