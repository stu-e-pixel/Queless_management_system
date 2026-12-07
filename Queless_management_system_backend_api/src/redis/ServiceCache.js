const {
  getCache,
  setCache,
} = require("../utils/redisCache");

const { client: redisClient } = require("../config/redis");
const SERVICE_CACHE_VERSION_PREFIX = "ServiceCatalogue:list:version";

const getServiceCatalogueCache = async (key) => {
  return getCache(key);
};

const setServiceCatalogueCache = async (key, data, expiry = 300) => {
  return setCache(key, data, expiry);
};

const getServiceCatalogueCacheVersion = async () => {
  const version = await redisClient.get(SERVICE_CACHE_VERSION_PREFIX);
  return version || "0";
};

const invalidateServiceCatalogueCache = async () => {
  return await redisClient.incr(SERVICE_CACHE_VERSION_PREFIX);
};

module.exports = {
  getServiceCatalogueCache,
  setServiceCatalogueCache,
  getServiceCatalogueCacheVersion,
  invalidateServiceCatalogueCache,
};