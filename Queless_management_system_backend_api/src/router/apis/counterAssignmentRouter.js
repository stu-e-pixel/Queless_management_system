const express = require("express");
const router = express.Router();

const AuthMiddleware = require("../../middleware/AuthMiddleware");
const CounterAssignmentController = require("../../controller/Apis/counterAssignmentController");


router.post(
  "/organizations/:organizationId/counters/:counterId/assignments",
  AuthMiddleware.verifyToken,
  CounterAssignmentController.createCounterAssignment
);


router.get(
  "/organizations/:organizationId/counters/:counterId/assignments",
  AuthMiddleware.verifyToken,
  CounterAssignmentController.getCounterAssignmentsByCounter
);

module.exports = router;