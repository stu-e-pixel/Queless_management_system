const express = require("express");
const router = express.Router();

const ServiceCatalogueController = require(
  "../../controller/Apis/ServiceController"
);

const AuthMiddleware = require("../../middleware/AuthMiddleware");
router.use(AuthMiddleware.verifyToken);

router.post(
  "/organizations/:organizationId/services",
  ServiceCatalogueController.createService
);

router.get(
  "/organizations/:organizationId/services",
  ServiceCatalogueController.getAllServices
);

router.get(
  "/organizations/:organizationId/services/:serviceId",
  ServiceCatalogueController.getServiceById
);

router.patch(
  "/organizations/:organizationId/services/:serviceId",
  ServiceCatalogueController.updateService
);

router.delete(
  "/organizations/:organizationId/services/:serviceId",
  ServiceCatalogueController.softDeleteService
);

module.exports = router;