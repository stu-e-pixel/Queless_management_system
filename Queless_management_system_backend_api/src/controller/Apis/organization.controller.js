const Organization = require("../../model/OrganizationModel");
const logger = require("../../utils/logger");
const OrganizationService = require('../../services/organization.service');
const { deleteOrganizationCache, invalidateOrganizationsCache } = require("../../redis/OrganizationCache");

const OrganizationController = {

  
  async createOrganization(req, res) {
    try {
      logger.info("Create organization request started", {
        userId: req.account?.id,
        ip: req.ip,
      });

      const organizationData = {
        ...req.body,
      };

      
      if (req.file) {
        organizationData.logo = req.file.path;
        organizationData.public_id = req.file.filename;
      }

      const organization =
        await OrganizationService.createOrganizationService(
          organizationData,
          req.account.id
        );

      logger.info("Organization created successfully", {
        organizationId: organization._id,
        userId: req.account.id,
      });

      return res.status(201).json({
        status: true,
        message: "Organization created successfully. Waiting for admin approval.",
        data: organization,
      });

    } catch (error) {
      logger.error("Create organization failed", {
        message: error.message,
        stack: error.stack,
        userId: req.account?.id,
      });

      if (error.code === 11000) {
        return res.status(409).json({
          status: false,
          message: "Organization email, phone or registration number already exists",
        });
      }

      return res.status(500).json({
        status: false,
        message: "Internal server error",
      });
    }
  },

  
  async getMyOrganizations(req, res) {
    try {
      logger.info("Get my organizations request started", {
        userId: req.account?.id,
      });

      const page = Number(req.query.page) || 1;
      const limit = Number(req.query.limit) || 10;

      const result =
        await OrganizationService.getMyOrganizationsService(
          req.account.id,
          {
            page,
            limit,
            status: req.query.status,
          }
        );

      logger.info("My organizations fetched successfully", {
        userId: req.account.id,
        count: result.count,
        total: result.total,
      });

      return res.status(200).json({
        status: true,
        message: "Organizations fetched successfully",
        ...result,
      });

    } catch (error) {
      logger.error("Get my organizations failed", {
        message: error.message,
        stack: error.stack,
        userId: req.account?.id,
      });

      return res.status(500).json({
        status: false,
        message: "Internal server error",
      });
    }
  },

  
  async getAllOrganizations(req, res) {
    try {
      logger.info("Get all organizations request started", {
        adminId: req.user?.id,
        ip: req.ip,
      });

      const page = Number(req.query.page) || 1;
      const limit = Number(req.query.limit) || 10;

      const result =
        await OrganizationService.getAllOrganizationsService({
          page,
          limit,
          status: req.query.status,
          organizationType: req.query.organizationType,
          search: req.query.search,
        });

      logger.info("All organizations fetched successfully", {
        adminId: req.user?.id,
        count: result.count,
        total: result.total,
        page,
      });

      return res.status(200).json({
        status: true,
        message: "Organizations fetched successfully",
        ...result,
      });

    } catch (error) {
      logger.error("Get all organizations failed", {
        message: error.message,
        stack: error.stack,
        adminId: req.user?.id,
      });

      return res.status(500).json({
        status: false,
        message: "Internal server error",
      });
    }
  },

  
  async getOrganizationById(req, res) {
    try {
      const { id } = req.params;

      const isAdmin = req.account.platformRole === "SUPER_ADMIN";

      logger.info("Get organization by ID request started", {
        organizationId: id,
        userId: req.account.id,
      });

      const organization =
        await OrganizationService.getOrganizationByIdService(
          id,
          req.account.id,
          isAdmin
        );

      if (!organization) {
        logger.warn("Organization not found or access denied", {
          organizationId: id,
          userId: req.user.id,
        });

        return res.status(404).json({
          status: false,
          message: "Organization not found",
        });
      }

      logger.info("Organization fetched successfully", {
        organizationId: id,
      });

      return res.status(200).json({
        status: true,
        message: "Organization fetched successfully",
        data: organization,
      });

    } catch (error) {
      logger.error("Get organization by ID failed", {
        message: error.message,
        stack: error.stack,
        organizationId: req.params.id,
      });

      return res.status(500).json({
        status: false,
        message: "Internal server error",
      });
    }
  },

  
  async updateOrganization(req, res) {
    try {
      const { id } = req.params;

      logger.info("Update organization request started", {
        organizationId: id,
        userId: req.account.id,
      });

      const organizationData = {
        ...req.body,
      };

      if (req.file) {
        organizationData.logo = req.file.path;
        organizationData.public_id = req.file.filename;
      }

      const organization =
        await OrganizationService.updateOrganizationService(
          id,
          req.account.id,
          organizationData
        );

      if (!organization) {
        logger.warn("Update organization failed: Organization not found", {
          organizationId: id,
          userId: req.account.id,
        });

        return res.status(404).json({
          status: false,
          message: "Organization not found",
        });
      }

      logger.info("Organization updated successfully", {
        organizationId: id,
        userId: req.account.id,
      });

      return res.status(200).json({
        status: true,
        message: "Organization updated successfully. Waiting for admin approval.",
        data: organization,
      });

    } catch (error) {
      logger.error("Update organization failed", {
        message: error.message,
        stack: error.stack,
        organizationId: req.params.id,
      });

      if (error.code === 11000) {
        return res.status(409).json({
          status: false,
          message: "Email, phone or registration number already exists",
        });
      }

      if (error.statusCode) {
        return res.status(error.statusCode).json({
          status: false,
          message: error.message,
        });
      }

      return res.status(500).json({
        status: false,
        message: "Internal server error",
      });
    }
  },

  
  async deleteOrganization(req, res) {
    try {
      const { id } = req.params;

      logger.info("Delete organization request started", {
        organizationId: id,
        userId: req.account.id,
      });

      const organization =
        await OrganizationService.deleteOrganizationService(
          id,
          req.account.id
        );
        

      if (!organization) {
        logger.warn("Delete organization failed: Organization not found", {
          organizationId: id,
          userId: req.account.id,
        });

        return res.status(404).json({
          status: false,
          message: "Organization not found",
        });
      }

      const newCacheVersion = await invalidateOrganizationsCache();

      console.log("USER CACHE VERSION UPDATED:", newCacheVersion);

      logger.info("Organization soft deleted successfully", {
        organizationId: id,
        userId: req.account.id,
      });

      return res.status(200).json({
        status: true,
        message: "Organization deleted successfully",
      });

    } catch (error) {
      logger.error("Delete organization failed", {
        message: error.message,
        stack: error.stack,
        organizationId: req.params.id,
      });

      return res.status(500).json({
        status: false,
        message: "Internal server error",
      });
    }
  },


async retriveDeletedOrganization(req, res) {
  try {
    const { id } = req.params;

    logger.info("Restore deleted organization request started", {
      organizationId: id,
      adminId: req.account.id,
    });

    const organization =
      await OrganizationService.retriveDeletedOrganizationService(id);

    if (!organization) {
      logger.warn("Restore organization failed: Organization not found", {
        organizationId: id,
        adminId: req.account.id,
      });

      return res.status(404).json({
        status: false,
        message: "Deleted organization not found",
      });
    }

    logger.info("Organization restored successfully", {
      organizationId: id,
      adminId: req.account.id,
    });

    return res.status(200).json({
      status: true,
      message: "Organization restored successfully. Waiting for admin approval.",
      data: organization,
    });

  } catch (error) {
    logger.error("Restore deleted organization controller failed", {
      organizationId: req.params.id,
      message: error.message,
      stack: error.stack,
    });

    return res.status(
      error.statusCode || 500
    ).json({
      status: false,
      message: error.message || "Internal server error",
    });
  }
},


async forceDeleteOrganization(req, res) {
  try {
    const { id } = req.params;

    logger.info("Force delete organization request started", {
      organizationId: id,
      adminId: req.account.id,
    });

    const organization =
      await OrganizationService.forceDeleteOrganizationService(id);

    if (!organization) {
      logger.warn("Force delete failed: Deleted organization not found", {
        organizationId: id,
        adminId: req.account.id,
      });

      return res.status(404).json({
        status: false,
        message: "Deleted organization not found",
      });
    }

    logger.info("Organization permanently deleted successfully", {
      organizationId: id,
      adminId: req.account.id,
    });

    return res.status(200).json({
      status: true,
      message: "Organization permanently deleted successfully",
    });

  } catch (error) {
    logger.error("Force delete organization controller failed", {
      organizationId: req.params.id,
      message: error.message,
      stack: error.stack,
    });

    return res.status(
      error.statusCode || 500
    ).json({
      status: false,
      message: error.message || "Internal server error",
    });
  }
},


  
  async updateOrganizationStatus(req, res) {
    try {
      const { id } = req.params;
      const { status } = req.body;

      logger.info("Update organization status request started", {
        organizationId: id,
        adminId: req.account.id,
        status,
      });

      const organization =
        await OrganizationService.updateOrganizationStatusService(
          id,
          req.account.id,
          status
        );

      if (!organization) {
        logger.warn("Organization status update failed: Not found", {
          organizationId: id,
          adminId: req.account.id,
        });

        return res.status(404).json({
          status: false,
          message: "Organization not found",
        });
      }

      const newCacheVersion = await invalidateOrganizationsCache();
      
            console.log("USER CACHE VERSION UPDATED:", newCacheVersion);

      logger.info("Organization status updated successfully", {
        organizationId: id,
        adminId: req.account.id,
        status,
      });

      return res.status(200).json({
        status: true,
        message: `Organization ${status.toLowerCase()} successfully`,
        data: organization,
      });

    } catch (error) {
      logger.error("Update organization status failed", {
        message: error.message,
        stack: error.stack,
        organizationId: req.params.id,
      });

      return res.status(500).json({
        status: false,
        message: "Internal server error",
      });
    }
  },

  // organization.controller.js
async listPublicOrganizations(req, res) {
  const orgs = await Organization.find({
    status: "APPROVED",
    isDeleted: false,
  })
    .select("_id name organizationType logo address slug email phone registrationNumber")
    .sort({ name: 1 })
    .lean();
  return res.status(200).json({ status: true, data: orgs });
},

async getPublicOrganizationById(req, res) {
  const org = await Organization.findOne({
    _id: req.params.id,
    isDeleted: false,
  })
    .select("_id name organizationType logo address slug email phone registrationNumber")
    .lean();
  if (!org) return res.status(404).json({ status: false, message: "Organization not found" });
  return res.status(200).json({ status: true, data: org });
},
};

module.exports = OrganizationController;