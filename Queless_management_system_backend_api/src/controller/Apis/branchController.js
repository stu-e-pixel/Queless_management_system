
const BranchService = require("../../services/branchService");
const logger = require("../../utils/logger");
const Branch = require('../../model/BranchModel')

const isSuperAdmin = (req) =>
  req.account.platformRole === "SUPER_ADMIN";

const handleError = (res, error, action) => {
  logger.error(`${action} failed`, {
    message: error.message,
    stack: error.stack,
  });

  if (error.code === 11000) {
    return res.status(409).json({
      status: false,
      message: "Branch code already exists in this organization",
    });
  }

  return res.status(error.statusCode || 500).json({
    status: false,
    message: error.message || "Internal server error",
  });
};

class BranchController {
 
 static async createBranch(req, res) {
  try {
    logger.info("Create branch request started", {
      accountId: req.account.id,
      accountType: req.account.accountType,
      platformRole: req.account.platformRole,
    });

    const branch = await BranchService.createBranchService(
      req.body,
      req.account
    );

    logger.info("Branch created successfully", {
      branchId: branch._id,
      organizationId: branch.organizationId,
    });

    return res.status(201).json({
      status: true,
      message: "Branch created successfully",
      data: branch,
    });
  } catch (error) {
    return handleError(res, error, "Create branch");
  }
}

 
 
static async getAllBranches(req, res) {

   console.log("BRANCH CONTROLLER ACCOUNT:", {
  id: req.account.id,
  accountType: req.account.accountType,
  platformRole: req.account.platformRole,
});
  try {

   
    const { organizationId } = req.params;

    logger.info("Get all branches request started", {
      organizationId,
      accountId: req.account.id,
      accountType: req.account.accountType,
      platformRole: req.account.platformRole,
    });

    const branches = await BranchService.getAllBranchesService(
      organizationId,
      req.account,
      {
        page: req.query.page,
        limit: req.query.limit,
        search: req.query.search,
      }
    );

    return res.status(200).json({
      status: true,
      message: "Branches fetched successfully",
      ...branches,
    });
  } catch (error) {
    return handleError(res, error, "Get all branches");
  }
}



 static async getBranchById(req, res) {
  try {
    const { id } = req.params;

    logger.info("Get branch by ID request started", {
      branchId: id,
      accountId: req.account.id,
      accountType: req.account.accountType,
      platformRole: req.account.platformRole,
    });

    const branch = await BranchService.getBranchByIdService(
      id,
      req.account
    );

    if (!branch) {
      return res.status(404).json({
        status: false,
        message: "Branch not found",
      });
    }

    return res.status(200).json({
      status: true,
      message: "Branch fetched successfully",
      data: branch,
    });
  } catch (error) {
    return handleError(res, error, "Get branch by ID");
  }
}

  // Update Branch
  static async updateBranch(req, res) {
  try {
    const { id } = req.params;

    logger.info("Update branch request started", {
      branchId: id,
      accountId: req.account.id,
      accountType: req.account.accountType,
      platformRole: req.account.platformRole,
    });

    const branch = await BranchService.updateBranchService(
      id,
      req.account,
      req.body
    );

    if (!branch) {
      return res.status(404).json({
        status: false,
        message: "Branch not found",
      });
    }

    logger.info("Branch updated successfully", {
      branchId: branch._id,
    });

    return res.status(200).json({
      status: true,
      message: "Branch updated successfully",
      data: branch,
    });
  } catch (error) {
    return handleError(res, error, "Update branch");
  }
}

  // Soft Delete Branch
  static async deleteBranch(req, res) {
  try {
    const { id } = req.params;

    const branch = await BranchService.deleteBranchService(
      id,
      req.account
    );

    if (!branch) {
      return res.status(404).json({
        status: false,
        message: "Branch not found",
      });
    }

    logger.warn("Branch soft deleted", {
      branchId: branch._id,
      accountId: req.account.id,
      accountType: req.account.accountType,
    });

    return res.status(200).json({
      status: true,
      message: "Branch deleted successfully",
      data: branch,
    });
  } catch (error) {
    return handleError(res, error, "Delete branch");
  }
}

  // Retrieve Deleted Branch
  static async retrieveDeletedBranch(req, res) {
    try {
      const { id } = req.params;

      const branch = await BranchService.retrieveDeletedBranchService(
        id,
        req.account.id,
        isSuperAdmin(req)
      );

      if (!branch) {
        return res.status(404).json({
          status: false,
          message: "Deleted branch not found",
        });
      }

      logger.info("Branch restored successfully", {
        branchId: branch._id,
        userId: req.account.id,
      });

      return res.status(200).json({
        status: true,
        message: "Branch restored successfully",
        data: branch,
      });
    } catch (error) {
      return handleError(res, error, "Restore branch");
    }
  }

  // Permanent Delete Branch
  static async forceDeleteBranch(req, res) {
    try {
      const { id } = req.params;

      const branch = await BranchService.forceDeleteBranchService(
        id,
        req.account.id,
        isSuperAdmin(req)
      );

      if (!branch) {
        return res.status(404).json({
          status: false,
          message: "Deleted branch not found",
        });
      }

      logger.warn("Branch permanently deleted", {
        branchId: branch._id,
        userId: req.account.id,
      });

      return res.status(200).json({
        status: true,
        message: "Branch permanently deleted successfully",
      });
    } catch (error) {
      return handleError(res, error, "Force delete branch");
    }
  }

  // branch.controller.js
static async listPublicBranches(req, res) {
  const branches = await Branch.find({
    organizationId: req.params.organizationId,
    isDeleted: false,
    status: "ACTIVE",
  })
    .select("_id name branchCode address")
    .sort({ name: 1 })
    .lean();
  return res.status(200).json({ status: true, data: branches });
}
}

module.exports = BranchController;
