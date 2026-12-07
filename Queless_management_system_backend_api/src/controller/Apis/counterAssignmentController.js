const logger = require("../../utils/logger");

const {
  createCounterAssignmentService,
  getCounterAssignmentsByCounterService,
} = require("../../services/counterAssignmentService");

class CounterAssignmentController {
  static async createCounterAssignment(req, res, next) {
    try {
      const { organizationId, counterId } = req.params;
      const { membershipId } = req.body;

      if (!membershipId) {
        return res.status(400).json({
          status: false,
          message: "membershipId is required",
        });
      }

      const assignment = await createCounterAssignmentService(
        organizationId,
        counterId,
        membershipId,
        req.account.id
      );

      return res.status(201).json({
        status: true,
        message: "Counter assignment created successfully",
        data: assignment,
      });
    } catch (error) {
      logger.error("Create counter assignment controller failed", {
        error: error.message,
      });

      return next(error);
    }
  }

  static async getCounterAssignmentsByCounter(req, res, next) {
    try {
      const { organizationId, counterId } = req.params;

      const result = await getCounterAssignmentsByCounterService(
        organizationId,
        counterId
      );

      return res.status(200).json({
        status: true,
        message: "Counter assignments fetched successfully",
        source: result.source,
        data: result.assignments,
      });
    } catch (error) {
      logger.error("Get counter assignments controller failed", {
        error: error.message,
      });

      return next(error);
    }
  }
}

module.exports = CounterAssignmentController;