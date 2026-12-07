const logger = require("../../utils/logger");

const {
  createTicketService,
  getTicketByIdService,
  getDepartmentQueueService,
  callNextTicketService,
  updateTicketStatusService,
} = require("../../services/ticketService");

class TicketController {
  // Customer creates a ticket
  static async createTicket(req, res, next) {
    try {
      const { organizationId, branchId, departmentId } = req.params;
      const { serviceId } = req.body;

      if (!serviceId) {
        return res.status(400).json({
          status: false,
          message: "serviceId is required",
        });
      }

      const ticket = await createTicketService(
        organizationId,
        branchId,
        departmentId,
        serviceId,
        req.account.id
      );

      return res.status(201).json({
        status: true,
        message: "Ticket created successfully",
        data: ticket,
      });
    } catch (error) {
      logger.error("Create ticket controller failed", {
        error: error.message,
      });
      return next(error);
    }
  }

  static async getTicketById(req, res, next) {
    try {
      const { organizationId, ticketId } = req.params;

      const result = await getTicketByIdService(organizationId, ticketId);

      return res.status(200).json({
        status: true,
        message: "Ticket fetched successfully",
        source: result.source,
        data: result.ticket,
      });
    } catch (error) {
      return next(error);
    }
  }

  static async getDepartmentQueue(req, res, next) {
    try {
      const { organizationId, branchId, departmentId } = req.params;

      const result = await getDepartmentQueueService(
        organizationId,
        branchId,
        departmentId
      );

      return res.status(200).json({
        status: true,
        message: "Queue fetched successfully",
        source: result.source,
        data: result.tickets,
      });
    } catch (error) {
      return next(error);
    }
  }

  // Assigned counter operator calls the next ticket
  static async callNextTicket(req, res, next) {
    try {
      const { organizationId, counterId } = req.params;

      const ticket = await callNextTicketService(
        organizationId,
        counterId
      );

      return res.status(200).json({
        status: true,
        message: "Next ticket called successfully",
        data: ticket,
      });
    } catch (error) {
      return next(error);
    }
  }

  static async updateTicketStatus(req, res, next) {
    try {
      const { organizationId, ticketId } = req.params;
      const { status, counterId } = req.body;

      if (!status) {
        return res.status(400).json({
          status: false,
          message: "status is required",
        });
      }

      const ticket = await updateTicketStatusService(
        organizationId,
        ticketId,
        status,
        counterId
      );

      return res.status(200).json({
        status: true,
        message: "Ticket status updated successfully",
        data: ticket,
      });
    } catch (error) {
      return next(error);
    }
  }
}

module.exports = TicketController;