const staffService = require("../../services/StaffService");
const logger = require("../../utils/logger");

class StaffController {
  static async createStaff(req, res) {
    try {
      const staff = await staffService.createStaffService(
        req.params.organizationId,
        req.body,
        req.account
      );

      return res.status(201).json({
        status: true,
        message: "Staff created successfully",
        data: staff,
      });
    } catch (error) {
      logger.error("Create staff failed", {
        organizationId: req.params.organizationId,
        accountId: req.account?.id,
        error: error.message,
      });

      return res.status(error.statusCode || 500).json({
        status: false,
        message: error.message || "Failed to create staff",
      });
    }
  }

  static async getAllStaff(req, res) {
    try {
      const result = await staffService.getAllStaffService(
        req.params.organizationId,
        req.account,
        req.query
      );

      return res.status(200).json({
        status: true,
        message: "Staff fetched successfully",
        ...result,
      });
    } catch (error) {
      logger.error("Get staff failed", {
        organizationId: req.params.organizationId,
        accountId: req.account?.id,
        error: error.message,
      });

      return res.status(error.statusCode || 500).json({
        status: false,
        message: error.message || "Failed to fetch staff",
      });
    }
  }

  static async updateStaff(req, res) {
    try {
      const staff = await staffService.updateStaffService(
        req.params.organizationId,
        req.params.staffId,
        req.body,
        req.account
      );

      return res.status(200).json({
        status: true,
        message: "Staff updated successfully",
        data: staff,
      });
    } catch (error) {
      logger.error("Update staff failed", {
        organizationId: req.params.organizationId,
        staffId: req.params.staffId,
        accountId: req.account?.id,
        error: error.message,
      });

      return res.status(error.statusCode || 500).json({
        status: false,
        message: error.message || "Failed to update staff",
      });
    }
  }

  static async softDeleteStaff(req, res) {
    try {
      await staffService.softDeleteStaffService(
        req.params.organizationId,
        req.params.staffId,
        req.account
      );

      return res.status(200).json({
        status: true,
        message: "Staff deleted successfully",
      });
    } catch (error) {
      logger.error("Delete staff failed", {
        organizationId: req.params.organizationId,
        staffId: req.params.staffId,
        accountId: req.account?.id,
        error: error.message,
      });

      return res.status(error.statusCode || 500).json({
        status: false,
        message: error.message || "Failed to delete staff",
      });
    }
  }
}

module.exports = StaffController;