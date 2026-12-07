const counterService = require("../../services/CounterService");
const logger = require("../../utils/logger");

class CounterController {
  static async createCounter(req, res) {
    try {
      const counter = await counterService.createCounterService(
        req.params.organizationId,
        req.body,
        req.account
      );

      return res.status(201).json({
        status: true,
        message: "Counter created successfully",
        data: counter,
      });
    } catch (error) {
      logger.error("Create counter failed", {
        organizationId: req.params.organizationId,
        accountId: req.account?.id,
        error: error.message,
      });

      return res.status(error.statusCode || 500).json({
        status: false,
        message: error.message || "Failed to create counter",
      });
    }
  }

  static async getAllCounters(req, res) {
    try {
      const result = await counterService.getAllCountersService(
        req.params.organizationId,
        req.account,
        req.query
      );

      return res.status(200).json({
        status: true,
        message: "Counters fetched successfully",
        ...result,
      });
    } catch (error) {
      logger.error("Get counters failed", {
        organizationId: req.params.organizationId,
        accountId: req.account?.id,
        error: error.message,
      });

      return res.status(error.statusCode || 500).json({
        status: false,
        message: error.message || "Failed to fetch counters",
      });
    }
  }

  static async updateCounter(req, res) {
    try {
      const counter = await counterService.updateCounterService(
        req.params.organizationId,
        req.params.counterId,
        req.body,
        req.account
      );

      return res.status(200).json({
        status: true,
        message: "Counter updated successfully",
        data: counter,
      });
    } catch (error) {
      logger.error("Update counter failed", {
        organizationId: req.params.organizationId,
        counterId: req.params.counterId,
        accountId: req.account?.id,
        error: error.message,
      });

      return res.status(error.statusCode || 500).json({
        status: false,
        message: error.message || "Failed to update counter",
      });
    }
  }

  static async getCounterById(req, res, next) {
    try {
      const { organizationId, counterId } = req.params;

      logger.info("Get counter by ID request started", {
        organizationId,
        counterId,
        accountId: req.account?.id,
        accountType: req.account?.accountType,
      });

      const result = await counterService.getCounterByIdService(
        organizationId,
        counterId
      );

      logger.info("Counter fetched successfully", {
        organizationId,
        counterId,
        source: result.source,
      });

      return res.status(200).json({
        status: true,
        message: "Counter fetched successfully",
        source: result.source,
        data: result.counter,
      });
    } catch (error) {
      logger.error("Get counter by ID controller failed", {
        organizationId: req.params.organizationId,
        counterId: req.params.counterId,
        error: error.message,
      });

      return next(error);
    }
  }

  static async softDeleteCounter(req, res) {
    try {
      await counterService.softDeleteCounterService(
        req.params.organizationId,
        req.params.counterId,
        req.account
      );

      return res.status(200).json({
        status: true,
        message: "Counter deleted successfully",
      });
    } catch (error) {
      logger.error("Delete counter failed", {
        organizationId: req.params.organizationId,
        counterId: req.params.counterId,
        accountId: req.account?.id,
        error: error.message,
      });

      return res.status(error.statusCode || 500).json({
        status: false,
        message: error.message || "Failed to delete counter",
      });
    }
  }
}

module.exports = CounterController;