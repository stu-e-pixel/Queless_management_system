const checkOrganizationAccess = require("./checkOrganizationAccess");

const OrganizationMember = require("../model/Membership");
const createError = require("../middleware/CreateError");

const checkOrganizationPermission = async (organizationId, account) => {
  const organization = await checkOrganizationAccess(
    organizationId,
    account
  );

  if (account.platformRole === "SUPER_ADMIN") {
    return {
      organization,
      role: "SUPER_ADMIN",
    };
  }

  if (account.accountType === "ORGANIZATION_OWNER") {
    return {
      organization,
      role: "ORGANIZATION_OWNER",
    };
  }

  if (account.accountType === "USER") {
    const adminMembership = await OrganizationMember.findOne({
      organizationId: organization._id,
      userId: account.id,
      role: { $in: ["OWNER", "ADMIN"] },
      status: "APPROVED",
      isDeleted: false,
    }).select("role");

    if (adminMembership) {
      return {
        organization,
        role: adminMembership.role,
      };
    }
  }

  throw createError(
    "You are not authorized to manage this organization",
    403
  );
};

module.exports = checkOrganizationPermission;