const ORGANIZATION_ROLES = require("../constants/organizationRoles");
const Organization = require("../model/organization.model");

const getOrganizationRolesService = async (organizationId) => {
  const organization = await Organization.findOne({
    _id: organizationId,
    isDeleted: false,
    status: "APPROVED",
  }).select("organizationType name");

  if (!organization) {
    return null;
  }

  const roles =
    ORGANIZATION_ROLES[organization.organizationType] || [];

  return {
    organizationId: organization._id,
    organizationName: organization.name,
    organizationType: organization.organizationType,
    roles,
  };
};

module.exports=getOrganizationRolesService