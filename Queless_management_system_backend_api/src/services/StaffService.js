const Staff = require("../model/StaffModel");
const Branch = require("../model/BranchModel");
const Department = require("../model/DepartmentModel");
const Membership = require("../model/Membership");

const createError = require("../middleware/CreateError");
const checkOrganizationAccess = require("../middleware/checkOrganizationAccess");
const logger = require("../utils/logger");

const {
  invalidateStaffCache,
  getStaffCacheVersion,
  getStaffCache,
  setStaffCache,
} = require("../redis/staffCache");

const validateObjectId = (id, label) => {
  const mongoose = require("mongoose");

  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw createError(`Invalid ${label}`, 400);
  }
};

const createStaffService = async (organizationId, payload, account) => {
  validateObjectId(organizationId, "organization ID");
  validateObjectId(payload.branchId, "branch ID");
  validateObjectId(payload.userId, "user ID");
  validateObjectId(payload.membershipId, "membership ID");

  await checkOrganizationAccess(organizationId, account);

  const branch = await Branch.findOne({
    _id: payload.branchId,
    organizationId,
    isDeleted: false,
  });

  if (!branch) {
    throw createError("Branch not found in this organization", 404);
  }

  if (payload.departmentId) {
    validateObjectId(payload.departmentId, "department ID");

    const department = await Department.findOne({
      _id: payload.departmentId,
      organizationId,
      branchId: payload.branchId,
      isDeleted: false,
    });

    if (!department) {
      throw createError("Department not found in this branch", 404);
    }
  }

  const membership = await Membership.findOne({
    _id: payload.membershipId,
    organizationId,
    userId: payload.userId,
    isDeleted: false,
  });

  if (!membership) {
    throw createError(
      "Valid organization membership not found for this user",
      404,
    );
  }

  const staff = await Staff.create({
    organizationId,
    branchId: payload.branchId,
    departmentId: payload.departmentId || null,
    userId: payload.userId,
    membershipId: payload.membershipId,
    staffCode: payload.staffCode,
    designation: payload.designation || "STAFF",
    isActive: payload.isActive ?? true,
    createdBy: account.id,
  });

  await invalidateStaffCache(organizationId);

  logger.info("Staff created", {
    organizationId,
    staffId: staff._id,
    createdBy: account.id,
  });

  return staff;
};

const getAllStaffService = async (organizationId, account, filters = {}) => {
  validateObjectId(organizationId, "organization ID");
  await checkOrganizationAccess(organizationId, account);

  const page = Math.max(1, Number(filters.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(filters.limit) || 10));
  const skip = (page - 1) * limit;

  const query = { organizationId, isDeleted: false };

  if (filters.branchId) {
    validateObjectId(filters.branchId, "branch ID");
    query.branchId = filters.branchId;
  }

  if (filters.departmentId) {
    validateObjectId(filters.departmentId, "department ID");
    query.departmentId = filters.departmentId;
  }

  if (filters.status === "active") query.isActive = true;
  if (filters.status === "inactive") query.isActive = false;

  const cacheVersion = await getStaffCacheVersion(organizationId);

  const cacheKey = `Staff:list:${organizationId}:v${cacheVersion}:${JSON.stringify(
    {
      branchId: filters.branchId || "",
      departmentId: filters.departmentId || "",
      status: filters.status || "",
      page,
      limit,
    },
  )}`;

  console.log("CURRENT USER CACHE VERSION:", cacheVersion);
  console.log("USER CACHE KEY:", cacheKey);

  const cachedData = await getStaffCache(cacheKey);

  if (cachedData) {
    logger.info("Staff list fetched from Redis", { organizationId, cacheKey });
    return { source: "redis", ...cached };
  }

  const [data, total] = await Promise.all([
    Staff.find(query)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate("userId", "firstName lastName email phone")
      .populate("branchId", "name branchCode")
      .populate("departmentId", "name departmentCode"),
    Staff.countDocuments(query),
  ]);

  const result = {
    data,
    total,
    currentPage: page,
    totalPages: Math.ceil(total / limit),
  };

  await setStaffCache(cacheKey, result, 300);

  logger.info("Staff list fetched from MongoDB", { organizationId, total });

  return { source: "mongodb", ...result };
};

const updateStaffService = async (
  organizationId,
  staffId,
  payload,
  account,
) => {
  validateObjectId(organizationId, "organization ID");
  validateObjectId(staffId, "staff ID");
  await checkOrganizationAccess(organizationId, account);

  const staff = await Staff.findOne({
    _id: staffId,
    organizationId,
    isDeleted: false,
  });

  if (!staff) throw createError("Staff not found", 404);

  if (payload.branchId) {
    validateObjectId(payload.branchId, "branch ID");

    const branch = await Branch.findOne({
      _id: payload.branchId,
      organizationId,
      isDeleted: false,
    });

    if (!branch)
      throw createError("Branch not found in this organization", 404);
  }

  const branchId = payload.branchId || staff.branchId;

  if (payload.departmentId) {
    validateObjectId(payload.departmentId, "department ID");

    const department = await Department.findOne({
      _id: payload.departmentId,
      organizationId,
      branchId,
      isDeleted: false,
    });

    if (!department) {
      throw createError("Department not found in this branch", 404);
    }
  }

  // Only allow these fields to be changed through this endpoint.
  const allowedFields = [
    "branchId",
    "departmentId",
    "staffCode",
    "designation",
    "isActive",
  ];

  for (const field of allowedFields) {
    if (payload[field] !== undefined) staff[field] = payload[field];
  }

  staff.updatedBy = account.id;
  await staff.save();

  await incrementStaffCacheVersion(organizationId);

  logger.info("Staff updated", {
    organizationId,
    staffId,
    updatedBy: account.id,
  });

  return staff;
};

const softDeleteStaffService = async (organizationId, staffId, account) => {
  validateObjectId(organizationId, "organization ID");
  validateObjectId(staffId, "staff ID");
  await checkOrganizationAccess(organizationId, account);

  const staff = await Staff.findOne({
    _id: staffId,
    organizationId,
    isDeleted: false,
  });

  if (!staff) throw createError("Staff not found", 404);

  staff.isDeleted = true;
  staff.isActive = false;
  staff.deletedBy = account.id;
  staff.deletedAt = new Date();

  await staff.save();
  await incrementStaffCacheVersion(organizationId);

  logger.info("Staff soft deleted", {
    organizationId,
    staffId,
    deletedBy: account.id,
  });

  return staff;
};

module.exports = {
  createStaffService,
  getAllStaffService,
  updateStaffService,
  softDeleteStaffService,
};
