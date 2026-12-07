const { getIO, getQueueRoom } = require("../config/socket");
const {
  getQueueSnapshotService,
  getCustomerTicketStatusService,
} = require("./queueDisplayService");

const createError = require("http-errors");
const QueueDisplayModel = require("../model/QueueDisplayModel");
const BranchModel = require("../model/BranchModel");
const DepartmentModel = require("../model/DepartmentModel");
const logger = require("../utils/logger");
const { invalidateQueueSnapshotCache } = require("../redis/queueDisplayCache");

const emitQueueSnapshot = async ({
  organizationId,
  branchId,
  departmentId,
}) => {
  const io = getIO();

  const snapshot = await getQueueSnapshotService(
    organizationId,
    branchId,
    departmentId
  );

  io.to(getQueueRoom(organizationId, branchId, departmentId)).emit(
    "queue:update",
    snapshot
  );
};

const emitCustomerTicketStatus = async (ticketId) => {
  const io = getIO();
  const status = await getCustomerTicketStatusService(ticketId);

  // This event is intentionally not sent to a public queue room.
  // Send it only to an authenticated customer's private room if you add one.
  return status;
};



const createQueueDisplayService = async (
  organizationId,
  branchId,
  departmentId,
  payload,
  createdBy
) => {
  try {
    const branch = await BranchModel.findOne({
      _id: branchId,
      organizationId,
      isDeleted: false,
    });

    if (!branch) {
      throw createError(404, "Branch not found in this organization");
    }
    const department = await DepartmentModel.findOne({
      _id: departmentId,
      organizationId,
      branchId,
      isDeleted: false,
    });

    if (!department) {
      throw createError(404, "Department not found in this branch");
    }
    const existingDisplay = await QueueDisplayModel.findOne({
      organizationId,
      displayCode: payload.displayCode.trim().toUpperCase(),
      isDeleted: false,
    });

    if (existingDisplay) {
      throw createError(409, "Queue display code already exists");
    }

    const queueDisplay = await QueueDisplayModel.create({
      organizationId,
      branchId,
      departmentId,
      name: payload.name.trim(),
      displayCode: payload.displayCode.trim().toUpperCase(),
      isActive: true,
      isDeleted: false,
      createdBy,
    });

    logger.info("Queue display created", {
      queueDisplayId: queueDisplay._id,
      organizationId,
      branchId,
      departmentId,
      createdBy,
    });

    return queueDisplay;
  } catch (error) {
    logger.error("Create queue display service failed", {
      organizationId,
      branchId,
      departmentId,
      error: error.message,
    });

    throw error;
  }
};

const updateQueueDisplayService = async (
  organizationId,
  queueDisplayId,
  payload,
  updatedBy
) => {
  try {
    const display = await QueueDisplayModel.findOne({
      _id: queueDisplayId,
      organizationId,
      isDeleted: false,
    });

    if (!display) {
      throw createError(404, "Queue display not found");
    }

    // Check displayCode uniqueness if it is being changed
    if (payload.displayCode !== undefined) {
      const displayCode = payload.displayCode.trim().toUpperCase();

      const existingDisplay = await QueueDisplayModel.findOne({
        _id: { $ne: queueDisplayId },
        organizationId,
        displayCode,
        isDeleted: false,
      });

      if (existingDisplay) {
        throw createError(409, "Queue display code already exists");
      }

      display.displayCode = displayCode;
    }

    if (payload.name !== undefined) {
      display.name = payload.name.trim();
    }

    if (payload.isActive !== undefined) {
      display.isActive = payload.isActive;
    }

    display.updatedBy = updatedBy;

    await display.save();

    // Invalidate the queue snapshot for this display's branch/department
    await invalidateQueueSnapshotCache(
      organizationId,
      display.branchId,
      display.departmentId
    );

    logger.info("Queue display updated", {
      queueDisplayId,
      organizationId,
      updatedBy,
    });

    return display;
  } catch (error) {
    logger.error("Update queue display service failed", {
      organizationId,
      queueDisplayId,
      error: error.message,
    });

    throw error;
  }
};

const softDeleteQueueDisplayService = async (
  organizationId,
  queueDisplayId,
  deletedBy
) => {
  try {
    const display = await QueueDisplayModel.findOne({
      _id: queueDisplayId,
      organizationId,
      isDeleted: false,
    });

    if (!display) {
      throw createError(404, "Queue display not found");
    }

    display.isDeleted = true;
    display.isActive = false;
    display.deletedBy = deletedBy;
    display.deletedAt = new Date();

    await display.save();

    await invalidateQueueSnapshotCache(
      organizationId,
      display.branchId,
      display.departmentId
    );

    logger.info("Queue display soft deleted", {
      queueDisplayId,
      organizationId,
      deletedBy,
    });

    return display;
  } catch (error) {
    logger.error("Soft delete queue display service failed", {
      organizationId,
      queueDisplayId,
      error: error.message,
    });

    throw error;
  }
};



module.exports = {
  emitQueueSnapshot,
  emitCustomerTicketStatus,
  createQueueDisplayService,
  updateQueueDisplayService,
  softDeleteQueueDisplayService
};