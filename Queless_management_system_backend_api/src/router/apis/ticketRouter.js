const express = require("express");
const router = express.Router();

const AuthMiddleware = require("../../middleware/AuthMiddleware");
const TicketController = require("../../controller/Apis/TicketController");


router.post(
  "/organizations/:organizationId/branches/:branchId/departments/:departmentId/tickets",
  AuthMiddleware.verifyToken,
  TicketController.createTicket
);


router.get(
  "/organizations/:organizationId/tickets/:ticketId",
  AuthMiddleware.verifyToken,
  TicketController.getTicketById
);


router.get(
  "/organizations/:organizationId/branches/:branchId/departments/:departmentId/queue",
  AuthMiddleware.verifyToken,
  TicketController.getDepartmentQueue
);

router.post(
  "/organizations/:organizationId/counters/:counterId/call-next",
  AuthMiddleware.verifyToken,
  TicketController.callNextTicket
);


router.patch(
  "/organizations/:organizationId/tickets/:ticketId/status",
  AuthMiddleware.verifyToken,
  TicketController.updateTicketStatus
);

module.exports = router;