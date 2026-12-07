const logger = require("../../utils/logger");
const Organization = require("../../model/OrganizationModel")

const {
  createMembershipService,
  getMyMembershipsService,
  getOrganizationMembersService,
  reviewMembershipService,
  updateMembershipService,
  softDeleteMembershipService,
  restoreMembershipService,
  permanentDeleteMembershipService,
} = require("../../services/organizationMemberService");

class OrganizationMemberController {
  // Create membership request
  static async createMembership(req, res) {
    try {
      const { id, accountType, platformRole } = req.account;

      logger.info("Membership request started", {
        userId: id,
        accountType,
        platformRole,
        organizationId: req.body.organizationId,
      });

      if (
        accountType !== "USER" ||
        platformRole !== "USER"
      ) {
        return res.status(403).json({
          status: false,
          message: "Only normal users can request membership",
        });
      }

      const membership = await createMembershipService(
        id,
        req.body
      );

      logger.info("Membership request created successfully", {
        membershipId: membership._id,
        userId: id,
        organizationId: membership.organizationId,
        requestedRole: membership.requestedRole,
      });

      return res.status(201).json({
        status: true,
        message: "Membership request submitted successfully",
        data: membership,
      });
    } catch (error) {
      logger.error("Membership creation failed", {
        userId: req.account?.id,
        organizationId: req.body?.organizationId,
        error: error.message,
      });

      return res.status(error.statusCode || 500).json({
        status: false,
        message: error.message || "Failed to create membership",
      });
    }
  }

  // Get logged-in user's memberships
 static async getMyMemberships(req, res) {
  try {
    const { id, accountType, platformRole } = req.account;

    if (accountType !== "USER" || platformRole !== "USER") {
      return res.status(403).json({
        status: false,
        message: "Only normal users can access this resource",
      });
    }

    const { page, limit, status } = req.query;

    const memberships = await getMyMembershipsService(id, {
      page,
      limit,
      status,
    });

    logger.info("User memberships fetched", {
      userId: id,
      total: memberships.total,
    });

    return res.status(200).json({
      status: true,
      message: "Memberships fetched successfully",
      count: memberships.count,
      total: memberships.total,
      currentPage: memberships.currentPage,
      totalPages: memberships.totalPages,
      data: memberships.data,
    });
  } catch (error) {
    logger.error("Fetching user memberships failed", {
      userId: req.account?.id,
      error: error.message,
    });

    return res.status(500).json({
      status: false,
      message: "Failed to fetch memberships",
    });
  }
}

  // Get members and requests of an organization
  static async getOrganizationMembers(req, res) {
  try {
    const { organizationId } = req.params;
    const account = req.account;

    const members = await getOrganizationMembersService(
      organizationId,
      account,
      req.query
    );

    logger.info("Organization members fetched", {
      organizationId,
      requestedBy: account.id,
      accountType: account.accountType,
      platformRole: account.platformRole,
      total: members.length,
    });

    return res.status(200).json({
      status: true,
      message: "Organization members fetched successfully",
      total: members.length,
      data: members,
    });
  } catch (error) {
    logger.error("Fetching organization members failed", {
      organizationId: req.params?.organizationId,
      requestedBy: req.account?.id,
      accountType: req.account?.accountType,
      error: error.message,
      stack: error.stack,
    });

    return res.status(error.statusCode || 500).json({
      status: false,
      message: error.message || "Failed to fetch organization members",
    });
  }
}

  // Approve or reject membership
static async reviewMembership(req, res) {
  try {
    const account = req.account;
    const { membershipId } = req.params;

    logger.info("Membership review started", {
      membershipId,
      reviewedBy: account.id,
      accountType: account.accountType,
      platformRole: account.platformRole,
      requestedStatus: req.body.status,
    });

    const membership = await reviewMembershipService(
      membershipId,
      account,
      req.body
    );

    logger.info("Membership reviewed successfully", {
      membershipId: membership._id,
      reviewedBy: account.id,
      accountType: account.accountType,
      status: membership.status,
      role: membership.role,
      assignedBranchId: membership.assignedBranchId,
    });

    return res.status(200).json({
      status: true,
      message: `Membership ${membership.status.toLowerCase()} successfully`,
      data: membership,
    });
  } catch (error) {
    logger.error("Membership review failed", {
      membershipId: req.params?.membershipId,
      reviewedBy: req.account?.id,
      accountType: req.account?.accountType,
      error: error.message,
      stack: error.stack,
    });

    return res.status(error.statusCode || 500).json({
      status: false,
      message: error.message || "Failed to review membership",
    });
  }
}

  static async updateMembership(req, res) {
    try {
      const { organizationId, membershipId } = req.params;

      const membership = await updateMembershipService(
        organizationId,
        membershipId,
        req.account,
        req.body
      );

      logger.info("Membership updated", {
        organizationId,
        membershipId,
        updatedBy: req.account.id,
      });

      return res.status(200).json({
        status: true,
        message: "Membership updated successfully",
        data: membership,
      });

    } catch (error) {
      logger.error("Membership update failed", {
        organizationId: req.params.organizationId,
        membershipId: req.params.membershipId,
        error: error.message,
      });

      return res.status(error.statusCode || 500).json({
        status: false,
        message: error.message || "Failed to update membership",
      });
    }
  }


  // SOFT DELETE
  static async softDeleteMembership(req, res) {
    try {
      const { organizationId, membershipId } = req.params;

      await softDeleteMembershipService(
        organizationId,
        membershipId,
        req.account
      );

      logger.info("Membership soft deleted", {
        organizationId,
        membershipId,
        deletedBy: req.account.id,
      });

      return res.status(200).json({
        status: true,
        message: "Membership deleted successfully",
      });

    } catch (error) {
      logger.error("Membership soft delete failed", {
        organizationId: req.params.organizationId,
        membershipId: req.params.membershipId,
        error: error.message,
      });

      return res.status(error.statusCode || 500).json({
        status: false,
        message: error.message || "Failed to delete membership",
      });
    }
  }


  // RESTORE
  static async restoreMembership(req, res) {
    try {
      const { organizationId, membershipId } = req.params;

      const membership = await restoreMembershipService(
        organizationId,
        membershipId,
        req.account
      );

      logger.info("Membership restored", {
        organizationId,
        membershipId,
        restoredBy: req.account.id,
      });

      return res.status(200).json({
        status: true,
        message: "Membership restored successfully",
        data: membership,
      });

    } catch (error) {
      logger.error("Membership restore failed", {
        organizationId: req.params.organizationId,
        membershipId: req.params.membershipId,
        error: error.message,
      });

      return res.status(error.statusCode || 500).json({
        status: false,
        message: error.message || "Failed to restore membership",
      });
    }
  }


  // PERMANENT DELETE
  static async permanentDeleteMembership(req, res) {
    try {
      const { organizationId, membershipId } = req.params;

      await permanentDeleteMembershipService(
        organizationId,
        membershipId,
        req.account
      );

      logger.warn("Membership permanently deleted", {
        organizationId,
        membershipId,
        deletedBy: req.account.id,
      });

      return res.status(200).json({
        status: true,
        message: "Membership permanently deleted",
      });

    } catch (error) {
      logger.error("Membership permanent delete failed", {
        organizationId: req.params.organizationId,
        membershipId: req.params.membershipId,
        error: error.message,
      });

      return res.status(error.statusCode || 500).json({
        status: false,
        message: error.message || "Failed to permanently delete membership",
      });
    }
  }

  static async listPublicOrganizations(req, res) {
  try {
    const organizations = await Organization.find({
      status: "APPROVED",
      isDeleted: false,
    })
      .select("_id name organizationType logo address city")
      .sort({ name: 1 })
      .lean();

    return res.status(200).json({
      status: true,
      data: organizations,
    });
  } catch (error) {
    return res.status(500).json({
      status: false,
      message: error.message,
    });
  }
}
}

module.exports = OrganizationMemberController;