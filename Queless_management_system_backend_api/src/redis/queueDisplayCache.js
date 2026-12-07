const {client} = require("../config/redis");

const QUEUE_CACHE_TTL = 15;

const getQueueCacheKey = (organizationId, branchId, departmentId) =>
  `queue-display:${organizationId}:${branchId}:${departmentId}`;

const getTicketStatusCacheKey = (ticketId) =>
  `customer-ticket-status:${ticketId}`;

const getQueueSnapshotCache = async (
  organizationId,
  branchId,
  departmentId
) => {
  const key = getQueueCacheKey(organizationId, branchId, departmentId);
  const cached = await client.get(key);

  return cached ? JSON.parse(cached) : null;
};

const setQueueSnapshotCache = async (
  organizationId,
  branchId,
  departmentId,
  data
) => {
  const key = getQueueCacheKey(organizationId, branchId, departmentId);

  await client.set(key, JSON.stringify(data), "EX", QUEUE_CACHE_TTL);
};

const invalidateQueueSnapshotCache = async (
  organizationId,
  branchId,
  departmentId
) => {
  await client.del(
    getQueueCacheKey(organizationId, branchId, departmentId)
  );
};

const getTicketStatusCache = async (ticketId) => {
  const cached = await client.get(getTicketStatusCacheKey(ticketId));
  return cached ? JSON.parse(cached) : null;
};

const setTicketStatusCache = async (ticketId, data) => {
  await client.set(
    getTicketStatusCacheKey(ticketId),
    JSON.stringify(data),
    "EX",
    QUEUE_CACHE_TTL
  );
};

const invalidateTicketStatusCache = async (ticketId) => {
  await client.del(getTicketStatusCacheKey(ticketId));
};

module.exports = {
  getQueueSnapshotCache,
  setQueueSnapshotCache,
  invalidateQueueSnapshotCache,
  getTicketStatusCache,
  setTicketStatusCache,
  invalidateTicketStatusCache,
};