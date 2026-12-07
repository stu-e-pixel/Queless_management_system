const mongoose = require("mongoose");

const Service = require("../model/ServiceModel");
const Branch = require("../model/BranchModel");
const Department = require("../model/DepartmentModel");
const logger = require("../utils/logger");

const checkOrganizationAccess = require("../middleware/checkOrganizationAccess");
const createError = require("../middleware/CreateError");
const {
  invalidateServiceCatalogueCache,
  getServiceCatalogueCacheVersion,
  setServiceCatalogueCache,
  getServiceCatalogueCache,
} = require("../redis/ServiceCache");

const validateObjectId = (id, fieldName = "ID") => {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw createError(`Invalid ${fieldName}`, 400);
  }
};

const validateBranchAndDepartment = async (
  organizationId,
  branchId,
  departmentId,
) => {
  validateObjectId(branchId, "branch ID");
  validateObjectId(departmentId, "department ID");

  const branch = await Branch.findOne({
    _id: branchId,
    organizationId,
    isDeleted: false,
  });

  if (!branch) {
    throw createError("Branch not found in this organization", 404);
  }

  const department = await Department.findOne({
    _id: departmentId,
    organizationId,
    branchId,
    isDeleted: false,
  });

  if (!department) {
    throw createError(
      "Department not found in this branch and organization",
      404,
    );
  }

  return { branch, department };
};

// CREATE SERVICE
const createServiceCatalogueService = async (
  organizationId,
  account,
  payload,
) => {
  validateObjectId(organizationId, "organization ID");

  await checkOrganizationAccess(organizationId, account);

  const {
    branchId,
    departmentId,
    name,
    serviceCode,
    description,
    estimatedDuration,
    fee,
    isActive,
  } = payload;

  await validateBranchAndDepartment(organizationId, branchId, departmentId);

  const existingService = await Service.findOne({
    organizationId,
    branchId,
    departmentId,
    serviceCode,
    isDeleted: false,
  });

  if (existingService) {
    throw createError("Service code already exists in this department", 409);
  }

  const service = await Service.create({
    organizationId,
    branchId,
    departmentId,
    name,
    serviceCode,
    description,
    estimatedDuration,
    fee,
    isActive,
    createdBy: account.id,
  });

  await invalidateServiceCatalogueCache(organizationId);

  logger.info("Service catalogue item created", {
    serviceId: service._id,
    organizationId,
    branchId,
    departmentId,
    createdBy: account.id,
  });

  return service;
};

// GET ALL SERVICES
const getAllServiceCatalogueService = async (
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
    validateObjectId(filters.branchId, "branch ID");

    const branch = await Branch.findOne({
      _id: filters.branchId,
      organizationId,
      isDeleted: false,
    });

    if (!branch) {
      throw createError("Branch not found in this organization", 404);
    }

    query.branchId = filters.branchId;
  }

  if (filters.departmentId) {
    validateObjectId(filters.departmentId, "department ID");

    const department = await Department.findOne({
      _id: filters.departmentId,
      organizationId,
      ...(filters.branchId ? { branchId: filters.branchId } : {}),
      isDeleted: false,
    });

    if (!department) {
      throw createError("Department not found in this organization", 404);
    }

    query.departmentId = filters.departmentId;
  }

  if (filters.status === "active") query.isActive = true;
  if (filters.status === "inactive") query.isActive = false;

  

  const cacheVersion = await getServiceCatalogueCacheVersion(organizationId);

  const cacheKey = `ServiceCatalogue:list::${organizationId}:v${cacheVersion}:${JSON.stringify(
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

  const cachedData = await getServiceCatalogueCache(cacheKey);

  if (cachedData) {
    logger.info("Service catalogue fetched from Redis", {
      organizationId,
      cacheKey,
    });

    return {
        source: "redis",
        ...cachedData,
      };
  }

  const [services, total] = await Promise.all([
    Service.find(query)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate("branchId", "name branchCode")
      .populate("departmentId", "name departmentCode"),

    Service.countDocuments(query),
  ]);

  const result = {
    data: services,
    total,
    currentPage: page,
    totalPages: Math.ceil(total / limit),
  };

  await setServiceCatalogueCache(cacheKey, result, 300);

  logger.info("Service catalogue fetched from MongoDB", {
    organizationId,
    total,
    currentPage: page,
  });

  return {
    source: "mongodb",
    ...result,
  };
};

// GET SERVICE BY ID
const getServiceCatalogueByIdService = async (
  organizationId,
  serviceId,
  account,
) => {
  validateObjectId(organizationId, "organization ID");
  validateObjectId(serviceId, "service ID");

  await checkOrganizationAccess(organizationId, account);

  const service = await Service.findOne({
    _id: serviceId,
    organizationId,
    isDeleted: false,
  })
    .populate("branchId", "name branchCode")
    .populate("departmentId", "name departmentCode");

  if (!service) {
    throw createError("Service not found", 404);
  }

  return service;
};

// UPDATE SERVICE
const updateServiceCatalogueService = async (
  organizationId,
  serviceId,
  account,
  payload,
) => {
  validateObjectId(organizationId, "organization ID");
  validateObjectId(serviceId, "service ID");

  await checkOrganizationAccess(organizationId, account);

  const service = await Service.findOne({
    _id: serviceId,
    organizationId,
    isDeleted: false,
  });

  if (!service) {
    throw createError("Service not found", 404);
  }

  const branchId = payload.branchId || service.branchId;
  const departmentId = payload.departmentId || service.departmentId;

  await validateBranchAndDepartment(organizationId, branchId, departmentId);

  if (payload.serviceCode) {
    const duplicate = await Service.findOne({
      _id: { $ne: serviceId },
      organizationId,
      branchId,
      departmentId,
      serviceCode: payload.serviceCode,
      isDeleted: false,
    });

    if (duplicate) {
      throw createError("Service code already exists in this department", 409);
    }
  }

  Object.assign(service, payload, {
    branchId,
    departmentId,
    updatedBy: account.id,
  });

  await service.save();
  await invalidateServiceCatalogueCache(organizationId);

  logger.info("Service catalogue item updated", {
    serviceId,
    organizationId,
    updatedBy: account.id,
  });

  return service;
};

// SOFT DELETE SERVICE
const softDeleteServiceCatalogueService = async (
  organizationId,
  serviceId,
  account,
) => {
  validateObjectId(organizationId, "organization ID");
  validateObjectId(serviceId, "service ID");

  await checkOrganizationAccess(organizationId, account);

  const service = await Service.findOne({
    _id: serviceId,
    organizationId,
    isDeleted: false,
  });

  if (!service) {
    throw createError("Service not found", 404);
  }

  service.isDeleted = true;
  service.deletedBy = account.id;
  service.deletedAt = new Date();

  await service.save();
  await invalidateServiceCatalogueCache(organizationId);

  logger.warn("Service catalogue item soft deleted", {
    serviceId,
    organizationId,
    deletedBy: account.id,
  });

  return service;
};

module.exports = {
  createServiceCatalogueService,
  getAllServiceCatalogueService,
  getServiceCatalogueByIdService,
  updateServiceCatalogueService,
  softDeleteServiceCatalogueService,
};
