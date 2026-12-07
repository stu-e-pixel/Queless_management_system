const User = require("../../model/UserModel");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const {
  genarateAccessToken,
  genarateRefreshToken,
} = require("../../utils/genarateToken");
const cloudinary = require("../../config/cloudinary.config");
const AuthService = require("../../services/auth.service");
const logger = require("../../utils/logger");
const sendEmailOtp = require("../../utils/SendEmailOtp");
const statuscode = require("../../utils/statuscode");
const OtpModel = require("../../model/otp");
const transporter = require("../../config/email.config");
const {
  deleteUserCache,
  getUserCache,
  setUserCache,
  getUserCacheVersion,
  invalidateUserCache,
} = require("../../redis/UserCache");
const OrganizationOwner = require("../../model/organizationOwner");
const {
  deleteOrganizationOwnerCache,
  invalidateOrganizationCache,
} = require("../../redis/organizationOwnerCache");

class AuthController {
  async registerUser(req, res) {
    try {
      const { firstName, lastName, email, phone, password } = req.body;

      logger.info("User registration attempt started", {
        email,
      });

      // Register user through service
      const userData = await AuthService.registerService({
        firstName,
        lastName,
        email,
        phone,
        password,
        file: req.file,
      });

      logger.info("User created successfully", {
        userId: userData._id,
        email: userData.email,
      });

      // Send email OTP
      await sendEmailOtp(req, userData, "USER");

      logger.info("Registration OTP sent successfully", {
        userId: userData._id,
        email: userData.email,
      });

      // Remove sensitive fields from response
      const responseData = {
        id: userData._id,
        firstName: userData.firstName,
        lastName: userData.lastName,
        email: userData.email,
        phone: userData.phone,
        profileImage: userData.image,
        platformRole: userData.platformRole,
        authProvider: userData.authProvider,
        isEmailVerified: userData.isEmailVerified,
        isPhoneVerified: userData.isPhoneVerified,
        createdAt: userData.createdAt,
      };

      return res.status(statuscode.CREATED).json({
        status: true,
        message:
          "User created successfully. Please check your email to verify your account.",
        data: responseData,
      });
    } catch (error) {
      logger.error("User registration failed", {
        message: error.message,
        stack: error.stack,
        email: req.body?.email,
      });

      return res.status(error.statusCode || statuscode.SERVER_ERROR).json({
        status: false,
        message: error.message || "Internal server error",
      });
    }
  }

  async verify(req, res) {
    try {
      const { email, otp } = req.body;

      const normalizedEmail = email.toLowerCase().trim();
      let account = await User.findOne({
        email: normalizedEmail,
        is_Deleted: false,
      });

      let accountType = "USER";

      if (!account) {
        account = await OrganizationOwner.findOne({
          email: normalizedEmail,
          is_Deleted: false,
        });

        accountType = "ORGANIZATION_OWNER";
      }

      if (!account) {
        return res.status(statuscode.NOT_FOUND).json({
          status: false,
          message: "Account not found",
        });
      }

      if (account.isEmailVerified) {
        return res.status(statuscode.BAD_REQUEST).json({
          status: false,
          message: "Email already verified",
        });
      }

      const emailVerification = await OtpModel.findOne({
        userId: account._id,
        accountType,
        otp: String(otp),
      });

      if (!emailVerification) {
        return res.status(statuscode.BAD_REQUEST).json({
          status: false,
          message: "Invalid OTP",
        });
      }

      const currentTime = Date.now();

      const expireTime =
        new Date(emailVerification.createdAt).getTime() + 15 * 60 * 1000;

      if (currentTime > expireTime) {
        await OtpModel.deleteMany({
          userId: account._id,
          accountType,
        });

        await sendEmailOtp(req, account, accountType);

        return res.status(statuscode.BAD_REQUEST).json({
          status: false,
          message: "OTP expired. A new OTP has been sent to your email",
        });
      }

      account.isEmailVerified = true;
      await account.save();

      await OtpModel.deleteMany({
        userId: account._id,
        accountType,
      });

      if (accountType === "USER") {
        const newCacheVersion = await invalidateUserCache();

      console.log("USER CACHE VERSION UPDATED:", newCacheVersion);
      } else {
        const newCacheVersion = await invalidateOrganizationCache();

      console.log("USER CACHE VERSION UPDATED:", newCacheVersion);
      }

      return res.status(statuscode.OK).json({
        status: true,
        message: "Email verified successfully",
        accountType,
        platformRole: account.platformRole,
      });
    } catch (error) {
      logger.error("Email verification failed", {
        message: error.message,
        stack: error.stack,
        email: req.body?.email,
      });

      return res.status(statuscode.SERVER_ERROR).json({
        status: false,
        message: error.message,
      });
    }
  }

  async login(req, res) {
    try {
      const { email, password } = req.body;

      logger.info("Login request received", { email, ip: req.ip });

      const result = await AuthService.loginService({ email, password });

      // ✅ Cookie options
      const cookieOptions = {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "strict",
        path: "/",
      };

      // ✅ accessToken — SESSION cookie (no maxAge → cleared on browser close)
      res.cookie("accessToken", result.accessToken, cookieOptions);

      // ✅ refreshToken — PERSISTENT cookie (7 days)
      res.cookie("refreshToken", result.refreshToken, {
        ...cookieOptions,
        maxAge: 7 * 24 * 60 * 60 * 1000,
      });

      logger.info("Login successful", {
        accountId: result.account._id,
        accountType: result.accountType,
        email: result.account.email,
      });

      return res.status(statuscode.OK).json({
        success: true,
        message: "Login successful",
        accountType: result.accountType,
        // ⚠️ accessToken still returned for Postman/mobile — browser ignores it
        //    because the cookie is httpOnly
        accessToken: result.accessToken,
        // ⚠️ DO NOT return refreshToken in the body — it's already in the cookie
        account: result.account,
      });
    } catch (error) {
      logger.error("Login controller failed", {
        message: error.message,
        email: req.body?.email,
        ip: req.ip,
      });

      return res.status(error.statusCode || statuscode.SERVER_ERROR).json({
        success: false,
        message: error.message,
      });
    }
  }

  async logout(req, res) {
    try {
      const accountId = req.account?.id;
      const accountType = req.account?.accountType;

      if (!accountId || !accountType) {
        return res.status(401).json({
          success: false,
          message: "Unauthorized",
        });
      }

      let account;

      if (accountType === "ORGANIZATION_OWNER") {
        account = await OrganizationOwner.findById(accountId);
      } else {
        account = await User.findById(accountId);
      }

      if (!account) {
        return res.status(404).json({
          success: false,
          message: "Account not found",
        });
      }

      logger.info("Logout attempt started", {
        accountId,
        accountType,
        ip: req.ip,
      });

      account.refreshToken = null;
      await account.save();

      const cookieOptions = {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "strict",
        path: "/",
      };

      res.clearCookie("accessToken", cookieOptions);
      res.clearCookie("refreshToken", cookieOptions);

      logger.info("Logout successful", {
        accountId,
        accountType,
        email: account.email,
      });

      return res.status(200).json({
        success: true,
        message: "Logout successful",
        accountType,
      });
    } catch (error) {
      logger.error("Logout failed", {
        message: error.message,
        stack: error.stack,
        ip: req.ip,
      });

      return res.status(500).json({
        success: false,
        message: "Logout failed",
        error: error.message,
      });
    }
  }

  async refreshToken(req, res) {
    try {
      logger.info("Refresh token request started", {
        ip: req.ip,
      });

      const token = req.cookies?.refreshToken;

      if (!token) {
        return res.status(statuscode.UNAUTHORIZED).json({
          status: false,
          message: "Refresh token is required",
        });
      }

      const decoded = jwt.verify(token, process.env.JWT_REFRESH_SECRET);

      console.log("DECODED REFRESH TOKEN:", decoded);

      if (decoded.type !== "refresh") {
        return res.status(statuscode.UNAUTHORIZED).json({
          status: false,
          message: "Invalid token type",
        });
      }

      let account;
      let accountType;
      let accountId;

      if (decoded.accountType === "ORGANIZATION_OWNER") {
        accountType = "ORGANIZATION_OWNER";
        accountId = decoded.ownerId;

        account =
          await OrganizationOwner.findById(accountId).select("+refreshToken");
      } else if (decoded.userId) {
        accountType = "USER";
        accountId = decoded.userId;

        account = await User.findById(accountId).select("+refreshToken");
      } else {
        return res.status(statuscode.UNAUTHORIZED).json({
          status: false,
          message: "Invalid refresh token payload",
        });
      }

      logger.info("Refresh token account identified", {
        accountId,
        accountType,
      });

      if (!account) {
        return res.status(statuscode.NOT_FOUND).json({
          status: false,
          message: "Account not found",
        });
      }

      if (account.refreshToken !== token) {
        logger.warn("Refresh token mismatch", {
          accountId,
          accountType,
        });

        return res.status(statuscode.UNAUTHORIZED).json({
          status: false,
          message: "Invalid refresh token",
        });
      }

      if (account.is_Deleted || account.isBlocked || !account.isActive) {
        return res.status(statuscode.FORBIDDEN).json({
          status: false,
          message: "Account is unavailable",
        });
      }

      // STEP 8: Additional checks for OrganizationOwner
      if (accountType === "ORGANIZATION_OWNER") {
        if (!account.isEmailVerified) {
          return res.status(statuscode.FORBIDDEN).json({
            status: false,
            message: "Email is not verified",
          });
        }

        if (account.approvalStatus !== "APPROVED") {
          return res.status(statuscode.FORBIDDEN).json({
            status: false,
            message: "Organization Owner approval is pending",
          });
        }
      } else {
        if (!account.isEmailVerified) {
          return res.status(statuscode.FORBIDDEN).json({
            status: false,
            message: "Email is not verified",
          });
        }
      }

      // STEP 9: Create new token payload
      let tokenPayload;

      if (accountType === "ORGANIZATION_OWNER") {
        tokenPayload = {
          ownerId: account._id,
          email: account.email,
          accountType: "ORGANIZATION_OWNER",
        };
      } else {
        tokenPayload = {
          userId: account._id,
          email: account.email,
          platformRole: account.platformRole,
        };
      }

      // STEP 10: Generate new tokens
      const newAccessToken = genarateAccessToken(tokenPayload);

      const newRefreshToken = genarateRefreshToken(tokenPayload);

      // STEP 11: Save rotated refresh token
      account.refreshToken = newRefreshToken;

      await account.save();

      // STEP 12: Update refresh token cookie
      res.cookie("refreshToken", newRefreshToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "strict",
        path: "/",
        maxAge: 7 * 24 * 60 * 60 * 1000,
      });

      logger.info("Refresh token rotated successfully", {
        accountId: account._id,
        accountType,
        email: account.email,
      });

      return res.status(statuscode.OK).json({
        status: true,
        message: "Access token refreshed successfully",
        accountType,
        platformRole: account.platformRole,
        accessToken: newAccessToken,
      });
    } catch (error) {
      logger.error("Refresh token failed", {
        message: error.message,
        stack: error.stack,
        ip: req.ip,
      });

      if (
        error.name === "TokenExpiredError" ||
        error.name === "JsonWebTokenError"
      ) {
        return res.status(statuscode.UNAUTHORIZED).json({
          status: false,
          message: "Invalid or expired refresh token",
        });
      }

      return res.status(statuscode.SERVER_ERROR).json({
        status: false,
        message: error.message,
      });
    }
  }

  async userProfile(req, res) {
    try {
      logger.info("User profile request started", {
        userId: req.user?.id,
        ip: req.ip,
      });

      logger.info("User profile fetched successfully", {
        userId: req.user?.id,
        email: req.user?.email,
      });

      return res.status(statuscode.OK).json({
        status: true,
        message: "This is user profile",
        user: req.user,
      });
    } catch (error) {
      logger.error("Get user profile failed", {
        message: error.message,
        stack: error.stack,
        userId: req.user?.id,
        ip: req.ip,
      });

      return res.status(error.statusCode || statuscode.SERVER_ERROR).json({
        status: false,
        message: error.message,
      });
    }
  }

  async getAllUsers(req, res) {
    try {
      const { firstName, lastName, email } = req.query;

      logger.info("Get all users request started", {
        adminId: req.account?.id,
        firstName,
        lastName,
        email,
        ip: req.ip,
      });

      const page = Math.max(1, Number(req.query.page) || 1);
      const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 5));

      const skip = (page - 1) * limit;

      const query = {
        is_Deleted: { $ne: true },
        platformRole: "USER",
      };

      if (firstName) {
        query.firstName = { $regex: firstName, $options: "i" };
      }

      if (lastName) {
        query.lastName = { $regex: lastName, $options: "i" };
      }

      if (email) {
        query.email = { $regex: email, $options: "i" };
      }

      const cacheVersion = await getUserCacheVersion();

      const cacheKey = `User:list:v${cacheVersion}:${JSON.stringify({
        firstName,
        lastName,
        email,
        page,
        limit,
      })}`;

      console.log("CURRENT USER CACHE VERSION:", cacheVersion);
      console.log("USER CACHE KEY:", cacheKey);

      const cachedData = await getUserCache(cacheKey);

      if (cachedData) {
        logger.info("Users fetched successfully from Redis cache", {
          adminId: req.account?.id,
          count: cachedData.count,
          page,
          limit,
        });

        return res.status(statuscode.OK).json({
          status: true,
          source: "redis",
          ...cachedData,
        });
      }

      logger.info("Redis cache miss, fetching users from MongoDB", {
        adminId: req.account?.id,
        page,
        limit,
      });

      const pipeline = [
        {
          $match: query,
        },
        {
          $facet: {
            data: [
              {
                $sort: { createdAt: -1 },
              },
              {
                $skip: skip,
              },
              {
                $limit: limit,
              },
            ],
            total: [
              {
                $count: "totalUsers",
              },
            ],
          },
        },
      ];

      const result = await User.aggregate(pipeline);

      const userData = result[0].data;
      const totalUsers = result[0].total[0]?.totalUsers || 0;

      const responseData = {
        count: userData.length,
        totalUsers,
        currentPage: page,
        totalPages: Math.ceil(totalUsers / limit),
        data: userData,
      };

      await setUserCache(cacheKey, responseData, 300);

      logger.info("Users fetched successfully from MongoDB", {
        adminId: req.account?.id,
        count: userData.length,
        totalUsers,
        page,
        totalPages: responseData.totalPages,
      });

      return res.status(statuscode.OK).json({
        status: true,
        source: "mongodb",
        ...responseData,
      });
    } catch (error) {
      logger.error("Get all users failed", {
        message: error.message,
        stack: error.stack,
        adminId: req.account?.id,
        ip: req.ip,
      });

      return res.status(statuscode.SERVER_ERROR).json({
        status: false,
        message: error.message,
      });
    }
  }

  async resetPasswordLink(req, res) {
    try {
      const { email } = req.body;

      logger.info("Password reset link request started", {
        email,
        ip: req.ip,
      });

      if (!email) {
        return res.status(statuscode.BAD_REQUEST).json({
          status: false,
          message: "Please provide a valid email address",
        });
      }

      const normalizedEmail = email.toLowerCase().trim();

      // STEP 2: Find account in User model
      let account = await User.findOne({
        email: normalizedEmail,
        is_Deleted: false,
      });

      let accountType = "USER";

      // STEP 3: If not found, search OrganizationOwner
      if (!account) {
        account = await OrganizationOwner.findOne({
          email: normalizedEmail,
          is_Deleted: false,
        });

        accountType = "ORGANIZATION_OWNER";
      }

      // STEP 4: Check account exists
      if (!account) {
        return res.status(statuscode.NOT_FOUND).json({
          status: false,
          message: "Account not found",
        });
      }

      // STEP 5: Check account status
      if (account.isBlocked || !account.isActive) {
        return res.status(statuscode.FORBIDDEN).json({
          status: false,
          message: "Account is unavailable",
        });
      }

      // STEP 6: Create account-specific secret
      const accountId = account._id.toString();

      const secret = accountId + process.env.JWT_SECRET_KEY;

      // STEP 7: Generate reset token
      const tokenlink = jwt.sign(
        {
          accountId,
          accountType,
          purpose: "password-reset",
        },
        secret,
        {
          expiresIn: "20m",
        },
      );

      // STEP 8: Create reset URL
      const resetLink =
        `${process.env.FRONTEND_HOST}/reset-password/` +
        `${accountId}/${tokenlink}`;

      logger.info("Password reset token generated", {
        accountId,
        accountType,
        email: account.email,
      });

      // STEP 9: Send reset email
      const info = await transporter.sendMail({
        from: process.env.EMAIL_FROM,
        to: account.email,
        subject: "Password Reset Link",
        html: `
        <div>
          <h2>Password Reset</h2>

          <p>
            Hello ${account.firstName} ${account.lastName},
          </p>

          <p>You requested to reset your password.</p>

          <p>Click the button below to reset your password:</p>

          <a
            href="${resetLink}"
            style="
              display:inline-block;
              padding:12px 20px;
              background:#1976d2;
              color:white;
              text-decoration:none;
              border-radius:5px;
            "
          >
            Reset Password
          </a>

          <p>This link will expire in 20 minutes.</p>

          <p>If you did not request this, please ignore this email.</p>
        </div>
      `,
      });

      logger.info("Password reset email sent successfully", {
        accountId,
        accountType,
        email: account.email,
        messageId: info.messageId,
      });

      return res.status(statuscode.OK).json({
        status: true,
        message: "Password reset email sent. Please check your email.",
        accountType,
      });
    } catch (error) {
      logger.error("Password reset link request failed", {
        message: error.message,
        stack: error.stack,
        email: req.body?.email,
        ip: req.ip,
      });

      return res.status(statuscode.SERVER_ERROR).json({
        status: false,
        message: "Unable to send password reset email",
      });
    }
  }

  async resetPassword(req, res) {
    try {
      const { password, comformpassword } = req.body;
      const { id, token } = req.params;

      logger.info("Password reset process started", {
        accountId: id,
        ip: req.ip,
      });

      if (!id || !token) {
        return res.status(statuscode.BAD_REQUEST).json({
          status: false,
          message: "Account ID and reset token are required",
        });
      }

      if (!password || !comformpassword) {
        return res.status(statuscode.BAD_REQUEST).json({
          status: false,
          message: "Please provide password and confirm password",
        });
      }

      if (password !== comformpassword) {
        return res.status(statuscode.BAD_REQUEST).json({
          status: false,
          message: "Your password and confirm password do not match",
        });
      }

      let account;
      let accountType;

      account = await User.findById(id);

      if (account && !account.is_Deleted) {
        accountType = "USER";
      } else {
        account = await OrganizationOwner.findById(id);

        if (account && !account.is_Deleted) {
          accountType = "ORGANIZATION_OWNER";
        }
      }

      if (!account || account.is_Deleted) {
        return res.status(statuscode.NOT_FOUND).json({
          status: false,
          message: "Please provide a valid account",
        });
      }

      const secret = account._id.toString() + process.env.JWT_SECRET_KEY;

      const decoded = jwt.verify(token, secret);

      if (
        decoded.accountId !== account._id.toString() ||
        decoded.accountType !== accountType ||
        decoded.purpose !== "password-reset"
      ) {
        logger.warn("Password reset failed: Invalid reset token", {
          accountId: id,
          accountType,
        });

        return res.status(statuscode.UNAUTHORIZED).json({
          status: false,
          message: "Invalid reset token",
        });
      }

      const salt = await bcrypt.genSalt(10);

      const newHashPassword = await bcrypt.hash(password, salt);

      account.password = newHashPassword;
      account.passwordChangedAt = new Date();
      account.refreshToken = null;

      await account.save();
      if (accountType === "USER") {
        const newCacheVersion = await invalidateUserCache();

      console.log("USER CACHE VERSION UPDATED:", newCacheVersion);
      } else {
        const newCacheVersion = await invalidateOrganizationCache();

      console.log("USER CACHE VERSION UPDATED:", newCacheVersion);
      }

      logger.info("Password reset successful", {
        accountId: account._id,
        accountType,
        email: account.email,
      });

      // STEP 8: Success response
      return res.status(statuscode.OK).json({
        status: true,
        message: "Password updated successfully",
        accountType,
      });
    } catch (error) {
      logger.error("Password reset failed", {
        message: error.message,
        stack: error.stack,
        accountId: req.params?.id,
        ip: req.ip,
      });

      if (
        error.name === "TokenExpiredError" ||
        error.name === "JsonWebTokenError"
      ) {
        return res.status(statuscode.UNAUTHORIZED).json({
          status: false,
          message: "Invalid or expired reset link",
        });
      }

      return res.status(statuscode.SERVER_ERROR).json({
        status: false,
        message: "Password reset failed",
      });
    }
  }

  async updateprofile(req, res) {
    try {
      const { id } = req.params;
      const { firstName, lastName, phone } = req.body;

      logger.info("Profile update request started", {
        userId: id,
        ip: req.ip,
      });

      const profiledatabyid = await User.findOne({
        _id: id,
        is_Deleted: false,
      });

      if (!profiledatabyid) {
        logger.warn("Profile update failed: User not found", {
          userId: id,
        });

        return res.status(statuscode.NOT_FOUND).json({
          success: false,
          message: "User not found",
        });
      }

      if (
        phone !== undefined &&
        String(phone) !== String(profiledatabyid.phone)
      ) {
        const existingPhone = await User.findOne({
          phone: phone,
          is_Deleted: false,
          _id: { $ne: id },
        });

        if (existingPhone) {
          logger.warn("Profile update failed: Duplicate phone number", {
            userId: id,
          });

          return res.status(409).json({
            success: false,
            message: "This phone number already exists",
          });
        }
      }

      const updateData = {};

      if (firstName !== undefined) updateData.firstName = firstName;
      if (lastName !== undefined) updateData.lastName = lastName;
      if (phone !== undefined) updateData.phone = phone;

      if (req.file) {
        if (profiledatabyid.image?.public_id) {
          await cloudinary.uploader.destroy(profiledatabyid.image.public_id);
        }

        updateData.image = {
          url: req.file.path,
          public_id: req.file.filename,
        };
      }

      const profiledata = await User.findByIdAndUpdate(
        id,
        { $set: updateData },
        { new: true, runValidators: true },
      );

      const newCacheVersion = await invalidateUserCache();

      console.log("USER CACHE VERSION UPDATED:", newCacheVersion);

      logger.info("Profile updated successfully", {
        userId: id,
        email: profiledata.email,
        imageUpdated: !!req.file,
      });

      return res.status(statuscode.OK).json({
        success: true,
        message: "Profile updated successfully",
        data: profiledata,
      });
    } catch (error) {
      if (error.code === 11000) {
        logger.warn("Profile update failed: Duplicate phone number", {
          userId: req.params?.id,
        });

        return res.status(409).json({
          success: false,
          message: "This phone number already exists",
        });
      }

      logger.error("Profile update failed", {
        message: error.message,
        stack: error.stack,
        userId: req.params?.id,
        ip: req.ip,
      });

      return res.status(statuscode.SERVER_ERROR).json({
        success: false,
        message: error.message,
      });
    }
  }

  async changePassword(req, res) {
    try {
      const { currentPassword, newPassword } = req.body;
      const { id } = req.params;

      logger.info("Change password request started", {
        userId: id,
        ip: req.ip,
      });

      if (!currentPassword || !newPassword) {
        logger.warn("Change password failed: Required fields missing", {
          userId: id,
        });

        return res.status(400).json({
          success: false,
          message: "Current password and new password are required",
        });
      }

      const user = await User.findById(id).select("+password");

      if (!user) {
        logger.warn("Change password failed: User not found", {
          userId: id,
        });

        return res.status(404).json({
          success: false,
          message: "User not found",
        });
      }

      const isCorrect = await bcrypt.compare(currentPassword, user.password);

      if (!isCorrect) {
        logger.warn("Change password failed: Incorrect current password", {
          userId: id,
        });

        return res.status(400).json({
          success: false,
          message: "Current password is incorrect",
        });
      }

      if (currentPassword === newPassword) {
        logger.warn("Change password failed: Same password provided", {
          userId: id,
        });

        return res.status(400).json({
          success: false,
          message: "New password must be different from current password",
        });
      }

      user.password = await bcrypt.hash(newPassword, 10);
      user.passwordChangedAt = new Date();
      user.refreshToken = null;

      await user.save();

      const newCacheVersion = await invalidateUserCache();

      console.log("USER CACHE VERSION UPDATED:", newCacheVersion);

      logger.info("Password changed successfully", {
        userId: user._id,
        email: user.email,
      });

      return res.status(200).json({
        success: true,
        message: "Password changed successfully. Please login again.",
        data: {
          userId: user._id,
        },
      });
    } catch (error) {
      logger.error("Change password failed", {
        message: error.message,
        stack: error.stack,
        userId: req.params?.id,
        ip: req.ip,
      });

      return res.status(500).json({
        success: false,
        message: "Failed to change password",
        error: error.message,
      });
    }
  }

  async blockUser(req, res) {
    try {
      const { userId } = req.params;

      logger.info("Block user request started", {
        adminId: req.account?.id,
        targetUserId: userId,
        ip: req.ip,
      });

      const user = await User.findOneAndUpdate(
        {
          _id: userId,
          platformRole: "USER",
          is_Deleted: { $ne: true },
        },
        {
          $set: {
            isBlocked: true,
            refreshToken: null,
          },
        },
        { new: true },
      ).select("-password -refreshToken");

      if (!user) {
        logger.warn("Block user failed: User not found", {
          targetUserId: userId,
          adminId: req.account?.id,
        });

        return res.status(404).json({
          success: false,
          message: "User not found",
        });
      }

      const newCacheVersion = await invalidateUserCache();

      console.log("USER CACHE VERSION UPDATED:", newCacheVersion);

      if (!newCacheVersion) {
        logger.error("User blocked but Redis cache invalidation failed", {
          targetUserId: userId,
        });
      }

      logger.info("User blocked successfully", {
        adminId: req.account?.id,
        targetUserId: user._id,
        email: user.email,
        newCacheVersion,
      });

      return res.status(200).json({
        success: true,
        message: "User blocked successfully",
        cacheInvalidated: newCacheVersion,
        data: user,
        cacheDeleted: newCacheVersion,
      });
    } catch (error) {
      logger.error("Block user failed", {
        message: error.message,
        stack: error.stack,
        targetUserId: req.params?.userId,
        adminId: req.account?.id,
        ip: req.ip,
      });

      return res.status(500).json({
        success: false,
        message: "Internal server error",
      });
    }
  }

  async unblockUser(req, res) {
    try {
      const { userId } = req.params;

      logger.info("Unblock user request started", {
        adminId: req.user?.id,
        targetUserId: userId,
        ip: req.ip,
      });

      const user = await User.findOneAndUpdate(
        {
          _id: userId,
          platformRole: "USER",
          is_Deleted: false,
        },
        {
          $set: {
            isBlocked: false,
          },
        },
        { new: true },
      ).select("-password -refreshToken");

      if (!user) {
        logger.warn("Unblock user failed: User not found", {
          targetUserId: userId,
          adminId: req.user?.id,
        });

        return res.status(404).json({
          success: false,
          message: "User not found",
        });
      }

      const newCacheVersion = await invalidateUserCache();

      console.log("USER CACHE VERSION UPDATED:", newCacheVersion);

      if (!newCacheVersion) {
        logger.error("User blocked but Redis cache invalidation failed", {
          targetUserId: userId,
        });
      }

      logger.info("User unblocked successfully", {
        adminId: req.user?.id,
        targetUserId: user._id,
        email: user.email,
      });

      return res.status(200).json({
        success: true,
        message: "User unblocked successfully",
        data: user,
        cacheDeleted: newCacheVersion,
      });
    } catch (error) {
      logger.error("Unblock user failed", {
        message: error.message,
        stack: error.stack,
        targetUserId: req.params?.userId,
        adminId: req.user?.id,
        ip: req.ip,
      });

      return res.status(500).json({
        success: false,
        message: "Internal server error",
      });
    }
  }

  async updateUserStatus(req, res) {
    try {
      const { isActive } = req.body;
      const { userId } = req.params;

      logger.info("Update user status request started", {
        adminId: req.user?.id,
        targetUserId: userId,
        requestedStatus: isActive,
        ip: req.ip,
      });

      if (typeof isActive !== "boolean") {
        logger.warn("Update user status failed: Invalid status value", {
          targetUserId: userId,
          adminId: req.user?.id,
        });

        return res.status(400).json({
          success: false,
          message: "isActive must be a boolean",
        });
      }

      const user = await User.findOneAndUpdate(
        {
          _id: userId,
          platformRole: "USER",
          is_Deleted: false,
        },
        {
          $set: {
            isActive,
            ...(isActive === false ? { refreshToken: null } : {}),
          },
        },
        { new: true },
      ).select("-password -refreshToken");

      if (!user) {
        logger.warn("Update user status failed: User not found", {
          targetUserId: userId,
          adminId: req.user?.id,
        });

        return res.status(404).json({
          success: false,
          message: "User not found",
        });
      }

      const newCacheVersion = await invalidateUserCache();

      console.log("USER CACHE VERSION UPDATED:", newCacheVersion);

      logger.info("User status updated successfully", {
        adminId: req.user?.id,
        targetUserId: user._id,
        email: user.email,
        isActive: user.isActive,
      });

      return res.status(200).json({
        success: true,
        message: `User ${isActive ? "activated" : "deactivated"} successfully`,
        data: user,
      });
    } catch (error) {
      logger.error("Update user status failed", {
        message: error.message,
        stack: error.stack,
        targetUserId: req.params?.userId,
        adminId: req.user?.id,
        ip: req.ip,
      });

      return res.status(500).json({
        success: false,
        message: "Internal server error",
      });
    }
  }

  async deleteUser(req, res) {
    try {
      const { userId } = req.params;

      logger.info("Delete user request started", {
        adminId: req.user?.id,
        targetUserId: userId,
      });

      const user = await User.findOneAndUpdate(
        {
          _id: userId,
          platformRole: "USER",
          is_Deleted: false,
        },
        {
          $set: {
            is_Deleted: true,
            isActive: false,
            isBlocked: true,
            refreshToken: null,
          },
        },
        { new: true },
      ).select("-password -refreshToken");

      if (!user) {
        logger.warn("Delete user failed: User not found", {
          targetUserId: userId,
        });

        return res.status(404).json({
          success: false,
          message: "User not found",
        });
      }

      const newCacheVersion = await invalidateUserCache();

      console.log("USER CACHE VERSION UPDATED:", newCacheVersion);

      logger.info("User soft deleted successfully", {
        targetUserId: userId,
      });

      return res.status(200).json({
        success: true,
        message: "User deleted successfully",
      });
    } catch (error) {
      logger.error("Delete user controller failed", {
        message: error.message,
        stack: error.stack,
        targetUserId: req.params.userId,
      });

      return res.status(500).json({
        success: false,
        message: "Internal server error",
      });
    }
  }

  async retriveDeletedUser(req, res) {
    try {
      const { id } = req.params;

      logger.info("Restore deleted user request started", {
        adminId: req.user?.id,
        targetUserId: id,
      });

      const userdata = await User.findOneAndUpdate(
        {
          _id: id,
          platformRole: "USER",
          is_Deleted: true,
        },
        {
          $set: {
            is_Deleted: false,
            isActive: true,
            isBlocked: false,
          },
        },
        {
          new: true,
          runValidators: true,
        },
      ).select("-password -refreshToken");

      if (!userdata) {
        logger.warn("Restore user failed: Deleted user not found", {
          targetUserId: id,
        });

        return res.status(statuscode.NOT_FOUND).json({
          status: false,
          message: "Deleted user not found",
        });
      }

      const newCacheVersion = await invalidateUserCache();

      console.log("USER CACHE VERSION UPDATED:", newCacheVersion);

      logger.info("User restored successfully", {
        targetUserId: id,
      });

      return res.status(statuscode.OK).json({
        status: true,
        message: "User retrieved successfully",
      });
    } catch (error) {
      logger.error("Restore deleted user controller failed", {
        message: error.message,
        stack: error.stack,
        targetUserId: req.params.id,
      });

      return res.status(statuscode.SERVER_ERROR).json({
        status: false,
        message: "Internal server error",
      });
    }
  }

  async forceDeleteUser(req, res) {
    try {
      const { id } = req.params;

      logger.info("Force delete user request started", {
        adminId: req.user?.id,
        targetUserId: id,
      });

      const userdata = await User.findOneAndDelete({
        _id: id,
        platformRole: "USER",
      });

      if (!userdata) {
        logger.warn("Force delete failed: User not found", {
          targetUserId: id,
        });

        return res.status(statuscode.NOT_FOUND).json({
          status: false,
          message: "User not found",
        });
      }

      const newCacheVersion = await invalidateUserCache();

      console.log("USER CACHE VERSION UPDATED:", newCacheVersion);

      // Delete user's Cloudinary image
      if (userdata.image?.public_id) {
        try {
          const cloudinaryResult = await cloudinary.uploader.destroy(
            userdata.image.public_id,
          );

          logger.info("User profile image deleted from Cloudinary", {
            targetUserId: id,
            publicId: userdata.image.public_id,
            result: cloudinaryResult.result,
          });
        } catch (cloudinaryError) {
          logger.error("Cloudinary image deletion failed", {
            targetUserId: id,
            publicId: userdata.image.public_id,
            message: cloudinaryError.message,
          });
        }
      }

      logger.info("User permanently deleted successfully", {
        targetUserId: id,
        adminId: req.user?.id,
      });

      return res.status(statuscode.OK).json({
        status: true,
        message: "User permanently deleted successfully",
      });
    } catch (error) {
      logger.error("Force delete user controller failed", {
        message: error.message,
        stack: error.stack,
        targetUserId: req.params.id,
      });

      return res.status(statuscode.SERVER_ERROR).json({
        status: false,
        message: "Internal server error",
      });
    }
  }
}

module.exports = new AuthController();
