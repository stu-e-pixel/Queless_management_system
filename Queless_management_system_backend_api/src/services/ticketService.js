const createError = require("http-errors");
const TicketModel = require("../model/TicketModel");
const QueueSequenceModel = require("../model/QueueSequenceModel");
const CounterModel = require("../model/CounterModel");
const ServiceModel = require("../model/ServiceModel");
const logger = require("../utils/logger");

const {
  getTicketCacheVersion,
  getTicketCache,
  setTicketCache,
  invalidateTicketCache,
} = require("../redis/ticketCache");

const getToday = () => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
};

const createTicketService = async (
  organizationId,
  branchId,
  departmentId,
  serviceId,
  customerId
) => {
  try {
    const service = await ServiceModel.findOne({
      _id: serviceId,
      organizationId,
      branchId,
      departmentId,
      isDeleted: false,
      isActive: true,
    });

    if (!service) {
      throw createError(404, "Active service not found in this department");
    }

    const queueDate = getToday();

    const sequenceDoc = await QueueSequenceModel.findOneAndUpdate(
      {
        organizationId,
        branchId,
        departmentId,
        queueDate,
      },
      { $inc: { sequence: 1 } },
      { new: true, upsert: true }
    );

    const queueNumber = sequenceDoc.sequence;
    const ticketCode =
      `${String(service.serviceCode || "Q").toUpperCase()}-` +
      `${queueDate.replaceAll("-", "")}-` +
      `${String(queueNumber).padStart(3, "0")}`;

    const ticket = await TicketModel.create({
      organizationId,
      branchId,
      departmentId,
      serviceId,
      customerId,
      createdBy: customerId,
      queueDate,
      queueNumber,
      ticketCode,
    });

    await invalidateTicketCache();

    logger.info("Ticket created", {
      ticketId: ticket._id.toString(),
      organizationId,
      branchId,
      departmentId,
      customerId,
      ticketCode,
    });

    return ticket;
  } catch (error) {
    logger.error("Create ticket service failed", {
      organizationId,
      branchId,
      departmentId,
      serviceId,
      error: error.message,
    });

    throw error;
  }
};

const getTicketByIdService = async (organizationId, ticketId) => {
  const cacheVersion = await getTicketCacheVersion();
  const cacheKey = `ticket:${cacheVersion}:${organizationId}:${ticketId}`;

  const cachedTicket = await getTicketCache(cacheKey);

  if (cachedTicket) {
    return { source: "redis", ticket: cachedTicket };
  }

  const ticket = await TicketModel.findOne({
    _id: ticketId,
    organizationId,
    isDeleted: false,
  })
    .populate("branchId", "name")
    .populate("departmentId", "name")
    .populate("serviceId", "name serviceCode")
    .populate("counterId", "name counterCode");

  if (!ticket) {
    throw createError(404, "Ticket not found");
  }

  await setTicketCache(cacheKey, ticket);

  return { source: "database", ticket };
};

const getDepartmentQueueService = async (
  organizationId,
  branchId,
  departmentId
) => {
  const cacheVersion = await getTicketCacheVersion();
  const queueDate = getToday();
  const cacheKey =
    `ticketQueue:${cacheVersion}:${organizationId}:${branchId}:${departmentId}:${queueDate}`;

  const cachedQueue = await getTicketCache(cacheKey);

  if (cachedQueue) {
    return { source: "redis", tickets: cachedQueue };
  }

  const tickets = await TicketModel.find({
    organizationId,
    branchId,
    departmentId,
    queueDate,
    isDeleted: false,
    status: { $in: ["WAITING", "CALLED", "SERVING"] },
  })
    .populate("serviceId", "name serviceCode")
    .populate("counterId", "name counterCode")
    .sort({ queueNumber: 1 });

  await setTicketCache(cacheKey, tickets);

  return { source: "database", tickets };
};

const callNextTicketService = async (
  organizationId,
  counterId
) => {
  const counter = await CounterModel.findOne({
    _id: counterId,
    organizationId,
    isDeleted: false,
    isActive: true,
  });

  if (!counter) {
    throw createError(404, "Counter not found or inactive");
  }

  const currentServing = await TicketModel.findOne({
    organizationId,
    counterId,
    status: "SERVING",
    isDeleted: false,
  });

  if (currentServing) {
    throw createError(409, "Complete the currently serving ticket first");
  }

  const ticket = await TicketModel.findOneAndUpdate(
    {
      organizationId,
      branchId: counter.branchId,
      departmentId: counter.departmentId,
      queueDate: getToday(),
      status: "WAITING",
      isDeleted: false,
      // If counter has serviceIds, only call tickets for those services.
      ...(counter.serviceIds?.length
        ? { serviceId: { $in: counter.serviceIds } }
        : {}),
    },
    {
      $set: {
        status: "CALLED",
        counterId,
        calledAt: new Date(),
      },
    },
    {
      new: true,
      sort: { queueNumber: 1 },
    }
  );

  if (!ticket) {
    throw createError(404, "No waiting tickets for this counter");
  }

  await invalidateTicketCache();

  return ticket;
};

const updateTicketStatusService = async (
  organizationId,
  ticketId,
  status,
  counterId
) => {
  const allowedTransitions = {
    SERVING: ["CALLED"],
    COMPLETED: ["SERVING"],
    NO_SHOW: ["CALLED"],
    CANCELLED: ["WAITING", "CALLED"],
  };

  if (!allowedTransitions[status]) {
    throw createError(400, "Unsupported ticket status transition");
  }

  const ticket = await TicketModel.findOne({
    _id: ticketId,
    organizationId,
    isDeleted: false,
    status: { $in: allowedTransitions[status] },
    ...(counterId ? { counterId } : {}),
  });

  if (!ticket) {
    throw createError(404, "Ticket not found or invalid current status");
  }

  ticket.status = status;

  if (status === "SERVING") ticket.servingStartedAt = new Date();
  if (status === "COMPLETED") ticket.completedAt = new Date();
  if (status === "CANCELLED") ticket.cancelledAt = new Date();

  await ticket.save();
  await invalidateTicketCache();

  return ticket;
};

module.exports = {
  createTicketService,
  getTicketByIdService,
  getDepartmentQueueService,
  callNextTicketService,
  updateTicketStatusService,
};