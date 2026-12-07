const mongoose = require("mongoose");
const Department = require("../model/DepartmentModel");
const Branch = require("../model/BranchModel");
const logger = require("../utils/logger");

const checkOrganizationAccess = require("../middleware/checkOrganizationAccess");
const createError = require("../middleware/CreateError");
const { invalidateDepartmentCache, getDepartmentCacheVersion, getDepartmentCache, setDepartmentCache } = require("../redis/depermentCache");

const validateObjectId = (id, fieldName = "ID") => {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw createError(`Invalid ${fieldName}`, 400);
  }
};

const ensureBranchBelongsToOrganization = async (branchId, organizationId) => {
  validateObjectId(branchId, "branch ID");

  const branch = await Branch.findOne({
    _id: branchId,
    organizationId,
    isDeleted: false,
  });

  if (!branch) {
    throw createError("Branch not found in this organization", 404);
  }

  return branch;
};

// CREATE
const createDepartmentService = async (organizationId, account, payload) => {
  validateObjectId(organizationId, "organization ID");

  await checkOrganizationAccess(organizationId, account);

  const { branchId, name, departmentCode, description } = payload;

  await ensureBranchBelongsToOrganization(branchId, organizationId);

  const existingDepartment = await Department.findOne({
    organizationId,
    departmentCode,
    isDeleted: false,
  });

  if (existingDepartment) {
    throw createError("Department code already exists in this branch", 409);
  }

  const department = await Department.create({
    organizationId,
    branchId,
    name,
    departmentCode,
    description,
    createdBy: account.id,
  });

  await invalidateDepartmentCache(organizationId);

  logger.info("Department created", {
    departmentId: department._id,
    organizationId,
    branchId,
    createdBy: account.id,
  });

  return department;
};


const getAllDepartmentsService = async (
  organizationId,
  account,
  filters = {},
) => {
  validateObjectId(organizationId, "organization ID");

  await checkOrganizationAccess(organizationId, account);

  const page = Math.max(1, Number(filters.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(filters.limit) || 10));
  const skip = (page - 1) * limit;

  const query = {
    organizationId,
    isDeleted: false,
  };

  if (filters.branchId) {
    await ensureBranchBelongsToOrganization(filters.branchId, organizationId);

    query.branchId = filters.branchId;
  }

  if (filters.status === "active") query.isActive = true;
  if (filters.status === "inactive") query.isActive = false;

  

  const cacheVersion = await getDepartmentCacheVersion(organizationId);

  const cacheKey = `Organization:list:${organizationId}:v${cacheVersion}:${JSON.stringify({
    branchId: filters.branchId || "",
    status: filters.status || "",
    page,
    limit,
  })}`;

  console.log("CURRENT USER CACHE VERSION:", cacheVersion);
  console.log("USER CACHE KEY:", cacheKey);

  const cachedData = await getDepartmentCache(cacheKey);

  if (cachedData) {
    if (cachedData) {
      logger.info("Departments fetched from Redis cache", {
        organizationId,
        cacheKey,
      });

      return {
        source: "redis",
        ...cachedData,
      };
    }
  }

  const [departments, total] = await Promise.all([
    Department.find(query).sort({ createdAt: -1 }).skip(skip).limit(limit),

    Department.countDocuments(query),
  ]);

  const result = {
    data: departments,
    total,
    currentPage: page,
    totalPages: Math.ceil(total / limit),
  };

   await setDepartmentCache(cacheKey, result, 300);

  logger.info("Departments fetched from MongoDB", {
    organizationId,
    total,
    currentPage: page,
  });

  return {
    source: "mongodb",
    ...result,
  };

};

// GET BY ID
const getDepartmentByIdService = async (
  organizationId,
  departmentId,
  account,
) => {
  validateObjectId(organizationId, "organization ID");
  validateObjectId(departmentId, "department ID");

  await checkOrganizationAccess(organizationId, account);

  const department = await Department.findOne({
    _id: departmentId,
    organizationId,
    isDeleted: false,
  });

  if (!department) {
    throw createError("Department not found", 404);
  }

  return department;
};

// UPDATE
const updateDepartmentService = async (
  organizationId,
  departmentId,
  account,
  payload,
) => {
  validateObjectId(organizationId, "organization ID");
  validateObjectId(departmentId, "department ID");

  await checkOrganizationAccess(organizationId, account);

  const department = await Department.findOne({
    _id: departmentId,
    organizationId,
    isDeleted: false,
  });

  if (!department) {
    throw createError("Department not found", 404);
  }

  if (payload.branchId) {
    await ensureBranchBelongsToOrganization(payload.branchId, organizationId);
  }

  if (payload.departmentCode) {
    const duplicate = await Department.findOne({
      _id: { $ne: departmentId },
      organizationId,
      branchId: payload.branchId || department.branchId,
      departmentCode: payload.departmentCode,
      isDeleted: false,
    });

    if (duplicate) {
      throw createError("Department code already exists in this branch", 409);
    }
  }

  Object.assign(department, payload);
  await department.save();

  await invalidateDepartmentCache(organizationId);

  logger.info("Department updated", {
    departmentId,
    organizationId,
    updatedBy: account.id,
  });

  return department;
};

// SOFT DELETE
const softDeleteDepartmentService = async (
  organizationId,
  departmentId,
  account,
) => {
  validateObjectId(organizationId, "organization ID");
  validateObjectId(departmentId, "department ID");

  await checkOrganizationAccess(organizationId, account);

  const department = await Department.findOne({
    _id: departmentId,
    organizationId,
    isDeleted: false,
  });

  if (!department) {
    throw createError("Department not found", 404);
  }

  department.isDeleted = true;
  await department.save();

  await invalidateDepartmentCache(organizationId);

  logger.warn("Department soft deleted", {
    departmentId,
    organizationId,
    deletedBy: account.id,
  });

  return department;
};

module.exports = {
  createDepartmentService,
  getAllDepartmentsService,
  getDepartmentByIdService,
  updateDepartmentService,
  softDeleteDepartmentService,
};
