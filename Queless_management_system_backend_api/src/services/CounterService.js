const Counter = require("../model/CounterModel");
const Branch = require("../model/BranchModel");
const Department = require("../model/DepartmentModel");
const Service = require("../model/ServiceModel");

const createError = require("../middleware/CreateError");
const checkOrganizationAccess = require("../middleware/checkOrganizationAccess");
const logger = require("../utils/logger");



const mongoose = require("mongoose");
const { invalidateCounterCache, getCounterCacheVersion, getCounterCache, setCounterCache } = require("../redis/CounterCache");

const validateObjectId = (id, label) => {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw createError(`Invalid ${label}`, 400);
  }
};

const validateCounterRelations = async (organizationId, payload) => {
  validateObjectId(payload.branchId, "branch ID");
  validateObjectId(payload.departmentId, "department ID");

  const branch = await Branch.findOne({
    _id: payload.branchId,
    organizationId,
    isDeleted: false,
  });

  if (!branch) throw createError("Branch not found in this organization", 404);

  const department = await Department.findOne({
    _id: payload.departmentId,
    organizationId,
    branchId: payload.branchId,
    isDeleted: false,
  });

  if (!department) {
    throw createError("Department not found in this branch", 404);
  }

  if (payload.serviceIds?.length) {
    for (const id of payload.serviceIds) {
      validateObjectId(id, "service ID");
    }

    const count = await Service.countDocuments({
      _id: { $in: payload.serviceIds },
      organizationId,
      branchId: payload.branchId,
      departmentId: payload.departmentId,
      isDeleted: false,
    });

    if (count !== payload.serviceIds.length) {
      throw createError(
        "One or more services do not belong to this branch and department",
        400,
      );
    }
  }
};

const createCounterService = async (organizationId, payload, account) => {
  validateObjectId(organizationId, "organization ID");
  await checkOrganizationAccess(organizationId, account);
  await validateCounterRelations(organizationId, payload);

  const counter = await Counter.create({
    organizationId,
    branchId: payload.branchId,
    departmentId: payload.departmentId,
    name: payload.name,
    counterCode: payload.counterCode,
    description: payload.description || "",
    serviceIds: payload.serviceIds || [],
    isActive: payload.isActive ?? true,
    createdBy: account.id,
  });

  await invalidateCounterCache(organizationId);

  logger.info("Counter created", {
    organizationId,
    counterId: counter._id,
    createdBy: account.id,
  });

  return counter;
};

const getAllCountersService = async (organizationId, account, filters = {}) => {
  validateObjectId(organizationId, "organization ID");
  await checkOrganizationAccess(organizationId, account);

  const page = Math.max(1, Number(filters.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(filters.limit) || 10));
  const skip = (page - 1) * limit;

  const query = { organizationId, isDeleted: false };

  if (filters.branchId) query.branchId = filters.branchId;
  if (filters.departmentId) query.departmentId = filters.departmentId;
  if (filters.status === "active") query.isActive = true;
  if (filters.status === "inactive") query.isActive = false;

  

  const cacheVersion = await getCounterCacheVersion(organizationId);

  const cacheKey = `Counter:list:${organizationId}:v${cacheVersion}:${JSON.stringify({
    branchId: filters.branchId || "",
    departmentId: filters.departmentId || "",
    status: filters.status || "",
    page,
    limit,
  })}`;

  console.log("CURRENT USER CACHE VERSION:", cacheVersion);
  console.log("USER CACHE KEY:", cacheKey);

  const cachedData = await getCounterCache(cacheKey);

  if (cachedData) {
    logger.info("Counter list fetched from Redis", {
      organizationId,
      cacheKey,
    });
    return { source: "redis", ...cachedData };
  }

  const [data, total] = await Promise.all([
    Counter.find(query)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate("branchId", "name branchCode")
      .populate("departmentId", "name departmentCode")
      .populate("serviceIds", "name serviceCode"),
    Counter.countDocuments(query),
  ]);

  const result = {
    data,
    total,
    currentPage: page,
    totalPages: Math.ceil(total / limit),
  };

  await setCounterCache(cacheKey, result, 300);

  logger.info("Counter list fetched from MongoDB", { organizationId, total });

  return { source: "mongodb", ...result };
};

const getCounterByIdService = async (organizationId, counterId) => {
  try {
    const counter = await Counter.findOne({
      _id: counterId,
      organizationId,
      isDeleted: false,
    })
      .populate("branchId", "name")
      .populate("departmentId", "name")
      .populate("serviceIds", "name serviceCode");

    if (!counter) {
      throw createError(404, "Counter not found");
    }

    return {
      counter,
    };
  } catch (error) {
    logger.error("Get counter by ID service failed", {
      organizationId,
      counterId,
      error: error.message,
    });

    throw error;
  }
};

const updateCounterService = async (
  organizationId,
  counterId,
  payload,
  account,
) => {
  validateObjectId(organizationId, "organization ID");
  validateObjectId(counterId, "counter ID");
  await checkOrganizationAccess(organizationId, account);

  const counter = await Counter.findOne({
    _id: counterId,
    organizationId,
    isDeleted: false,
  });

  if (!counter) throw createError("Counter not found", 404);

  const merged = {
    branchId: payload.branchId || counter.branchId,
    departmentId: payload.departmentId || counter.departmentId,
    serviceIds: payload.serviceIds || counter.serviceIds,
  };

  await validateCounterRelations(organizationId, merged);

  const allowedFields = [
    "branchId",
    "departmentId",
    "name",
    "counterCode",
    "description",
    "serviceIds",
    "isActive",
  ];

  for (const field of allowedFields) {
    if (payload[field] !== undefined) counter[field] = payload[field];
  }

  counter.updatedBy = account.id;
  await counter.save();

  await invalidateCounterCache(organizationId);

  logger.info("Counter updated", {
    organizationId,
    counterId,
    updatedBy: account.id,
  });

  return counter;
};

const softDeleteCounterService = async (organizationId, counterId, account) => {
  validateObjectId(organizationId, "organization ID");
  validateObjectId(counterId, "counter ID");
  await checkOrganizationAccess(organizationId, account);

  const counter = await Counter.findOne({
    _id: counterId,
    organizationId,
    isDeleted: false,
  });

  if (!counter) throw createError("Counter not found", 404);

  counter.isDeleted = true;
  counter.isActive = false;
  counter.deletedBy = account.id;
  counter.deletedAt = new Date();

  await counter.save();
  await invalidateCounterCache(organizationId);

  logger.info("Counter soft deleted", {
    organizationId,
    counterId,
    deletedBy: account.id,
  });

  return counter;
};

module.exports = {
  createCounterService,
  getAllCountersService,
  updateCounterService,
  softDeleteCounterService,
  getCounterByIdService
};
