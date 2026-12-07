const mongoose = require("mongoose");

const User = require("../model/UserModel");
const Organization = require("../model/OrganizationModel");
const Branch = require("../model/BranchModel");
const OrganizationMember = require("../model/Membership");

const ORGANIZATION_ROLES = require("../config/organizationRoles");
const {
  getMembershipCacheVersion,
  getMembershipCache,
  setMembershipCache,
  invalidateMembershipCache,
} = require("../redis/membershipCache");
const checkOrganizationAccess = require('../middleware/checkOrganizationAccess')

const PRIVILEGED_ROLES = ["OWNER", "ADMIN"];
const logger = require("../utils/logger");
const checkOrganizationPermission = require("../middleware/checkOrganizationPermission");

const createError = (message, statusCode) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};



const getTargetMembership = async (
  organizationId,
  membershipId
) => {
  if (!mongoose.Types.ObjectId.isValid(membershipId)) {
    throw createError("Invalid membership ID", 400);
  }

  const membership = await OrganizationMember.findOne({
    _id: membershipId,
    organizationId,
  });

  if (!membership) {
    throw createError("Membership not found", 404);
  }

  return membership;
};

const checkTargetPermission = (managerRole, membership) => {
  if (
    managerRole === "ORGANIZATION_OWNER" ||
    managerRole === "SUPER_ADMIN"
  ) {
    return;
  }


  if (
    managerRole === "ADMIN" &&
    ["OWNER", "ADMIN"].includes(membership.role)
  ) {
    throw createError(
      "Admin cannot manage another Admin or Owner",
      403
    );
  }
};

const validateOrganizationRole = (organizationType, role) => {
  const availableRoles = ORGANIZATION_ROLES[organizationType];

  if (!availableRoles) {
    throw createError("Invalid organization type configuration", 400);
  }

  if (!availableRoles.includes(role)) {
    throw createError(
      `Role ${role} is not available for ${organizationType}`,
      400,
    );
  }

  return availableRoles;
};

const validateBranches = async (organizationId, branchIds) => {
  const uniqueBranchIds = [...new Set(branchIds.map((id) => id.toString()))];

  if (uniqueBranchIds.length !== branchIds.length) {
    throw createError("Duplicate branches are not allowed", 400);
  }

  const branches = await Branch.find({
    _id: { $in: branchIds },
    organizationId,
    isDeleted: false,
    status: "ACTIVE",
  }).select("_id");

  if (branches.length !== branchIds.length) {
    throw createError(
      "One or more selected branches are invalid, inactive, or belong to another organization",
      400,
    );
  }

  return branches;
};

const checkOrganizationAdmin = async (organizationId, userId) => {
  const adminMembership = await OrganizationMember.findOne({
    organizationId,
    userId,
    requestedRole: { $in: PRIVILEGED_ROLES },
    status: "APPROVED",
    isDeleted: false,
  });

  if (!adminMembership) {
    throw createError(
      "You are not authorized to manage this organization",
      403,
    );
  }

  return adminMembership;
};

const createMembershipService = async (userId, data) => {
  const { organizationId, requestedRole, requestedBranchIds } = data;

  const user = await User.findOne({
    _id: userId,
    platformRole: "USER",
    is_Deleted: false,
    isBlocked: false,
    isActive: true,
    isEmailVerified: true,
  }).select("_id");

  if (!user) {
    throw createError("User account is unavailable", 403);
  }

  const organization = await Organization.findOne({
    _id: organizationId,
    isDeleted: false,
    status: "APPROVED",
  }).select("_id name organizationType");

  if (!organization) {
    throw createError("Organization not found or not approved", 404);
  }

  const normalizedRole = requestedRole.trim().toUpperCase();

  const availableRoles = validateOrganizationRole(
    organization.organizationType,
    normalizedRole,
  );

  if (PRIVILEGED_ROLES.includes(normalizedRole)) {
    throw createError("You cannot request OWNER or ADMIN role", 403);
  }
  await validateBranches(organizationId, requestedBranchIds);
  const existingMembership = await OrganizationMember.findOne({
    organizationId,
    userId,
  });

  if (existingMembership) {
    if (!existingMembership.isDeleted) {
      throw createError("Membership request or membership already exists", 409);
    }

    existingMembership.requestedRole = normalizedRole;
    existingMembership.role = null;
    existingMembership.requestedBranchIds = requestedBranchIds;
    existingMembership.assignedBranchId = null;
    existingMembership.status = "PENDING";
    existingMembership.approvedBy = null;
    existingMembership.approvedByModel = null;
    existingMembership.approvedAt = null;
    existingMembership.isDeleted = false;

    await existingMembership.save();

    await invalidateMembershipCache(userId);

    return existingMembership;
  }
  try {
    const membership = await OrganizationMember.create({
      organizationId,
      userId,
      requestedRole: normalizedRole,
      role: null,
      requestedBranchIds,
      assignedBranchId: null,
      status: "PENDING",
    });

    return membership;
  } catch (error) {
    // Handles concurrent duplicate requests
    if (error.code === 11000) {
      throw createError("Membership request already exists", 409);
    }

    throw error;
  }
};

const getMyMembershipsService = async (userId, filters = {}) => {
  try {
    const page = Math.max(1, Number(filters.page) || 1);

    const limit = Math.min(100, Math.max(1, Number(filters.limit) || 10));

    const skip = (page - 1) * limit;
    const query = {
      userId: new mongoose.Types.ObjectId(userId),
      isDeleted: false,
    };

    if (filters.status) {
      query.status = filters.status;
    }

    const cacheVersion = await getMembershipCacheVersion(userId);

    const cacheKey = `Membership:list:${userId}:v${cacheVersion}:${JSON.stringify(
      {
        status: filters.status || "",
        page,
        limit,
      },
    )}`;

    logger.info("Membership cache key generated", {
      userId,
      cacheVersion,
      cacheKey,
    });

    const cachedData = await getMembershipCache(cacheKey);

    if (cachedData) {
      logger.info("Memberships fetched from Redis cache", {
        userId,
        cacheKey,
      });

      return {
        source: "redis",
        ...cachedData,
      };
    }

    logger.info("Membership cache miss. Fetching from MongoDB", {
      userId,
      cacheKey,
    });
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
          data: [
            {
              $skip: skip,
            },

            {
              $limit: limit,
            },
            {
              $lookup: {
                from: "organizations",
                localField: "organizationId",
                foreignField: "_id",
                as: "organization",
              },
            },

            {
              $unwind: {
                path: "$organization",
                preserveNullAndEmptyArrays: true,
              },
            },

            {
              $lookup: {
                from: "branches",
                localField: "requestedBranchIds",
                foreignField: "_id",
                as: "requestedBranches",
              },
            },

            {
              $lookup: {
                from: "branches",
                localField: "assignedBranchId",
                foreignField: "_id",
                as: "assignedBranch",
              },
            },

            {
              $unwind: {
                path: "$assignedBranch",
                preserveNullAndEmptyArrays: true,
              },
            },

            // Final response structure
            {
              $project: {
                __v: 0,

                "organization.__v": 0,
                "organization.createdBy": 0,
                "organization.approvedBy": 0,

                "requestedBranches.__v": 0,
                "requestedBranches.organizationId": 0,

                "assignedBranch.__v": 0,
                "assignedBranch.organizationId": 0,
              },
            },
          ],

          total: [
            {
              $count: "totalMemberships",
            },
          ],
        },
      },
    ];

    const result = await OrganizationMember.aggregate(pipeline);
    const membershipData = result[0]?.data || [];

    const totalMemberships = result[0]?.total[0]?.totalMemberships || 0;

    const responseData = {
      count: membershipData.length,
      total: totalMemberships,
      currentPage: page,
      totalPages: Math.ceil(totalMemberships / limit),
      data: membershipData,
    };

    await setMembershipCache(cacheKey, responseData, 300);

    logger.info("Memberships fetched successfully from MongoDB", {
      userId,
      totalMemberships,
      currentPage: page,
      count: membershipData.length,
    });

    return {
      source: "mongodb",
      ...responseData,
    };
  } catch (error) {
    logger.error("Get my memberships service failed", {
      userId,
      message: error.message,
      stack: error.stack,
    });

    throw error;
  }
};

const getOrganizationMembersService = async (
  organizationId,
  account,
  filters = {}
) => {
  // Verify organization access
  await checkOrganizationAccess(organizationId, account);

  const query = {
    organizationId,
    isDeleted: false,
  };

  if (filters.status) {
    query.status = filters.status;
  }

  if (filters.role) {
    query.role = filters.role;
  }

  const members = await OrganizationMember.find(query)
    .populate("userId", "firstName lastName email phone image")
    .populate("requestedBranchIds", "name branchCode address")
    .populate("assignedBranchId", "name branchCode address")
    .select("-__v")
    .sort({ createdAt: -1 });

  return members;
};

const reviewMembershipService = async (membershipId, account, data) => {
  const { role, assignedBranchId } = data;
  const status = data.status?.toUpperCase();

  // Validate review status
  if (!["APPROVED", "REJECTED"].includes(status)) {
    throw createError("Invalid membership review status", 400);
  }

  // Find membership request
  const membership = await OrganizationMember.findOne({
    _id: membershipId,
    isDeleted: false,
  });

  if (!membership) {
    throw createError("Membership request not found", 404);
  }

  // Verify organization access using complete account information
  await checkOrganizationAccess(membership.organizationId, account);

  // Only pending requests can be reviewed
  if (membership.status !== "PENDING") {
    throw createError(
      "Only pending membership requests can be reviewed",
      400
    );
  }

  // Determine who approved/rejected the request
  const approvedByModel =
    account.accountType === "ORGANIZATION_OWNER"
      ? "OrganizationOwner"
      : "User";

  // Handle rejection
  if (status === "REJECTED") {
    membership.status = "REJECTED";
    membership.role = null;
    membership.assignedBranchId = null;
    membership.approvedBy = account.id;
    membership.approvedByModel = approvedByModel;
    membership.approvedAt = new Date();

    await membership.save();

    await invalidateMembershipCache(membership.userId);

    return membership;
  }

  // Approval requires role and branch
  if (!role || typeof role !== "string") {
    throw createError("A valid role is required for approval", 400);
  }

  if (!assignedBranchId) {
    throw createError("An assigned branch is required for approval", 400);
  }

  // Check organization availability
  const organization = await Organization.findOne({
    _id: membership.organizationId,
    isDeleted: false,
    status: "APPROVED",
  }).select("organizationType");

  if (!organization) {
    throw createError("Organization is not available", 404);
  }

  const finalRole = role.trim().toUpperCase();

  validateOrganizationRole(organization.organizationType, finalRole);

  // Normal membership approval cannot assign privileged roles
  if (PRIVILEGED_ROLES.includes(finalRole)) {
    throw createError(
      "OWNER and ADMIN roles cannot be assigned through normal membership approval",
      403
    );
  }

  // Assigned branch must be one of the requested branches
  const isRequestedBranch = membership.requestedBranchIds.some(
    (branchId) => branchId.toString() === assignedBranchId.toString()
  );

  if (!isRequestedBranch) {
    throw createError(
      "Assigned branch must be selected from the requested branches",
      400
    );
  }

  // Check branch is active and belongs to this organization
  const branch = await Branch.findOne({
    _id: assignedBranchId,
    organizationId: membership.organizationId,
    isDeleted: false,
    status: "ACTIVE",
  }).select("_id");

  if (!branch) {
    throw createError("Assigned branch is invalid or inactive", 400);
  }

  // Save approval
  membership.role = finalRole;
  membership.assignedBranchId = branch._id;
  membership.status = "APPROVED";
  membership.approvedBy = account.id;
  membership.approvedByModel = approvedByModel;
  membership.approvedAt = new Date();

  await membership.save();

  // Invalidate cache for the member whose request was reviewed
  await invalidateMembershipCache(membership.userId);

  return membership;
};

const updateMembershipService = async (
  organizationId,
  membershipId,
  account,
  data
) => {

  if (
    !mongoose.Types.ObjectId.isValid(organizationId) ||
    !mongoose.Types.ObjectId.isValid(membershipId)
  ) {
    throw createError("Invalid organization or membership ID", 400);
  }

  if (!account || !account.id || !account.accountType) {
    throw createError("Authentication information is missing", 401);
  }

 

  const membership = await OrganizationMember.findOne({
    _id: membershipId,
    organizationId,
    isDeleted: false,
  });

  if (!membership) {
    throw createError("Membership not found", 404);
  }



  const isMembershipOwner =
    account.accountType === "USER" &&
    String(membership.userId) === String(account.id);



  if (isMembershipOwner) {
    if (membership.status !== "PENDING") {
      throw createError(
        "Only pending membership can be updated by you",
        403
      );
    }

    if (
      data.role !== undefined ||
      data.assignedBranchId !== undefined ||
      data.status !== undefined
    ) {
      throw createError(
        "You can only update requestedRole and requestedBranchIds",
        403
      );
    }

    const organization = await Organization.findOne({
      _id: organizationId,
      status: "APPROVED",
      isDeleted: false,
    }).select("organizationType");

    if (!organization) {
      throw createError(
        "Organization not found or inactive",
        404
      );
    }


    if (data.requestedRole !== undefined) {
      const requestedRole = data.requestedRole
        .trim()
        .toUpperCase();

      validateOrganizationRole(
        organization.organizationType,
        requestedRole
      );
      if (["OWNER", "ADMIN"].includes(requestedRole)) {
        throw createError(
          "You cannot request OWNER or ADMIN role",
          403
        );
      }

      membership.requestedRole = requestedRole;
    }
    if (data.requestedBranchIds !== undefined) {
      const requestedBranchIds = data.requestedBranchIds;

      if (
        !Array.isArray(requestedBranchIds) ||
        requestedBranchIds.length < 1 ||
        requestedBranchIds.length > 5
      ) {
        throw createError(
          "You can select between 1 and 5 branches",
          400
        );
      }

    
      const invalidIds = requestedBranchIds.some(
        (id) => !mongoose.Types.ObjectId.isValid(id)
      );

      if (invalidIds) {
        throw createError("Invalid branch ID", 400);
      }

      const uniqueBranchIds = [
        ...new Set(requestedBranchIds.map(String)),
      ];

      if (
        uniqueBranchIds.length !== requestedBranchIds.length
      ) {
        throw createError(
          "Duplicate branch IDs are not allowed",
          400
        );
      }
      const branches = await Branch.find({
        _id: { $in: uniqueBranchIds },
        organizationId,
        status: "ACTIVE",
        isDeleted: false,
      }).select("_id");

      if (branches.length !== uniqueBranchIds.length) {
        throw createError(
          "One or more branches are invalid or inactive",
          400
        );
      }

      membership.requestedBranchIds = uniqueBranchIds;
    }

    await membership.save();

    logger.info("User updated own pending membership", {
      membershipId,
      organizationId,
      userId: account.id,
    });

    return membership;
  }

  const { role: managerRole } =
    await checkOrganizationPermission(
      organizationId,
      account
    );

  if (membership.status !== "APPROVED") {
    throw createError(
      "Only approved memberships can be updated by administrators",
      400
    );
  }
  checkTargetPermission(managerRole, membership);

  const organization = await Organization.findOne({
    _id: organizationId,
    status: "APPROVED",
    isDeleted: false,
  }).select("organizationType");

  if (!organization) {
    throw createError(
      "Organization not found or inactive",
      404
    );
  }

  if (data.role !== undefined) {
    const newRole = data.role.trim().toUpperCase();

    validateOrganizationRole(
      organization.organizationType,
      newRole
    );

    membership.role = newRole;
  }


  if (data.assignedBranchId !== undefined) {
    await validateAssignedBranch(
      organizationId,
      data.assignedBranchId
    );

    membership.assignedBranchId = data.assignedBranchId;
  }

  

  membership.approvedBy = account.id;

  membership.approvedByModel =
    account.accountType === "ORGANIZATION_OWNER"
      ? "OrganizationOwner"
      : "User";

  membership.approvedAt = new Date();

 

  await membership.save();

  await invalidateMembershipCache(organizationId)

  logger.info("Administrator updated membership", {
    membershipId,
    organizationId,
    updatedBy: account.id,
    accountType: account.accountType,
    managerRole,
  });

  return membership;
};

const softDeleteMembershipService = async (
  organizationId,
  membershipId,
  account
) => {
  const { role: managerRole } = await checkOrganizationPermission(
    organizationId,
    account
  );

  const membership = await getTargetMembership(
    organizationId,
    membershipId
  );

  if (membership.isDeleted) {
    throw createError("Membership already deleted", 400);
  }

  checkTargetPermission(managerRole, membership);

  membership.isDeleted = true;
  await membership.save();

  await invalidateMembershipCache(membership.userId);

  return membership;
};

// =====================================
// RESTORE MEMBERSHIP
// =====================================

const restoreMembershipService = async (
  organizationId,
  membershipId,
  account,
) => {
  const { role: managerRole } = await checkOrganizationPermission(
    organizationId,
    account,
  );

  const membership = await getTargetMembership(organizationId, membershipId);

  if (!membership.isDeleted) {
    throw createError("Membership is not deleted", 400);
  }

  checkTargetPermission(managerRole, membership);

  membership.isDeleted = false;

  await membership.save();

  await invalidateMembershipCache(organizationId)

  return membership;
};

const permanentDeleteMembershipService = async (
  organizationId,
  membershipId,
  account,
) => {
  const { role: managerRole } = await checkOrganizationPermission(
    organizationId,
    account,
  );

  if (managerRole !== "OWNER") {
    throw createError(
      "Only organization owner can permanently delete membership",
      403,
    );
  }

  const membership = await getTargetMembership(organizationId, membershipId);

  if (!membership.isDeleted) {
    throw createError("Soft delete membership before permanent deletion", 400);
  }

  await OrganizationMember.deleteOne({
    _id: membershipId,
    organizationId,
    isDeleted: true,
  });

  await invalidateMembershipCache(organizationId);

  return membership;
};

module.exports = {
  createMembershipService,
  getMyMembershipsService,
  getOrganizationMembersService,
  reviewMembershipService,
  updateMembershipService,
  softDeleteMembershipService,
  restoreMembershipService,
  permanentDeleteMembershipService,
};
