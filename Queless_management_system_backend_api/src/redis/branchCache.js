
const {
  getCache,
  setCache,
} = require("../utils/redisCache");

const { client: redisClient } = require("../config/redis");


const getBranchesCache = async (key) => {
  return getCache(key);
};


const setBranchesCache = async (key, data, expiry = 300) => {
  return setCache(key, data, expiry);
};


const getBranchesCacheVersion = async (organizationId) => {
  const versionKey = `Branches:list:${organizationId}:version`;

  const version = await redisClient.get(versionKey);

  return version || "0";
};


const invalidateBranchesCache = async (organizationId) => {
  const versionKey = `Branches:list:${organizationId}:version`;

  return await redisClient.incr(versionKey);
};

module.exports = {
  getBranchesCache,
  setBranchesCache,
  getBranchesCacheVersion,
  invalidateBranchesCache,
};
