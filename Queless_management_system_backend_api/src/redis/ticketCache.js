const {
  getCache,
  setCache,
} = require("../utils/redisCache");

const { client: redisClient } = require("../config/redis");
const ORGANIZATION_OWNER_CACHE_VERSION_KEY = "Ticket:list:version";

const getTicketCache = async (key) => {
  return getCache(key);
};

const setTicketCache = async (key, data, expiry = 300) => {
  return setCache(key, data, expiry);
};

const getTicketCacheVersion = async () => {
  const version = await redisClient.get(ORGANIZATION_OWNER_CACHE_VERSION_KEY);
  return version || "0";
};

const invalidateTicketCache = async () => {
  return await redisClient.incr(ORGANIZATION_OWNER_CACHE_VERSION_KEY);
};

module.exports = {
  getTicketCache,
  setTicketCache,
  getTicketCacheVersion,
  invalidateTicketCache,
};