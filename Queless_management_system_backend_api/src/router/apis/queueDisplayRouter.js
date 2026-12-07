const express = require("express");
const router = express.Router();

const {
  getQueueSnapshot,
  getCustomerTicketStatus,
  createQueueDisplay,
  updateQueueDisplay,
  softDeleteQueueDisplay,
} = require("../../controller/Apis/QueueDisplayController");
const AuthMiddleware = require('../../middleware/AuthMiddleware');


router.get(
  "/organizations/:organizationId/branches/:branchId/departments/:departmentId/queue-display",
  AuthMiddleware.verifyToken,
  getQueueSnapshot
);

router.post(
  "/organizations/:organizationId/branches/:branchId/departments/:departmentId/queue-display",
  AuthMiddleware.verifyToken,
  createQueueDisplay
);

router.patch(
  "/organizations/:organizationId/queue-displays/:queueDisplayId",
  AuthMiddleware.verifyToken,
  updateQueueDisplay
);

router.delete(
  "/organizations/:organizationId/queue-displays/:queueDisplayId",
  AuthMiddleware.verifyToken,
  softDeleteQueueDisplay
);


router.get(
  "/tickets/:ticketId/status",
  AuthMiddleware.verifyToken,
  getCustomerTicketStatus
);

module.exports = router;