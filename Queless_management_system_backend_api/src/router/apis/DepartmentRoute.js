const express = require("express");
const router = express.Router();

const DepartmentController = require("../../controller/Apis/DepartmentController");
const AuthMiddleware = require("../../middleware/AuthMiddleware");

router.use(AuthMiddleware.verifyToken);

router.post(
  "/organizations/:organizationId/departments",
  DepartmentController.createDepartment
);

router.get(
  "/organizations/:organizationId/departments",
  DepartmentController.getAllDepartments
);

router.get(
  "/organizations/:organizationId/departments/:departmentId",
  DepartmentController.getDepartmentById
);

router.patch(
  "/organizations/:organizationId/departments/:departmentId",
  DepartmentController.updateDepartment
);

router.delete(
  "/organizations/:organizationId/departments/:departmentId",
  DepartmentController.softDeleteDepartment
);

router.get("/public/organizations/:organizationId/departments", AuthMiddleware.verifyToken, DepartmentController.listPublicDepartments);

module.exports = router;