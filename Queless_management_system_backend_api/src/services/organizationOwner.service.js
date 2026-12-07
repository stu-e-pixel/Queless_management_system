const mongoose = require("mongoose");
const bcryptjs = require("bcryptjs");
const jwt = require("jsonwebtoken");

const OrganizationOwner = require("../model/organizationOwner");
const User = require("../model/UserModel");
const cloudinary = require("../config/cloudinary.config");
const logger = require("../utils/logger");
const cleanupUploadedFiles = require("../middleware/cleanupUploadedFiles");
const sanitizeOwner = require("../middleware/sanitizeOwner");
const createError = require("../middleware/CreateError");
const removeCloudinaryFile = require("../middleware/removeCloudinaryFile");
const {
  deleteOrganizationOwnerCache,
  getOrganizationCacheVersion,
  invalidateOrganizationCache,
} = require("../redis/organizationOwnerCache");
const {
  genarateAccessToken,
  genarateRefreshToken,
} = require("../utils/genarateToken");
const {
  getOrganizationCache,
  setOrganizationCache,
} = require("../redis/organizationOwnerCache");

const registerOrganizationOwnerService = async (payload) => {
  const {
    firstName,
    lastName,
    email,
    phone,
    password,
    imageFile,
    identityDocumentFile,
    ...otherFields
  } = payload;

  try {
    logger.info("Organization owner registration started", { email });

    const normalizedEmail = email.toLowerCase().trim();

    const existingOwner = await OrganizationOwner.findOne({
      $or: [{ email: normalizedEmail }, { phone }],
      is_Deleted: { $ne: true },
    });

    if (existingOwner) {
      throw createError("Owner already exists with this email or phone", 409);
    }

    const existingUser = await User.findOne({
      $or: [{ email: normalizedEmail }, { phone }],
      is_Deleted: { $ne: true },
    });

    if (existingUser) {
      throw createError(
        "An account already exists with this email or phone",
        409,
      );
    }

    const hashedPassword = await bcryptjs.hash(password, 12);

    const owner = new OrganizationOwner({
      firstName,
      lastName,
      email: normalizedEmail,
      phone,
      password: hashedPassword,

      ...otherFields,

      image: imageFile
        ? {
            url: imageFile.path,
            public_id: imageFile.filename,
          }
        : undefined,

      identityDocument: identityDocumentFile
        ? {
            url: identityDocumentFile.path,
            public_id: identityDocumentFile.filename,
          }
        : undefined,

      isEmailVerified: false,
      isPhoneVerified: false,

      approvalStatus: "PENDING",
      approvedBy: null,
      approvedAt: null,
      rejectionReason: null,

      isBlocked: false,
      isActive: true,
      is_Deleted: false,
    });

    await owner.save();

    const newCacheVersion = await invalidateOrganizationCache();

      console.log("USER CACHE VERSION UPDATED:", newCacheVersion);

    logger.info("Organization owner registered successfully", {
      ownerId: owner._id,
      email: owner.email,
    });

    return sanitizeOwner(owner);
  } catch (error) {
    await cleanupUploadedFiles([imageFile, identityDocumentFile]);

    if (error.code === 11000) {
      throw createError("Email or phone already exists", 409);
    }

    logger.error("Organization owner registration failed", {
      email,
      error: error.message,
    });

    throw error;
  }
};

const loginOrganizationOwnerService = async ({ email, password }) => {
  try {
    logger.info("Organization owner login attempt", { email });

    const owner = await OrganizationOwner.findOne({
      email: email.toLowerCase().trim(),
      is_Deleted: false,
    }).select("+password +refreshToken");

    if (!owner) {
      throw createError("Invalid email or password", 401);
    }

    if (owner.isBlocked) {
      throw createError("Your account has been blocked", 403);
    }

    if (!owner.isActive) {
      throw createError("Your account is inactive", 403);
    }

    if (!owner.isEmailVerified) {
      throw createError("Please verify your email first", 403);
    }

    if (owner.approvalStatus !== "APPROVED") {
      throw createError(
        "Your account is waiting for Super Admin approval",
        403,
      );
    }

    const isPasswordValid = await bcryptjs.compare(password, owner.password);

    if (!isPasswordValid) {
      throw createError("Invalid email or password", 401);
    }

    const accessToken = genarateAccessToken(owner);
    const refreshToken = genarateRefreshToken(owner);

    owner.refreshToken = refreshToken;
    owner.lastLoginAt = new Date();

    await owner.save();

    logger.info("Organization owner login successful", {
      ownerId: owner._id,
    });

    return {
      owner: sanitizeOwner(owner),
      accessToken,
      refreshToken,
    };
  } catch (error) {
    logger.error("Organization owner login failed", {
      email,
      error: error.message,
    });

    throw error;
  }
};

const logoutOrganizationOwnerService = async (ownerId) => {
  const owner = await OrganizationOwner.findOne({
    _id: ownerId,
    is_Deleted: false,
  }).select("+refreshToken");

  if (!owner) {
    throw createError("Organization owner not found", 404);
  }

  owner.refreshToken = null;

  await owner.save();

  logger.info("Organization owner logged out", { ownerId });

  return true;
};

const getOrganizationOwnerProfileService = async (ownerId) => {
  const owner = await OrganizationOwner.findOne({
    _id: ownerId,
    is_Deleted: false,
  });

  if (!owner) {
    throw createError("Organization owner not found", 404);
  }

  return sanitizeOwner(owner);
};

const updateOrganizationOwnerProfileService = async (ownerId, payload) => {
  const {
    firstName,
    lastName,
    phone,
    alternatePhone,
    dateOfBirth,
    gender,
    address,
    qualification,
    occupation,
    designation,
    experience,
    specialization,
    bio,
    imageFile,
  } = payload;

  try {
    const owner = await OrganizationOwner.findOne({
      _id: ownerId,
      is_Deleted: false,
    });

    if (!owner) {
      throw createError("Organization owner not found", 404);
    }

    if (phone && phone !== owner.phone) {
      const existingOwner = await OrganizationOwner.findOne({
        phone,
        _id: { $ne: ownerId },
        is_Deleted: { $ne: true },
      });

      if (existingOwner) {
        throw createError("Phone number already exists", 409);
      }
    }

    const allowedFields = {
      firstName,
      lastName,
      phone,
      alternatePhone,
      dateOfBirth,
      gender,
      address,
      qualification,
      occupation,
      designation,
      experience,
      specialization,
      bio,
    };

    Object.entries(allowedFields).forEach(([key, value]) => {
      if (value !== undefined) {
        owner[key] = value;
      }
    });

    if (imageFile) {
      const oldPublicId = owner.image?.public_id;

      owner.image = {
        url: imageFile.path,
        public_id: imageFile.filename,
      };

      await removeCloudinaryFile(oldPublicId);
    }

    await owner.save();

    const newCacheVersion = await invalidateOrganizationCache();

      console.log("USER CACHE VERSION UPDATED:", newCacheVersion);

    logger.info("Organization owner profile updated", {
      ownerId,
    });

    return sanitizeOwner(owner);
  } catch (error) {
    if (imageFile) {
      await cleanupUploadedFiles([imageFile]);
    }

    logger.error("Owner profile update failed", {
      ownerId,
      error: error.message,
    });

    throw error;
  }
};

const changeOrganizationOwnerPasswordService = async (
  ownerId,
  { currentPassword, newPassword },
) => {
  const owner = await OrganizationOwner.findOne({
    _id: ownerId,
    is_Deleted: false,
  }).select("+password +refreshToken");

  if (!owner) {
    throw createError("Organization owner not found", 404);
  }

  const isPasswordValid = await bcryptjs.compare(
    currentPassword,
    owner.password,
  );

  if (!isPasswordValid) {
    throw createError("Current password is incorrect", 400);
  }

  owner.password = await bcryptjs.hash(newPassword, 12);
  owner.passwordChangedAt = new Date();

  owner.refreshToken = null;

  await owner.save();

  const newCacheVersion = await invalidateOrganizationCache();

      console.log("USER CACHE VERSION UPDATED:", newCacheVersion);

  logger.info("Organization owner password changed", {
    ownerId,
  });

  return true;
};

const getAllOrganizationOwnersService = async ({
  firstName,
  lastName,
  email,
  approvalStatus,
  isBlocked,
  page = 1,
  limit = 10,
}) => {
  const currentPage = Math.max(Number(page) || 1, 1);
  const perPage = Math.min(Math.max(Number(limit) || 10, 1), 100);

  const filter = {
    is_Deleted: false,
  };

  if (firstName) {
    filter.firstName = {
      $regex: firstName,
      $options: "i",
    };
  }

  if (lastName) {
    filter.lastName = {
      $regex: lastName,
      $options: "i",
    };
  }

  if (email) {
    filter.email = {
      $regex: email,
      $options: "i",
    };
  }

  if (approvalStatus) {
    filter.approvalStatus = approvalStatus;
  }

  if (isBlocked !== undefined && isBlocked !== "") {
    filter.isBlocked = isBlocked === "true";
  }

  
  const cacheVersion = await getOrganizationCacheVersion();

  const cacheKey = `Organization:list:v${cacheVersion}:${JSON.stringify({
    firstName,
    lastName,
    email,
    approvalStatus,
    isBlocked,
    page: currentPage,
    limit: perPage,
  })}`;

  console.log("CURRENT USER CACHE VERSION:", cacheVersion);
  console.log("USER CACHE KEY:", cacheKey);

  const cachedData = await getOrganizationCache(cacheKey);

  if (cachedData) {
    if (cachedData) {
      logger.info("Organizations fetched from Redis cache", {
        cacheKey,
      });

      return {
        source: "redis",
        ...cachedData,
      };
    }
  }

  const skip = (currentPage - 1) * perPage;

  const [owners, totalOwners] = await Promise.all([
    OrganizationOwner.find(filter)
      .select("-password -refreshToken -identityNumber")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(perPage),

    OrganizationOwner.countDocuments(filter),
  ]);

  const result = {
    owners,
    pagination: {
      totalOwners,
      currentPage,
      totalPages: Math.ceil(totalOwners / perPage),
      limit: perPage,
    },
  };

  await setOrganizationCache(cacheKey, result, 300);

  return {
    source: "mongodb",
    ...result,
  };
};

const getOrganizationOwnerByIdService = async (ownerId) => {
  if (!mongoose.Types.ObjectId.isValid(ownerId)) {
    throw createError("Invalid owner ID", 400);
  }

  const owner = await OrganizationOwner.findOne({
    _id: ownerId,
    is_Deleted: false,
  }).select("-password -refreshToken -identityNumber");

  if (!owner) {
    throw createError("Organization owner not found", 404);
  }

  return owner;
};

const updateOrganizationOwnerApprovalService = async (
  ownerId,
  adminId,
  { approvalStatus, rejectionReason },
) => {
  if (!["APPROVED", "REJECTED"].includes(approvalStatus)) {
    throw createError("Invalid approval status", 400);
  }

  const owner = await OrganizationOwner.findOne({
    _id: ownerId,
    is_Deleted: false,
  });

  if (!owner) {
    throw createError("Organization owner not found", 404);
  }

  if (approvalStatus === "APPROVED" && !owner.isEmailVerified) {
    throw createError("Owner must verify email before approval", 400);
  }

  owner.approvalStatus = approvalStatus;
  owner.approvedBy = adminId;
  owner.approvedAt = new Date();

  owner.rejectionReason =
    approvalStatus === "REJECTED"
      ? rejectionReason || "Application rejected"
      : null;

  owner.refreshToken = null;

  await owner.save();

  const newCacheVersion = await invalidateOrganizationCache();

      console.log("USER CACHE VERSION UPDATED:", newCacheVersion);

  logger.info("Organization owner approval status updated", {
    ownerId,
    adminId,
    approvalStatus,
  });

  return sanitizeOwner(owner);
};

const updateOrganizationOwnerBlockStatusService = async (
  ownerId,
  isBlocked,
) => {
  const owner = await OrganizationOwner.findOne({
    _id: ownerId,
    is_Deleted: false,
  }).select("+refreshToken");

  if (!owner) {
    throw createError("Organization owner not found", 404);
  }

  owner.isBlocked = isBlocked;

  if (isBlocked) {
    owner.refreshToken = null;
  }

  await owner.save();

  const newCacheVersion = await invalidateOrganizationCache();

      console.log("USER CACHE VERSION UPDATED:", newCacheVersion);

  logger.info("Organization owner block status updated", {
    ownerId,
    isBlocked,
  });

  return sanitizeOwner(owner);
};

const updateOrganizationOwnerActiveStatusService = async (
  ownerId,
  isActive,
) => {
  const owner = await OrganizationOwner.findOne({
    _id: ownerId,
    is_Deleted: false,
  }).select("+refreshToken");

  if (!owner) {
    throw createError("Organization owner not found", 404);
  }

  owner.isActive = isActive;

  if (!isActive) {
    owner.refreshToken = null;
  }

  await owner.save();

  const newCacheVersion = await invalidateOrganizationCache();

  console.log("USER CACHE VERSION UPDATED:", newCacheVersion);

  return sanitizeOwner(owner);
};

const softDeleteOrganizationOwnerService = async (ownerId) => {
  const owner = await OrganizationOwner.findOne({
    _id: ownerId,
    is_Deleted: false,
  }).select("+refreshToken");

  if (!owner) {
    throw createError("Organization owner not found", 404);
  }

  owner.is_Deleted = true;
  owner.isActive = false;
  owner.refreshToken = null;

  await owner.save();

  const newCacheVersion = await invalidateOrganizationCache();

  console.log("USER CACHE VERSION UPDATED:", newCacheVersion);

  logger.info("Organization owner soft deleted", {
    ownerId,
  });

  return true;
};

const restoreOrganizationOwnerService = async (ownerId) => {
  const owner = await OrganizationOwner.findOne({
    _id: ownerId,
    is_Deleted: true,
  });

  if (!owner) {
    throw createError("Deleted organization owner not found", 404);
  }

  owner.is_Deleted = false;
  owner.isActive = true;
  owner.approvalStatus = "PENDING";
  owner.approvedBy = null;
  owner.approvedAt = null;

  await owner.save();

  const newCacheVersion = await invalidateOrganizationCache();

  console.log("USER CACHE VERSION UPDATED:", newCacheVersion);

  logger.info("Organization owner restored", {
    ownerId,
  });

  return sanitizeOwner(owner);
};

const forceDeleteOrganizationOwnerService = async (ownerId) => {
  const owner = await OrganizationOwner.findById(ownerId).select(
    "+identityNumber +password +refreshToken",
  );

  if (!owner) {
    throw createError("Organization owner not found", 404);
  }

  await removeCloudinaryFile(owner.image?.public_id);
  await removeCloudinaryFile(owner.identityDocument?.public_id);

  await OrganizationOwner.deleteOne({ _id: ownerId });

  const newCacheVersion = await invalidateOrganizationCache();

  console.log("USER CACHE VERSION UPDATED:", newCacheVersion);

  logger.info("Organization owner permanently deleted", {
    ownerId,
  });

  return true;
};

module.exports = {
  registerOrganizationOwnerService,
  loginOrganizationOwnerService,
  logoutOrganizationOwnerService,
  getOrganizationOwnerProfileService,
  updateOrganizationOwnerProfileService,
  changeOrganizationOwnerPasswordService,
  getAllOrganizationOwnersService,
  getOrganizationOwnerByIdService,
  updateOrganizationOwnerApprovalService,
  updateOrganizationOwnerBlockStatusService,
  updateOrganizationOwnerActiveStatusService,
  softDeleteOrganizationOwnerService,
  restoreOrganizationOwnerService,
  forceDeleteOrganizationOwnerService,
};
