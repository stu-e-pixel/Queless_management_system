const {
  getCache,
  setCache,
} = require("../utils/redisCache");

const { client: redisClient } = require("../config/redis");
const ORGANIZATION_OWNER_CACHE_VERSION_KEY = "Organization:list:version";

const getOrganizationCache = async (key) => {
  return getCache(key);
};

const setOrganizationCache = async (key, data, expiry = 300) => {
  return setCache(key, data, expiry);
};

const getOrganizationCacheVersion = async () => {
  const version = await redisClient.get(ORGANIZATION_OWNER_CACHE_VERSION_KEY);
  return version || "0";
};

const invalidateOrganizationCache = async () => {
  return await redisClient.incr(ORGANIZATION_OWNER_CACHE_VERSION_KEY);
};

module.exports = {
  getOrganizationCache,
  setOrganizationCache,
  getOrganizationCacheVersion,
  invalidateOrganizationCache,
};