const organizationOwner = require("../../model/organizationOwner");
const OtpModel = require("../../model/otp");
const { deleteOrganizationCache } = require("../../redis/OrganizationCache");
const OrganizationOwnerService = require("../../services/organizationOwner.service");
const logger = require("../../utils/logger");
const SendEmailOtp = require("../../utils/SendEmailOtp");
const statuscode = require('../../utils/statuscode');
const jwt = require('jsonwebtoken');
const transporter = require('../../config/email.config');
const bcrypt = require('bcryptjs');
const { genarateRefreshToken, genarateAccessToken } = require("../../utils/genarateToken");


const registerOrganizationOwner = async (req, res) => {
  try {
    let address = req.body.address;

    if (typeof address === "string") {
      try {
        address = JSON.parse(address);
      } catch {
        return res.status(400).json({
          success: false,
          message: "Invalid address JSON format",
        });
      }
    }

    const imageFile = req.files?.image?.[0] || null;
    const identityDocumentFile = req.files?.identityDocument?.[0] || null;

    const owner =
      await OrganizationOwnerService.registerOrganizationOwnerService({
        ...req.body,
        address,
        imageFile,
        identityDocumentFile,
      });

    await SendEmailOtp(req, owner,"ORGANIZATION_OWNER");

    return res.status(201).json({
      success: true,
      message:
        "Registration successful. Please verify your email and wait for Super Admin approval.",
      data: owner,
    });
  } catch (error) {
    logger.error("Register owner controller error", {
      error: error.message,
    });

    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || "Internal server error",
    });
  }
};

const verify = async(req, res) =>{
    try {
      const { email, otp } = req.body;

      const existingUser = await organizationOwner.findOne({ email });

      if (!existingUser) {
        return res.status(statuscode.NOT_FOUND).json({
          status: false,
          message: "user not found",
        });
      }

      if (existingUser.isEmailVerified) {
        return res.status(statuscode.NOT_FOUND).json({
          status: false,
          message: "user already verified",
        });
      }

      console.log("VERIFY EMAIL:", email);
      console.log("VERIFY USER ID:", existingUser._id);
      console.log("VERIFY OTP:", otp);

      const allUserOtps = await OtpModel.find({
        userId: existingUser.id,
      });

      console.log("ALL OTPs FOR THIS USER:", allUserOtps);

      console.log("VERIFY API CALLED");

      const emailVerification = await OtpModel.findOne({
        userId: existingUser.id,
        otp: String(otp),
      });

      console.log("OTP SEARCH RESULT:", emailVerification);

      if (!emailVerification) {
        console.log("INVALID OTP - CALLING sendEmailOtp");
        if (!existingUser.isEmailVerified) {
          await SendEmailOtp(req, existingUser);
          console.log("sendEmailOtp FUNCTION COMPLETED");
          return res.status(statuscode.NOT_FOUND).json({
            status: false,
            message: "Otp is expire send new otp in your email",
          });
        }
      }

      const currentTime = Date.now();
      const expireTime =
        new Date(emailVerification.createdAt).getTime() + 15 * 60 * 1000;
      if (currentTime > expireTime) {
        console.log("EXPIRED OTP - CALLING sendEmailOtp");
        await SendEmailOtp(req, existingUser);
        console.log("sendEmailOtp FUNCTION COMPLETED");
        return res.status(statuscode.NOT_FOUND).json({
          status: false,
          message: "Otp is expire send new otp in your email",
        });
      }

      existingUser.isEmailVerified = true;
      await existingUser.save();
      await OtpModel.deleteMany({
        userId: existingUser.id,
      });

      await deleteOrganizationCache();

      return res.status(200).json({
        status: true,
        message: "Email verified successfully",
      });
    } catch (error) {
      logger.error("User registration failed", {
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

const loginOrganizationOwner = async (req, res) => {
  try {
    const result = await OrganizationOwnerService.loginOrganizationOwnerService(
      req.body,
    );

    return res.status(200).json({
      success: true,
      message: "Login successful",
      data: {
        owner: result.owner,
        accessToken: result.accessToken,
        refreshToken: result.refreshToken,
      },
    });
  } catch (error) {
    logger.error("Owner login controller error", {
      error: error.message,
    });

    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || "Internal server error",
    });
  }
};

const logoutOrganizationOwner = async (req, res) => {
  try {
    await OrganizationOwnerService.logoutOrganizationOwnerService(req.user.id);

    res.clearCookie("accessToken", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
    });

    res.clearCookie("refreshToken", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
    });

    return res.status(200).json({
      success: true,
      message: "Logout successful",
    });
  } catch (error) {
    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.message,
    });
  }
};

const getOrganizationOwnerProfile = async (req, res) => {
  try {
    const owner =
      await OrganizationOwnerService.getOrganizationOwnerProfileService(
        req.user.id,
      );

    return res.status(200).json({
      success: true,
      message: "Owner profile fetched successfully",
      data: owner,
    });
  } catch (error) {
    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.message,
    });
  }
};

const updateOrganizationOwnerProfile = async (req, res) => {
  try {
    let address = req.body.address;

    if (typeof address === "string") {
      try {
        address = JSON.parse(address);
      } catch {
        return res.status(400).json({
          success: false,
          message: "Invalid address JSON format",
        });
      }
    }

    const imageFile = req.file || req.files?.image?.[0] || null;

    const owner =
      await OrganizationOwnerService.updateOrganizationOwnerProfileService(
        req.user.id,
        {
          ...req.body,
          address,
          imageFile,
        },
      );

    return res.status(200).json({
      success: true,
      message: "Profile updated successfully",
      data: owner,
    });
  } catch (error) {
    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.message,
    });
  }
};

const changeOrganizationOwnerPassword = async (req, res) => {
  try {
    await OrganizationOwnerService.changeOrganizationOwnerPasswordService(
      req.user.id,
      req.body,
    );

    return res.status(200).json({
      success: true,
      message: "Password changed successfully. Please login again.",
    });
  } catch (error) {
    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.message,
    });
  }
};

const  resetPasswordLink = async(req, res) =>{
  try {
    const { email } = req.body;

    logger.info("Password reset link request started", {
      email,
      ip: req.ip,
    });

    if (!email) {
      logger.warn("Password reset failed: Email not provided", {
        ip: req.ip,
      });

      return res.status(statuscode.BAD_REQUEST).json({
        status: false,
        message: "Please provide a valid email address",
      });
    }

    const user = await organizationOwner.findOne({
      email,
      is_Deleted: false,
    });

    if (!user) {
      logger.warn("Password reset failed: User not found", {
        email,
      });

      return res.status(statuscode.NOT_FOUND).json({
        status: false,
        message: "User is not found",
      });
    }

    const secret = user._id + process.env.JWT_SECRET_KEY;

    const tokenlink = jwt.sign(
      { userId: user._id },
      secret,
      { expiresIn: "20m" }
    );

    const resetLink = `${process.env.FRONTEND_HOST}/reset-password/${user._id}/${tokenlink}`;

    logger.info("Password reset token generated successfully", {
      userId: user._id,
      email: user.email,
    });

    const info = await transporter.sendMail({
      from: process.env.EMAIL_FROM,
      to: user.email,
      subject: "Password Reset Link",
      html: `
        <div>
          <h2>Password Reset</h2>
          <p>Hello ${user.firstName} ${user.lastName},</p>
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
        </div>
      `,
    });

    logger.info("Password reset email sent successfully", {
      userId: user._id,
      email: user.email,
      messageId: info.messageId,
      response: info.response,
    });

    return res.status(statuscode.OK).json({
      status: true,
      message: "Password reset email sent. Please check your email.",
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
      message: error.message,
    });
  }
}

const  resetPassword =async(req, res) =>{
  try {
    const { password, comformpassword } = req.body;
    const { id, token } = req.params;

    logger.info("Password reset process started", {
      userId: id,
      ip: req.ip,
    });

    const user = await organizationOwner.findById(id);

    if (!user || user.is_Deleted) {
      logger.warn("Password reset failed: User not found", {
        userId: id,
      });

      return res.status(statuscode.NOT_FOUND).json({
        status: false,
        message: "Please provide a valid user",
      });
    }

    if (!password || !comformpassword) {
      logger.warn("Password reset failed: Password fields missing", {
        userId: id,
      });

      return res.status(statuscode.BAD_REQUEST).json({
        status: false,
        message: "Please provide password and confirm password",
      });
    }

    if (password !== comformpassword) {
      logger.warn("Password reset failed: Passwords do not match", {
        userId: id,
      });

      return res.status(statuscode.BAD_REQUEST).json({
        status: false,
        message: "Your password and confirm password do not match",
      });
    }

    // Verify reset token
    const secret = user._id + process.env.JWT_SECRET_KEY;

    const decoded = jwt.verify(token, secret);

    if (decoded.userId !== user._id.toString()) {
      logger.warn("Password reset failed: Invalid reset token", {
        userId: id,
      });

      return res.status(statuscode.UNAUTHORIZED).json({
        status: false,
        message: "Invalid reset token",
      });
    }

    const salt = await bcrypt.genSalt(10);
    const newHashPassword = await bcrypt.hash(password, salt);

    const data = await organizationOwner.findByIdAndUpdate(
      user._id,
      {
        $set: {
          password: newHashPassword,
          passwordChangedAt: new Date(),
          refreshToken: null,
        },
      },
      { new: true }
    );

    if (!data) {
      logger.error("Password reset failed: Database update unsuccessful", {
        userId: id,
      });

      return res.status(statuscode.NOT_FOUND).json({
        status: false,
        message: "Password is not updated",
      });
    }

    await deleteOrganizationCache();

    logger.info("Password reset successful", {
      userId: user._id,
      email: user.email,
    });

    return res.status(statuscode.OK).json({
      status: true,
      message: "Password updated successfully",
    });

  } catch (error) {
    logger.error("Password reset failed", {
      message: error.message,
      stack: error.stack,
      userId: req.params?.id,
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
      message: error.message,
    });
  }
}


const getAllOrganizationOwners = async (req, res) => {
  try {
    const result =
      await OrganizationOwnerService.getAllOrganizationOwnersService(req.query);

    return res.status(200).json({
      success: true,
      message: "Organization owners fetched successfully",
      source:result.source,
      data: result.owners,
      pagination: result.pagination,
    });
  } catch (error) {
    logger.error("Get all owners controller error", {
      error: error.message,
    });

    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.message,
    });
  }
};

const getOrganizationOwnerById = async (req, res) => {
  try {
    const owner =
      await OrganizationOwnerService.getOrganizationOwnerByIdService(
        req.params.id,
      );

    return res.status(200).json({
      success: true,
      message: "Organization owner fetched successfully",
      data: owner,
    });
  } catch (error) {
    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.message,
    });
  }
};

const updateOrganizationOwnerApproval = async (req, res) => {
  try {
    const owner =
      await OrganizationOwnerService.updateOrganizationOwnerApprovalService(
        req.params.id,
        req.account.id,
        req.body,
      );

    return res.status(200).json({
      success: true,
      message: `Organization owner ${req.body.approvalStatus.toLowerCase()} successfully`,
      data: owner,
    });
  } catch (error) {
    logger.error("Owner approval controller error", {
      error: error.message,
    });

    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.message,
    });
  }
};

const updateOrganizationOwnerBlockStatus = async (req, res) => {
  try {
    const { isBlocked } = req.body;

    if (typeof isBlocked !== "boolean") {
      return res.status(400).json({
        success: false,
        message: "isBlocked must be a boolean",
      });
    }

    const owner =
      await OrganizationOwnerService.updateOrganizationOwnerBlockStatusService(
        req.params.id,
        isBlocked,
      );

    return res.status(200).json({
      success: true,
      message: isBlocked
        ? "Organization owner blocked successfully"
        : "Organization owner unblocked successfully",
      data: owner,
    });
  } catch (error) {
    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.message,
    });
  }
};

const updateOrganizationOwnerActiveStatus = async (req, res) => {
  try {
    const { isActive } = req.body;

    if (typeof isActive !== "boolean") {
      return res.status(400).json({
        success: false,
        message: "isActive must be a boolean",
      });
    }

    const owner =
      await OrganizationOwnerService.updateOrganizationOwnerActiveStatusService(
        req.params.id,
        isActive,
      );

    return res.status(200).json({
      success: true,
      message: isActive
        ? "Organization owner activated successfully"
        : "Organization owner deactivated successfully",
      data: owner,
    });
  } catch (error) {
    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.message,
    });
  }
};

const softDeleteOrganizationOwner = async (req, res) => {
  try {
    await OrganizationOwnerService.softDeleteOrganizationOwnerService(
      req.params.id,
    );

    return res.status(200).json({
      success: true,
      message: "Organization owner deleted successfully",
    });
  } catch (error) {
    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.message,
    });
  }
};

const restoreOrganizationOwner = async (req, res) => {
  try {
    const owner =
      await OrganizationOwnerService.restoreOrganizationOwnerService(
        req.params.id,
      );

    return res.status(200).json({
      success: true,
      message: "Organization owner restored successfully",
      data: owner,
    });
  } catch (error) {
    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.message,
    });
  }
};

const forceDeleteOrganizationOwner = async (req, res) => {
  try {
    await OrganizationOwnerService.forceDeleteOrganizationOwnerService(
      req.params.id,
    );

    return res.status(200).json({
      success: true,
      message: "Organization owner permanently deleted",
    });
  } catch (error) {
    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.message,
    });
  }
};

module.exports = {
  registerOrganizationOwner,
  loginOrganizationOwner,
  logoutOrganizationOwner,
  getOrganizationOwnerProfile,
  updateOrganizationOwnerProfile,
  changeOrganizationOwnerPassword,
  getAllOrganizationOwners,
  getOrganizationOwnerById,
  updateOrganizationOwnerApproval,
  updateOrganizationOwnerBlockStatus,
  updateOrganizationOwnerActiveStatus,
  softDeleteOrganizationOwner,
  restoreOrganizationOwner,
  forceDeleteOrganizationOwner,
  verify,
  resetPasswordLink,
  resetPassword,

};
