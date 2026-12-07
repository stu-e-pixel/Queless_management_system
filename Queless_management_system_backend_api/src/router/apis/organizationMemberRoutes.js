const express = require("express");
const router = express.Router();

const AuthMiddleware = require("../../middleware/AuthMiddleware");
const roleMiddleware = require("../../middleware/RoleMiddleware");
const validate = require("../../Validation/index");

const OrganizationMemberController = require(
  "../../controller/Apis/organizationMemberController"
);

const {
  createMembershipSchema,
  organizationIdSchema,
  membershipIdSchema,
  reviewMembershipSchema,
  membershipQuerySchema,
  membershipParamsSchema,
  updateMembershipSchema,
} = require("../../Validation/organizationMemberValidation");


router.post(
  "/",
  AuthMiddleware.verifyToken,
  roleMiddleware("USER"),
  validate(createMembershipSchema, "body"),
  OrganizationMemberController.createMembership
);


router.get(
  "/my",
  AuthMiddleware.verifyToken,
  roleMiddleware("USER"),
  OrganizationMemberController.getMyMemberships
);

// organization.routes.js
router.get(
  "/public",
  AuthMiddleware.verifyToken,
  OrganizationMemberController.listPublicOrganizations
);


router.get(
  "/organization/:organizationId",
  AuthMiddleware.verifyToken,
  validate(organizationIdSchema, "params"),
  validate(membershipQuerySchema, "query"),
  OrganizationMemberController.getOrganizationMembers
);


router.patch(
  "/:membershipId/review",
  AuthMiddleware.verifyToken,
  validate(reviewMembershipSchema, "body"),
  OrganizationMemberController.reviewMembership
);

router.patch(
  "/:organizationId/members/:membershipId",
  AuthMiddleware.verifyToken,
  OrganizationMemberController.updateMembership
);

router.patch(
  "/:organizationId/members/:membershipId/restore",
  AuthMiddleware.verifyToken,
  validate(membershipParamsSchema, "params"),
  OrganizationMemberController.restoreMembership
);

router.delete(
  "/:organizationId/members/:membershipId",
  AuthMiddleware.verifyToken,
  validate(membershipParamsSchema, "params"),
  OrganizationMemberController.softDeleteMembership
);

router.delete(
  "/:organizationId/members/:membershipId/permanent",
  AuthMiddleware.verifyToken,
  validate(membershipParamsSchema, "params"),
  OrganizationMemberController.permanentDeleteMembership
);

module.exports = router;