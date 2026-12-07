const express = require("express");
const router = express.Router();

const StaffController = require("../../controller/Apis/StaffController");
const AuthMiddleware = require("../../middleware/AuthMiddleware");

router.post(
  "/organizations/:organizationId/staff",
  AuthMiddleware.verifyToken,
  StaffController.createStaff
);

router.get(
  "/organizations/:organizationId/staff",
  AuthMiddleware.verifyToken,
  StaffController.getAllStaff
);

router.patch(
  "/organizations/:organizationId/staff/:staffId",
  AuthMiddleware.verifyToken,
  StaffController.updateStaff
);

router.delete(
  "/organizations/:organizationId/staff/:staffId",
  AuthMiddleware.verifyToken,
  StaffController.softDeleteStaff
);

module.exports = router;