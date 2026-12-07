const CounterAssignmentModel = require("../model/CounterAssignmentModel");
const MembershipModel = require("../model/Membership");
const CounterModel = require("../model/CounterModel");
const createError = require("http-errors");
const logger = require("../utils/logger");


const { invalidateCounterAssignmentCache, getCounterAssignmentCacheVersion, getCounterAssignmentCache, setCounterAssignmentCache } = require("../redis/CounterAssignmentCache");

const createCounterAssignmentService = async (
  organizationId,
  counterId,
  membershipId,
  assignedBy
) => {
  try {
    const counter = await CounterModel.findOne({
      _id: counterId,
      organizationId,
      isDeleted: false,
      isActive: true,
    });

    if (!counter) {
      throw createError(404, "Counter not found or inactive");
    }

    

    const membership = await MembershipModel.findOne({
      _id: membershipId,
      organizationId,
      isDeleted: false,
      status: "APPROVED",
    });

    if (!membership) {
      throw createError(
        404,
        "Active membership not found in this counter's branch"
      );
    }

    const existingAssignment = await CounterAssignmentModel.findOne({
      organizationId,
      membershipId,
      branchId: counter.branchId,
      counterId,
      isDeleted: false,
    });

    if (existingAssignment) {
      throw createError(409, "Membership is already assigned to this counter");
    }

    const assignment = await CounterAssignmentModel.create({
      organizationId,
      branchId: counter.branchId,
      counterId,
      membershipId,
      assignedBy,
    });

    await invalidateCounterAssignmentCache(organizationId);

    logger.info("Counter assignment created", {
      organizationId,
      counterId,
      membershipId,
      assignedBy,
    });

    return assignment;
  } catch (error) {
    logger.error("Create counter assignment service failed", {
      organizationId,
      counterId,
      membershipId,
      error: error.message,
    });

    throw error;
  }
};

const getCounterAssignmentsByCounterService = async (
  organizationId,
  counterId
) => {
  try {
    const cacheVersion =
      await getCounterAssignmentCacheVersion();

    const cacheKey =
      `counterAssignment:${cacheVersion}:${organizationId}:${counterId}`;

    const cachedAssignments =
      await getCounterAssignmentCache(cacheKey);

    if (cachedAssignments) {
      return {
        source: "redis",
        assignments: cachedAssignments,
      };
    }

    

    const counter = await CounterModel.findOne({
      _id: counterId,
      organizationId,
      isDeleted: false,
    });

    if (!counter) {
      throw createError(404, "Counter not found");
    }

    const assignments = await CounterAssignmentModel.find({
      organizationId,
      counterId,
      isDeleted: false,
    })
      .populate({
        path: "membershipId",
        select: "userId role status branchId departmentId",
        populate: {
          path: "userId",
          select: "firstName lastName email phone",
        },
      })
      .populate("counterId", "name counterCode")
      .sort({ createdAt: -1 });

    await setCounterAssignmentCache(cacheKey, assignments);

    return {
      source: "database",
      assignments,
    };
  } catch (error) {
    logger.error("Get counter assignments service failed", {
      organizationId,
      counterId,
      error: error.message,
    });

    throw error;
  }
};

module.exports = {
  createCounterAssignmentService,
  getCounterAssignmentsByCounterService,
};