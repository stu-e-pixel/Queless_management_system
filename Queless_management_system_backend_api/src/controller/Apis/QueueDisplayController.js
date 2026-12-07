const {
  getQueueSnapshotService,
  getCustomerTicketStatusService,
} = require("../../services/queueDisplayService");
const { createQueueDisplayService } = require("../../services/queueDisplaySocket");

const getQueueSnapshot = async (req, res, next) => {
  try {
    const { organizationId, branchId, departmentId } = req.params;

    const data = await getQueueSnapshotService(
      organizationId,
      branchId,
      departmentId
    );

    return res.status(200).json({
      success: true,
      message: "Queue display fetched successfully",
      data,
    });
  } catch (error) {
    next(error);
  }
};

const getCustomerTicketStatus = async (req, res, next) => {
  try {
    const { ticketId } = req.params;

    const data = await getCustomerTicketStatusService(ticketId);

    return res.status(200).json({
      success: true,
      message: "Ticket status fetched successfully",
      data,
    });
  } catch (error) {
    next(error);
  }
};



const createQueueDisplay = async (req, res, next) => {
  try {
    const { organizationId, branchId, departmentId } = req.params;
    const { name, displayCode } = req.body;

    if (!name || !displayCode) {
      throw createError(400, "name and displayCode are required");
    }

    const queueDisplay = await createQueueDisplayService(
      organizationId,
      branchId,
      departmentId,
      { name, displayCode },
      req.account.id
    );

    return res.status(201).json({
      success: true,
      message: "Queue display created successfully",
      data: queueDisplay,
    });
  } catch (error) {
    next(error);
  }
};

const {
  updateQueueDisplayService,
  softDeleteQueueDisplayService,
} = require("../../services/queueDisplayService");

const updateQueueDisplay = async (req, res, next) => {
  try {
    const { organizationId, queueDisplayId } = req.params;
    const { name, displayCode, isActive } = req.body;

    const updatedDisplay = await updateQueueDisplayService(
      organizationId,
      queueDisplayId,
      { name, displayCode, isActive },
      req.account.id
    );

    return res.status(200).json({
      success: true,
      message: "Queue display updated successfully",
      data: updatedDisplay,
    });
  } catch (error) {
    next(error);
  }
};

const softDeleteQueueDisplay = async (req, res, next) => {
  try {
    const { organizationId, queueDisplayId } = req.params;

    const deletedDisplay = await softDeleteQueueDisplayService(
      organizationId,
      queueDisplayId,
      req.account.id
    );

    return res.status(200).json({
      success: true,
      message: "Queue display deleted successfully",
      data: deletedDisplay,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getQueueSnapshot,
  getCustomerTicketStatus,
  createQueueDisplay,
  updateQueueDisplay,
  softDeleteQueueDisplay
};