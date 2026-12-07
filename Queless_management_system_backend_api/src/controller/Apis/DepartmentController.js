const logger = require("../../utils/logger");

const {
  createDepartmentService,
  getAllDepartmentsService,
  getDepartmentByIdService,
  updateDepartmentService,
  softDeleteDepartmentService,
} = require("../../services/department.Service");
const Department = require('../../model/DepartmentModel')

class DepartmentController {
  static async createDepartment(req, res) {
    try {
      const { organizationId } = req.params;

      const department = await createDepartmentService(
        organizationId,
        req.account,
        req.body
      );

      return res.status(201).json({
        status: true,
        message: "Department created successfully",
        data: department,
      });
    } catch (error) {
      logger.error("Create department failed", {
        organizationId: req.params.organizationId,
        accountId: req.account?.id,
        error: error.message,
      });

      return res.status(error.statusCode || 500).json({
        status: false,
        message: error.message || "Failed to create department",
      });
    }
  }

  static async getAllDepartments(req, res) {
    try {
      const { organizationId } = req.params;

      const result = await getAllDepartmentsService(
        organizationId,
        req.account,
        req.query
      );

      return res.status(200).json({
        status: true,
        message: "Departments fetched successfully",
        ...result,
      });
    } catch (error) {
      logger.error("Get departments failed", {
        organizationId: req.params.organizationId,
        accountId: req.account?.id,
        error: error.message,
      });

      return res.status(error.statusCode || 500).json({
        status: false,
        message: error.message || "Failed to fetch departments",
      });
    }
  }

  static async getDepartmentById(req, res) {
    try {
      const { organizationId, departmentId } = req.params;

      const department = await getDepartmentByIdService(
        organizationId,
        departmentId,
        req.account
      );

      return res.status(200).json({
        status: true,
        message: "Department fetched successfully",
        data: department,
      });
    } catch (error) {
      logger.error("Get department by ID failed", {
        organizationId: req.params.organizationId,
        departmentId: req.params.departmentId,
        accountId: req.account?.id,
        error: error.message,
      });

      return res.status(error.statusCode || 500).json({
        status: false,
        message: error.message || "Failed to fetch department",
      });
    }
  }

  static async updateDepartment(req, res) {
    try {
      const { organizationId, departmentId } = req.params;

      const department = await updateDepartmentService(
        organizationId,
        departmentId,
        req.account,
        req.body
      );

      return res.status(200).json({
        status: true,
        message: "Department updated successfully",
        data: department,
      });
    } catch (error) {
      logger.error("Update department failed", {
        organizationId: req.params.organizationId,
        departmentId: req.params.departmentId,
        accountId: req.account?.id,
        error: error.message,
      });

      return res.status(error.statusCode || 500).json({
        status: false,
        message: error.message || "Failed to update department",
      });
    }
  }

  static async softDeleteDepartment(req, res) {
    try {
      const { organizationId, departmentId } = req.params;

      await softDeleteDepartmentService(
        organizationId,
        departmentId,
        req.account
      );

      return res.status(200).json({
        status: true,
        message: "Department deleted successfully",
      });
    } catch (error) {
      logger.error("Soft delete department failed", {
        organizationId: req.params.organizationId,
        departmentId: req.params.departmentId,
        accountId: req.account?.id,
        error: error.message,
      });

      return res.status(error.statusCode || 500).json({
        status: false,
        message: error.message || "Failed to delete department",
      });
    }
  }

  // department.controller.js
static async listPublicDepartments(req, res) {
  const departments = await Department.find({
    organizationId: req.params.organizationId,
    isDeleted: false,
    isActive: true,
  })
    .select("_id name departmentCode branchId")
    .sort({ name: 1 })
    .lean();
  return res.status(200).json({ status: true, data: departments });
}
}

module.exports = DepartmentController;