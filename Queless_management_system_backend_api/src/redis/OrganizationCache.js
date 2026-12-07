const {
  getCache,
  setCache,
} = require("../utils/redisCache");

const { client: redisClient } = require("../config/redis");
const ORGANIZATION_CACHE_VERSION_KEY = "Organizations:list:version";

const getOrganizationsCache = async (key) => {
  return getCache(key);
};

const setOrganizationsCache = async (key, data, expiry = 300) => {
  return setCache(key, data, expiry);
};

// Get current cache version
const getOrganizationsCacheVersion = async () => {
  const version = await redisClient.get(ORGANIZATION_CACHE_VERSION_KEY);
  return version || "0";
};

// Increase cache version after user update
const invalidateOrganizationsCache = async () => {
  return await redisClient.incr(ORGANIZATION_CACHE_VERSION_KEY);
};

module.exports = {
  getOrganizationsCache,
  setOrganizationsCache,
  getOrganizationsCacheVersion,
  invalidateOrganizationsCache,
};