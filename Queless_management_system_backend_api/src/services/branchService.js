const mongoose = require("mongoose");

const Branch = require("../model/BranchModel");
const Organization = require("../model/OrganizationModel");
const {
  getBranchesCache,
  getBranchesCacheVersion,
  setBranchesCache,
  invalidateBranchesCache,
} = require("../redis/branchCache");
const logger = require("../utils/logger");
const OrganizationMember = require("../model/Membership");

const checkOrganizationAccess = async (organizationId, account) => {
  const organization = await Organization.findOne({
    _id: organizationId,
    isDeleted: false,
  });

  if (!organization) {
    const error = new Error("Organization not found");
    error.statusCode = 404;
    throw error;
  }

  console.log("ORGANIZATION ACCESS DEBUG:", {
    organizationId: String(organizationId),
    accountId: String(account?.id),
    accountType: account?.accountType,
    platformRole: account?.platformRole,
    createdBy: String(organization?.createdBy),
    isSameOwner: String(organization?.createdBy) === String(account?.id),
  });

  // Super Admin
  if (account.platformRole === "SUPER_ADMIN" || account.platformRole === "USER") {
    return organization;
  }

  // Organization Owner
  if (account.accountType === "ORGANIZATION_OWNER") {
    if (organization.createdBy.toString() !== account.id.toString()) {
      const error = new Error(
        "You are not authorized to manage this organization",
      );
      error.statusCode = 403;
      throw error;
    }

    return organization;
  }

  // Normal User: Approved OWNER / ADMIN
  if (account.accountType === "USER") {
    const membership = await OrganizationMember.findOne({
      organizationId: organization._id,
      userId: account.id,
      role: { $in: ["OWNER", "ADMIN"] },
      status: "APPROVED",
      isDeleted: false,
    });

    if (!membership) {
      const error = new Error(
        "You are not authorized to manage this organization",
      );
      error.statusCode = 403;
      throw error;
    }

    return organization;
  }

  const error = new Error("Access denied");
  error.statusCode = 403;
  throw error;
};

const createBranchService = async (data, account) => {
  try {
    // Step 1: Check organization access
    const organization = await checkOrganizationAccess(
      data.organizationId,
      account
    );

    // Step 2: Check organization approval
    if (organization.status !== "APPROVED") {
      const error = new Error("Organization is not approved");
      error.statusCode = 403;
      throw error;
    }

    // Step 3: Create branch
    const branch = await Branch.create({
      ...data,
      organizationId: organization._id,
    });

    // Step 4: Invalidate Redis cache
    await invalidateBranchesCache(data.organizationId);

    return branch;
  } catch (error) {
    logger.error("Create branch service failed", {
      organizationId: data.organizationId,
      accountId: account?.id,
      accountType: account?.accountType,
      message: error.message,
      stack: error.stack,
    });

    throw error;
  }
};

const getAllBranchesService = async (organizationId, account, filters = {}) => {
  try {
    // 1. Organization access permission
    await checkOrganizationAccess(organizationId, account);

    // 2. Pagination
    const page = Math.max(1, Number(filters.page) || 1);

    const limit = Math.min(100, Math.max(1, Number(filters.limit) || 10));

    const search = filters.search?.trim() || "";

    const skip = (page - 1) * limit;

    // 3. MongoDB query
    const query = {
      organizationId: new mongoose.Types.ObjectId(organizationId),
      isDeleted: false,
    };

    if (search) {
      const escapedSearch = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

      query.$or = [
        { name: { $regex: escapedSearch, $options: "i" } },
        { branchCode: { $regex: escapedSearch, $options: "i" } },
        { email: { $regex: escapedSearch, $options: "i" } },
        { phone: { $regex: escapedSearch, $options: "i" } },
        {
          "address.city": {
            $regex: escapedSearch,
            $options: "i",
          },
        },
      ];
    }

    // 4. Redis cache version
    const cacheVersion = await getBranchesCacheVersion(organizationId);

    const cacheKey = `Branches:list:${organizationId}:v${cacheVersion}:${JSON.stringify(
      {
        search,
        page,
        limit,
      },
    )}`;

    logger.info("Branch cache key generated", {
      organizationId,
      cacheVersion,
      cacheKey,
    });

    // 5. Redis cache
    const cachedData = await getBranchesCache(cacheKey);

    if (cachedData) {
      logger.info("Branches fetched from Redis cache", {
        organizationId,
        cacheKey,
      });

      return {
        source: "redis",
        ...cachedData,
      };
    }

    // 6. MongoDB aggregation
    const pipeline = [
      {
        $match: query,
      },
      {
        $sort: {
          createdAt: -1,
        },
      },
      {
        $facet: {
          data: [{ $skip: skip }, { $limit: limit }],
          total: [{ $count: "totalBranches" }],
        },
      },
    ];

    const result = await Branch.aggregate(pipeline);

    const branchData = result[0]?.data || [];

    const totalBranches = result[0]?.total[0]?.totalBranches || 0;

    // 7. Response data
    const responseData = {
      count: branchData.length,
      total: totalBranches,
      currentPage: page,
      totalPages: Math.ceil(totalBranches / limit),
      data: branchData,
    };

    // 8. Redis cache save
    await setBranchesCache(cacheKey, responseData, 300);

    logger.info("Branches fetched successfully from MongoDB", {
      organizationId,
      totalBranches,
      currentPage: page,
      count: branchData.length,
    });

    return {
      source: "mongodb",
      ...responseData,
    };
  } catch (error) {
    logger.error("Get all branches service failed", {
      organizationId,
      accountId: account?.id,
      accountType: account?.accountType,
      message: error.message,
      stack: error.stack,
    });

    throw error;
  }
};

const getBranchByIdService = async (
  branchId,
  account
) => {
  try {
    const branch = await Branch.findOne({
      _id: branchId,
      isDeleted: false,
    });

    if (!branch) {
      return null;
    }

    // Check organization access using complete account object
    await checkOrganizationAccess(
      branch.organizationId,
      account
    );

    return branch;
  } catch (error) {
    logger.error("Get branch by ID service failed", {
      branchId,
      accountId: account?.id,
      accountType: account?.accountType,
      message: error.message,
      stack: error.stack,
    });

    throw error;
  }
};

const updateBranchService = async (
  branchId,
  account,
  data
) => {
  try {
    // Step 1: Find branch
    const branch = await Branch.findOne({
      _id: branchId,
      isDeleted: false,
    });

    if (!branch) {
      return null;
    }

    // Step 2: Check organization access
    const organization = await checkOrganizationAccess(
      branch.organizationId,
      account
    );

    // Step 3: Update branch
    Object.assign(branch, data);

    // Prevent changing the branch's organization through update payload
    branch.organizationId = organization._id;

    await branch.save();

    // Step 4: Invalidate Redis cache
    await invalidateBranchesCache(branch.organizationId);

    logger.info("Branch updated successfully", {
      branchId: branch._id,
      organizationId: branch.organizationId,
      accountId: account.id,
    });

    return branch;
  } catch (error) {
    logger.error("Update branch service failed", {
      branchId,
      accountId: account?.id,
      accountType: account?.accountType,
      message: error.message,
      stack: error.stack,
    });

    throw error;
  }
};

const deleteBranchService = async (branchId, account) => {
  try {
    // Step 1: Find branch
    const branch = await Branch.findOne({
      _id: branchId,
      isDeleted: false,
    });

    if (!branch) {
      return null;
    }

    // Step 2: Check organization access
    await checkOrganizationAccess(
      branch.organizationId,
      account
    );

    // Step 3: Soft delete
    branch.isDeleted = true;
    branch.status = "INACTIVE";

    await branch.save();

    // Step 4: Invalidate Redis cache
    await invalidateBranchesCache(branch.organizationId);

    logger.warn("Branch soft deleted successfully", {
      branchId: branch._id,
      organizationId: branch.organizationId,
      accountId: account.id,
    });

    return branch;
  } catch (error) {
    logger.error("Delete branch service failed", {
      branchId,
      accountId: account?.id,
      accountType: account?.accountType,
      message: error.message,
      stack: error.stack,
    });

    throw error;
  }
};

const retrieveDeletedBranchService = async (
  branchId,
  userId,
  isAdmin = false,
) => {
  const branch = await Branch.findOne({
    _id: branchId,
    isDeleted: true,
  });

  if (!branch) return null;

  await checkOrganizationAccess(branch.organizationId, userId, isAdmin);

  branch.isDeleted = false;
  branch.status = "ACTIVE";

  await branch.save();

  await invalidateBranchesCache(branch.organizationId);
  return branch;
};

const forceDeleteBranchService = async (branchId, userId, isAdmin = false) => {
  const branch = await Branch.findOne({
    _id: branchId,
    isDeleted: true,
  });

  if (!branch) return null;

  await checkOrganizationAccess(branch.organizationId, userId, isAdmin);

  await Branch.deleteOne({
    _id: branchId,
    isDeleted: true,
  });

  await invalidateBranchesCache(branch.organizationId);

  return branch;
};



module.exports = {
  createBranchService,
  getAllBranchesService,
  getBranchByIdService,
  updateBranchService,
  deleteBranchService,
  retrieveDeletedBranchService,
  forceDeleteBranchService,
};
