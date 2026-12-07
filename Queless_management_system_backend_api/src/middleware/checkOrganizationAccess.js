const OrganizationModel = require("../model/OrganizationModel");
const OrganizationMember = require("../model/Membership")

const checkOrganizationAccess = async (organizationId, account) => {
  const organization = await OrganizationModel.findOne({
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
  if (account.platformRole === "SUPER_ADMIN") {
    return organization;
  }

 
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

module.exports=checkOrganizationAccess