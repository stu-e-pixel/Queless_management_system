
const express = require("express");
const router = express.Router();

const OrganizationOwnerController = require("../../controller/Apis/organizationOwner.controller");

const AuthMiddleware = require("../../middleware/AuthMiddleware");
const RoleMiddleware = require("../../middleware/RoleMiddleware");
const upload = require("../../utils/multer");
const parseOrganizationOwnerFormData = require("../../middleware/parseOrganizationOwnerFormData");
const { registerOrganizationOwnerSchema,loginOrganizationOwnerSchema, updateOrganizationOwnerProfileSchema, getAllOrganizationOwnersSchema, changeOrganizationOwnerPasswordSchema, ownerIdParamSchema, updateOrganizationOwnerApprovalSchema, updateOrganizationOwnerBlockStatusSchema, updateOrganizationOwnerActiveStatusSchema, forgetPassword } = require("../../Validation/organizationOwner.validation");
const validate = require("../../Validation");


router.post(
  "/register",
  upload.fields([
    { name: "image", maxCount: 1 },
    { name: "identityDocument", maxCount: 1 },
  ]),
  parseOrganizationOwnerFormData,
  validate(registerOrganizationOwnerSchema),
  
  OrganizationOwnerController.registerOrganizationOwner
);

router.post("/verify-otp",OrganizationOwnerController.verify)


router.post(
  "/login",
  validate(loginOrganizationOwnerSchema),
  OrganizationOwnerController.loginOrganizationOwner
);



router.post(
  "/logout",
  AuthMiddleware.verifyToken,
  OrganizationOwnerController.logoutOrganizationOwner
);


router.get(
  "/profile",
  AuthMiddleware.verifyToken,
  OrganizationOwnerController.getOrganizationOwnerProfile
);


router.put(
  "/profile",
  upload.single("image"),
  parseOrganizationOwnerFormData,
  validate(updateOrganizationOwnerProfileSchema),
  AuthMiddleware.verifyToken,
  
  OrganizationOwnerController.updateOrganizationOwnerProfile
);


router.patch(
  "/change-password",
  validate(changeOrganizationOwnerPasswordSchema),
  AuthMiddleware.verifyToken,
  OrganizationOwnerController.changeOrganizationOwnerPassword
);


router.get(
  "/",
  validate(getAllOrganizationOwnersSchema),
  AuthMiddleware.verifyToken,
  RoleMiddleware("SUPER_ADMIN"),
  OrganizationOwnerController.getAllOrganizationOwners
);


router.get(
  "/:id",
  validate(ownerIdParamSchema),
  AuthMiddleware.verifyToken,
  RoleMiddleware("SUPER_ADMIN"),
  OrganizationOwnerController.getOrganizationOwnerById
);


router.patch(
  "/:id/approval",
  validate(updateOrganizationOwnerApprovalSchema),
  AuthMiddleware.verifyToken,
  RoleMiddleware("SUPER_ADMIN"),
  OrganizationOwnerController.updateOrganizationOwnerApproval
);


router.patch(
  "/:id/block",
  validate(updateOrganizationOwnerBlockStatusSchema),
  AuthMiddleware.verifyToken,
  RoleMiddleware("SUPER_ADMIN"),
  OrganizationOwnerController.updateOrganizationOwnerBlockStatus
);


router.patch(
  "/:id/active",
  validate(updateOrganizationOwnerActiveStatusSchema),
  AuthMiddleware.verifyToken,
  RoleMiddleware("SUPER_ADMIN"),
  OrganizationOwnerController.updateOrganizationOwnerActiveStatus
);


router.patch(
  "/:id/soft-delete",
  AuthMiddleware.verifyToken,
  RoleMiddleware("SUPER_ADMIN"),
  OrganizationOwnerController.softDeleteOrganizationOwner
);


router.patch(
  "/:id/restore",
  AuthMiddleware.verifyToken,
  RoleMiddleware("SUPER_ADMIN"),
  OrganizationOwnerController.restoreOrganizationOwner
);


router.delete(
  "/:id/force-delete",
  AuthMiddleware.verifyToken,
  RoleMiddleware("SUPER_ADMIN"),
  OrganizationOwnerController.forceDeleteOrganizationOwner
);

router.post(
  "/reset-password/link",
  validate(forgetPassword),
  OrganizationOwnerController.resetPasswordLink
);

router.post("/resetpassword/:id/:token", OrganizationOwnerController.resetPassword);

module.exports = router;
