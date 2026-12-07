
const express = require("express");
const router = express.Router();

const BranchController = require("../../controller/Apis/branchController");

const AuthMiddleware = require("../../middleware/AuthMiddleware");
const roleMiddleware = require("../../middleware/RoleMiddleware");
const validate = require("../../Validation/index");

const {
  createBranchSchema,
  updateBranchSchema,
  branchIdSchema,
  organizationIdSchema,
} = require("../../Validation/branchValidation");

const auth = AuthMiddleware.verifyToken;

// Create Branch
router.post(
  "/create",
  auth,
  validate(createBranchSchema),
  BranchController.createBranch
);

// Get All Branches of an Organization
router.get(
  "/organization/:organizationId",
  auth,
  validate(organizationIdSchema, "params"),
  BranchController.getAllBranches
);

// Get Branch By ID
router.get(
  "/:id",
  auth,
  validate(branchIdSchema, "params"),
  BranchController.getBranchById
);

// Update Branch
router.put(
  "/:id",
  auth,
  validate(updateBranchSchema),
  BranchController.updateBranch
);

// Soft Delete Branch
router.delete(
  "/:id",
  auth,
  validate(branchIdSchema, "params"),
  BranchController.deleteBranch
);

// Restore Deleted Branch
router.patch(
  "/:id/restore",
  auth,
  roleMiddleware("SUPER_ADMIN"),
  validate(branchIdSchema, "params"),
  BranchController.retrieveDeletedBranch
);

// Permanent Delete Branch
router.delete(
  "/:id/force-delete",
  auth,
  roleMiddleware("SUPER_ADMIN"),
  validate(branchIdSchema, "params"),
  BranchController.forceDeleteBranch
);

router.get("/public/organization/:organizationId", AuthMiddleware.verifyToken, BranchController.listPublicBranches);

module.exports = router;
