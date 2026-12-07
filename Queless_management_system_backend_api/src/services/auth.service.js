const User = require("../model/UserModel");
const bcryptjs = require("bcryptjs");
const cloudinary = require("../config/cloudinary.config");
const logger = require("../utils/logger");
const {
  genarateAccessToken,
  genarateRefreshToken,
} = require("../utils/genarateToken");
const { deleteUserCache, invalidateUserCache } = require("../redis/UserCache");
const OrganizationOwner = require("../model/organizationOwner");

const registerService = async ({
  firstName,
  lastName,
  email,
  phone,
  password,
  file,
}) => {
  try {
    const existingUser = await User.findOne({
      $or: [{ email: email.toLowerCase() }, ...(phone ? [{ phone }] : [])],
      is_Deleted: false,
    });

    if (existingUser) {
      logger.warn("User registration failed: User already exists", {
        email,
        phone,
      });

      // Delete uploaded image if user already exists
      if (file) {
        await cloudinary.uploader.destroy(file.filename);
      }

      const error = new Error("Email or phone number already exists");

      error.statusCode = 409;
      throw error;
    }

    // Hash password
    const salt = 12;
    const hashedPassword = await bcryptjs.hash(password, salt);

    // Create user instance
    const createUser = new User({
      firstName,
      lastName,
      email: email.toLowerCase(),
      phone,
      password: hashedPassword,

      // Default authentication settings
      platformRole: "USER",
      authProvider: "LOCAL",

      // Verification settings
      isEmailVerified: false,
      isPhoneVerified: false,

      // Account settings
      isActive: true,
      isBlocked: false,
      isDeleted: false,
    });

    // Upload image details
    if (file) {
      createUser.image = {
        url: file.path,
        public_id: file.filename,
      };
    }

    // Save user
    const userData = await createUser.save();

    const newCacheVersion = await invalidateUserCache();

      console.log("USER CACHE VERSION UPDATED:", newCacheVersion);

    logger.info("User registered successfully", {
      userId: userData._id,
      email: userData.email,
    });

    return userData;
  } catch (error) {
    if (file && error.statusCode !== 409) {
      try {
        await cloudinary.uploader.destroy(file.filename);
      } catch (cleanupError) {
        logger.error("Cloudinary cleanup failed", {
          message: cleanupError.message,
          publicId: file.filename,
        });
      }
    }

    throw error;
  }
};


const loginService = async ({ email, password }) => {
  try {
    logger.info("Login attempt started", { email });

    const normalizedEmail = email.toLowerCase().trim();

    // 1. Try User first
    let account = await User.findOne({
      email: normalizedEmail,
      is_Deleted: false,
    }).select("+password +refreshToken");

    let accountType = "USER";

    // 2. Fall back to OrganizationOwner
    if (!account) {
      account = await OrganizationOwner.findOne({
        email: normalizedEmail,
        is_Deleted: false,
      }).select("+password +refreshToken");

      accountType = "ORGANIZATION_OWNER";
    }

    if (!account) {
      throw Object.assign(new Error("Invalid email or password"), {
        statusCode: 401,
      });
    }

    // 3. Password verification
    const isPasswordValid = await bcryptjs.compare(password, account.password);

    if (!isPasswordValid) {
      throw Object.assign(new Error("Invalid email or password"), {
        statusCode: 401,
      });
    }

    // 4. Account status
    if (account.is_Deleted || !account.isActive || account.isBlocked) {
      throw Object.assign(new Error("Your account is unavailable"), {
        statusCode: 403,
      });
    }

    // 5. Email verification
    if (!account.isEmailVerified) {
      throw Object.assign(new Error("Email is not verified"), {
        statusCode: 403,
      });
    }

    // 6. Owner approval
    if (
      accountType === "ORGANIZATION_OWNER" &&
      account.approvalStatus !== "APPROVED"
    ) {
      throw Object.assign(
        new Error("Your account is waiting for Super Admin approval"),
        { statusCode: 403 }
      );
    }

    // 7. ✅ Unified token payload — same shape for both roles
    const tokenPayload = {
      userId: account._id,           // ✅ middleware reads this for both roles
      email: account.email,
      platformRole:
        accountType === "ORGANIZATION_OWNER"
          ? "ORGANIZATION_OWNER"
          : account.platformRole,    // "USER" | "SUPER_ADMIN"
      accountType,                   // ✅ "USER" | "ORGANIZATION_OWNER"
      type: "access",                // ✅ middleware checks this
    };

    const accessToken = genarateAccessToken(tokenPayload);
    const refreshToken = genarateRefreshToken(tokenPayload);

    // 8. Save refresh token
    account.refreshToken = refreshToken;
    account.lastLoginAt = new Date();
    await account.save();

    logger.info("Login successful", {
      accountId: account._id,
      email: account.email,
      accountType,
    });

    return {
      accountType,
      accessToken,
      refreshToken,
      account: {
        _id: account._id,
        firstName: account.firstName,
        lastName: account.lastName,
        email: account.email,
        platformRole:
          accountType === "ORGANIZATION_OWNER"
            ? "ORGANIZATION_OWNER"
            : account.platformRole,
        accountType,
      },
    };
  } catch (error) {
    logger.error("Login service failed", {
      email,
      message: error.message,
    });
    throw error;
  }
};





module.exports = {
  registerService,
  loginService,
};
