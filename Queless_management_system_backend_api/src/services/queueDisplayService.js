const TicketModel = require("../model/TicketModel");
const QueueDisplayModel = require("../model/QueueDisplayModel");
const {
  getQueueSnapshotCache,
  setQueueSnapshotCache,
  invalidateQueueSnapshotCache,
  getTicketStatusCache,
  setTicketStatusCache,
  invalidateTicketStatusCache,
} = require("../redis/queueDisplayCache");

const createError = require("http-errors");
const logger = require("../utils/logger");

const getQueueSnapshotService = async (
  organizationId,
  branchId,
  departmentId
) => {
  const cached = await getQueueSnapshotCache(
    organizationId,
    branchId,
    departmentId
  );

  if (cached) return cached;

  const display = await QueueDisplayModel.findOne({
    organizationId,
    branchId,
    departmentId,
    isActive: true,
    isDeleted: false,
  }).lean();
  if (!display) {
    throw createError(404, "Active queue display not found");
  }

  const today = new Date().toISOString().slice(0, 10);

  const baseFilter = {
    organizationId,
    branchId,
    departmentId,
    queueDate: today,
    isDeleted: false,
  };

  const [calledOrServing, waiting] = await Promise.all([
    TicketModel.find({
      ...baseFilter,
      status: { $in: ["CALLED", "SERVING"] },
    })
      .select("ticketCode queueNumber status counterId calledAt servingStartedAt")
      .populate("counterId", "name counterCode")
      .sort({ calledAt: 1, queueNumber: 1 })
      .lean(),

    TicketModel.find({
      ...baseFilter,
      status: "WAITING",
    })
      .select("ticketCode queueNumber status")
      .sort({ queueNumber: 1 })
      .lean(),
  ]);

  const snapshot = {
    display: {
      id: String(display._id),
      name: display.name,
      displayCode: display.displayCode,
    },
    branchId: String(branchId),
    departmentId: String(departmentId),
    updatedAt: new Date(),
    currentlyCalled: calledOrServing,
    waitingCount: waiting.length,
    waiting: waiting.slice(0, 10),
  };

  await setQueueSnapshotCache(
    organizationId,
    branchId,
    departmentId,
    snapshot
  );

  return snapshot;
};

const getCustomerTicketStatusService = async (ticketId) => {
  const cached = await getTicketStatusCache(ticketId);
  if (cached) return cached;

  const ticket = await TicketModel.findOne({
    _id: ticketId,
    isDeleted: false,
  })
    .select(
      "organizationId branchId departmentId ticketCode queueNumber queueDate status counterId calledAt servingStartedAt completedAt"
    )
    .populate("counterId", "name counterCode")
    .lean();

  if (!ticket) {
    throw createError(404, "Ticket not found");
  }

  let position = null;

  if (ticket.status === "WAITING") {
    position = await TicketModel.countDocuments({
      organizationId: ticket.organizationId,
      branchId: ticket.branchId,
      departmentId: ticket.departmentId,
      queueDate: ticket.queueDate,
      status: "WAITING",
      isDeleted: false,
      queueNumber: { $lt: ticket.queueNumber },
    });
    position += 1;
  }

  const result = {
    ticketId: String(ticket._id),
    ticketCode: ticket.ticketCode,
    queueNumber: ticket.queueNumber,
    queueDate: ticket.queueDate,
    status: ticket.status,
    position,
    counter: ticket.counterId || null,
    calledAt: ticket.calledAt,
    servingStartedAt: ticket.servingStartedAt,
    completedAt: ticket.completedAt,
  };

  await setTicketStatusCache(ticketId, result);
  return result;
};

const invalidateQueueDisplayDataService = async ({
  organizationId,
  branchId,
  departmentId,
  ticketId,
}) => {
  await invalidateQueueSnapshotCache(
    organizationId,
    branchId,
    departmentId
  );

  if (ticketId) {
    await invalidateTicketStatusCache(ticketId);
  }

  logger.debug("Queue display cache invalidated", {
    organizationId,
    branchId,
    departmentId,
    ticketId,
  });
};

module.exports = {
  getQueueSnapshotService,
  getCustomerTicketStatusService,
  invalidateQueueDisplayDataService,
};