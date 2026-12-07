const {
  getCache,
  setCache,
} = require("../utils/redisCache");

const { client: redisClient } = require("../config/redis");


const getMembershipCache = async (key) => {
  return await getCache(key);
};


const setMembershipCache = async (
  key,
  data,
  expiry = 300
) => {
  return await setCache(key, data, expiry);
};


const getMembershipCacheVersion = async (userId) => {
  const versionKey = `Membership:list:${userId}:version`;

  const version = await redisClient.get(versionKey);

  return version || "0";
};


const invalidateMembershipCache = async (userId) => {
  const versionKey = `Membership:list:${userId}:version`;

  return await redisClient.incr(versionKey);
};

module.exports = {
  getMembershipCache,
  setMembershipCache,
  getMembershipCacheVersion,
  invalidateMembershipCache,
};