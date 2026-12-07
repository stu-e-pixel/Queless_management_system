const statuscode = require("../utils/statuscode");
const jwt = require("jsonwebtoken");
const User = require("../model/UserModel");
const OrganizationOwner = require("../model/organizationOwner");

class AuthMiddleware {
  static async verifyToken(req, res, next) {
    try {
      // ✅ 1. Read token: cookie first, then Authorization header
      let token = req.cookies?.accessToken;

      if (!token) {
        const authHeader = req.headers.authorization;
        if (authHeader?.startsWith("Bearer ")) {
          token = authHeader.slice(7);
        }
      }

      if (!token) {
        return res.status(statuscode.UNAUTHORIZED).json({
          status: false,
          message: "Authentication required",
        });
      }

      // ✅ 2. Basic sanity check (rejects "undefined", "null", non-JWT strings)
      if (
        token === "null" ||
        token === "undefined" ||
        token.split(".").length !== 3
      ) {
        return res.status(statuscode.UNAUTHORIZED).json({
          status: false,
          message: "Invalid access token format",
        });
      }

      // ✅ 3. Verify JWT
      const decoded = jwt.verify(token, process.env.JWT_ACCESS_SECRET);

      if (decoded.type !== "access") {
        return res.status(statuscode.UNAUTHORIZED).json({
          status: false,
          message: "Invalid access token",
        });
      }

      // ✅ 4. Resolve account
      let account;
      let accountType;

      if (decoded.accountType === "ORGANIZATION_OWNER") {
        accountType = "ORGANIZATION_OWNER";
        const accountId = decoded.userId;

        if (!accountId) {
          return res.status(statuscode.UNAUTHORIZED).json({
            status: false,
            message: "Invalid token payload",
          });
        }

        account = await OrganizationOwner.findOne({
          _id: accountId,
          is_Deleted: false,
        });

        if (!account) {
          return res.status(statuscode.UNAUTHORIZED).json({
            status: false,
            message: "Organization Owner account not found",
          });
        }

        if (
          account.platformRole !== "ORGANIZATION_OWNER" ||
          account.isBlocked ||
          !account.isActive ||
          !account.isEmailVerified ||
          account.approvalStatus !== "APPROVED"
        ) {
          return res.status(statuscode.UNAUTHORIZED).json({
            status: false,
            message: "Organization Owner account is unavailable",
          });
        }
      } else if (
        decoded.platformRole === "USER" ||
        decoded.platformRole === "SUPER_ADMIN"
      ) {
        accountType = "USER";
        const accountId = decoded.userId;

        if (!accountId) {
          return res.status(statuscode.UNAUTHORIZED).json({
            status: false,
            message: "Invalid token payload",
          });
        }

        account = await User.findOne({
          _id: accountId,
          is_Deleted: false,
          platformRole: decoded.platformRole,
        });

        if (
          !account ||
          account.isBlocked ||
          !account.isActive ||
          !account.isEmailVerified
        ) {
          return res.status(statuscode.UNAUTHORIZED).json({
            status: false,
            message: "User account is unavailable",
          });
        }
      } else {
        return res.status(statuscode.UNAUTHORIZED).json({
          status: false,
          message: "Invalid account payload",
        });
      }

      // ✅ 5. Attach account for downstream controllers
      req.account = {
        id: account._id,
        firstName: account.firstName,
        lastName: account.lastName,
        email: account.email,
        platformRole: account.platformRole,
        accountType,
      };

      next();
    } catch (error) {
      if (
        error.name === "JsonWebTokenError" ||
        error.name === "TokenExpiredError" ||
        error.name === "NotBeforeError"
      ) {
        return res.status(statuscode.UNAUTHORIZED).json({
          status: false,
          message:
            error.name === "TokenExpiredError"
              ? "Access token expired"
              : "Invalid or malformed access token",
        });
      }

      console.error("AUTH MIDDLEWARE CRASH:", error);
      return res.status(statuscode.SERVER_ERROR).json({
        status: false,
        message: "Authentication failed",
      });
    }
  }
}

module.exports = AuthMiddleware;