const logger = require("../../utils/logger");

const {
  createServiceCatalogueService,
  getAllServiceCatalogueService,
  getServiceCatalogueByIdService,
  updateServiceCatalogueService,
  softDeleteServiceCatalogueService,
} = require("../../services/ServiceCatalogueService");

class ServiceCatalogueController {
  static async createService(req, res) {
    try {
      const { organizationId } = req.params;

      const service = await createServiceCatalogueService(
        organizationId,
        req.account,
        req.body
      );

      return res.status(201).json({
        status: true,
        message: "Service created successfully",
        data: service,
      });
    } catch (error) {
      logger.error("Create service failed", {
        organizationId: req.params.organizationId,
        accountId: req.account?.id,
        error: error.message,
      });

      return res.status(error.statusCode || 500).json({
        status: false,
        message: error.message || "Failed to create service",
      });
    }
  }

  static async getAllServices(req, res) {
    try {
      const { organizationId } = req.params;

      const result = await getAllServiceCatalogueService(
        organizationId,
        req.account,
        req.query
      );

      return res.status(200).json({
        status: true,
        message: "Services fetched successfully",
        ...result,
      });
    } catch (error) {
      logger.error("Get services failed", {
        organizationId: req.params.organizationId,
        accountId: req.account?.id,
        error: error.message,
      });

      return res.status(error.statusCode || 500).json({
        status: false,
        message: error.message || "Failed to fetch services",
      });
    }
  }

  static async getServiceById(req, res) {
    try {
      const { organizationId, serviceId } = req.params;

      const service = await getServiceCatalogueByIdService(
        organizationId,
        serviceId,
        req.account
      );

      return res.status(200).json({
        status: true,
        message: "Service fetched successfully",
        data: service,
      });
    } catch (error) {
      logger.error("Get service by ID failed", {
        organizationId: req.params.organizationId,
        serviceId: req.params.serviceId,
        accountId: req.account?.id,
        error: error.message,
      });

      return res.status(error.statusCode || 500).json({
        status: false,
        message: error.message || "Failed to fetch service",
      });
    }
  }

  static async updateService(req, res) {
    try {
      const { organizationId, serviceId } = req.params;

      const service = await updateServiceCatalogueService(
        organizationId,
        serviceId,
        req.account,
        req.body
      );

      return res.status(200).json({
        status: true,
        message: "Service updated successfully",
        data: service,
      });
    } catch (error) {
      logger.error("Update service failed", {
        organizationId: req.params.organizationId,
        serviceId: req.params.serviceId,
        accountId: req.account?.id,
        error: error.message,
      });

      return res.status(error.statusCode || 500).json({
        status: false,
        message: error.message || "Failed to update service",
      });
    }
  }

  static async softDeleteService(req, res) {
    try {
      const { organizationId, serviceId } = req.params;

      await softDeleteServiceCatalogueService(
        organizationId,
        serviceId,
        req.account
      );

      return res.status(200).json({
        status: true,
        message: "Service deleted successfully",
      });
    } catch (error) {
      logger.error("Soft delete service failed", {
        organizationId: req.params.organizationId,
        serviceId: req.params.serviceId,
        accountId: req.account?.id,
        error: error.message,
      });

      return res.status(error.statusCode || 500).json({
        status: false,
        message: error.message || "Failed to delete service",
      });
    }
  }
}

module.exports = ServiceCatalogueController;