const express = require("express");
const router = express.Router();

const CounterController = require("../../controller/Apis/CounterController");
const AuthMiddleware = require("../../middleware/AuthMiddleware");

router.post(
  "/organizations/:organizationId/counters",
  AuthMiddleware.verifyToken,
  CounterController.createCounter
);

router.get(
  "/organizations/:organizationId/counters",
  AuthMiddleware.verifyToken,
  CounterController.getAllCounters
);

router.get(
  "/organizations/:organizationId/counters/:counterId",
  AuthMiddleware.verifyToken,
  CounterController.getCounterById
);

router.patch(
  "/organizations/:organizationId/counters/:counterId",
  AuthMiddleware.verifyToken,
  CounterController.updateCounter
);

router.delete(
  "/organizations/:organizationId/counters/:counterId",
  AuthMiddleware.verifyToken,
  CounterController.softDeleteCounter
);

module.exports = router;