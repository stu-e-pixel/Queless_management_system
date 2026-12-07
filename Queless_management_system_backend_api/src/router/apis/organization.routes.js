const express = require("express");
const router = express.Router();

const OrganizationController = require("../../controller/Apis/organization.controller");

const AuthMiddleware = require("../../middleware/AuthMiddleware");
const roleMiddleware = require("../../middleware/RoleMiddleware");
const validate = require("../../Validation/index");

const {
  organizationIdSchema,
  organizationQuerySchema,
  organizationStatusSchema,
} = require("../../Validation/organizationvalidation");

const upload = require('../../utils/multer');


router.post(
  "/create",
  upload.single("logo"),
  AuthMiddleware.verifyToken,
  roleMiddleware("ORGANIZATION_OWNER"),
  OrganizationController.createOrganization
);


router.get(
  "/my",
  AuthMiddleware.verifyToken,
  validate(organizationQuerySchema, "query"),
  OrganizationController.getMyOrganizations
);


router.get(
  "/:id",
  AuthMiddleware.verifyToken,
  validate(organizationIdSchema, "params"),
  OrganizationController.getOrganizationById
);


router.put(
  "/:id",
  upload.single('logo'),
  AuthMiddleware.verifyToken,
  roleMiddleware("ORGANIZATION_OWNER"),
  OrganizationController.updateOrganization
);


router.delete(
  "/:id",
  AuthMiddleware.verifyToken,
  roleMiddleware("ORGANIZATION_OWNER"),
  validate(organizationIdSchema, "params"),
  OrganizationController.deleteOrganization
);


router.get(
  "/admin/all",
  AuthMiddleware.verifyToken,
  roleMiddleware("SUPER_ADMIN","USER"),
  validate(organizationQuerySchema, "query"),
  OrganizationController.getAllOrganizations
);


router.patch(
  "/admin/:id/status",
  AuthMiddleware.verifyToken,
  roleMiddleware("SUPER_ADMIN"),
  validate(organizationStatusSchema, "body"),
  OrganizationController.updateOrganizationStatus
);


router.patch(
  "/admin/:id/restore",
  AuthMiddleware.verifyToken,
  roleMiddleware("SUPER_ADMIN"),
  OrganizationController.retriveDeletedOrganization
);


router.delete(
  "/admin/:id/force-delete",
  AuthMiddleware.verifyToken,
  roleMiddleware("SUPER_ADMIN"),
  OrganizationController.forceDeleteOrganization
);

router.get("/public", AuthMiddleware.verifyToken, OrganizationController.listPublicOrganizations);
router.get("/public/:id", AuthMiddleware.verifyToken, OrganizationController.getPublicOrganizationById);

module.exports = router;