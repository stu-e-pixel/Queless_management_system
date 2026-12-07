const express = require('express');
const router = express.Router();
const authRouter = require("./apis/authrouter");
const organizationrouter = require('./apis/organization.routes');
const organizationOwnerRouter = require('./apis/organizationOwner.routes');
const branchRouter =require('./apis/branchRoutes')
const organizationMemberRouter = require('./apis/organizationMemberRoutes');
const DepartmentRoute = require('./apis/DepartmentRoute');
const ServiceCatalogueRoute = require('./apis/servicerouter');
const staffRouter = require('./apis/staffrouter');
const counterRouter = require('./apis/counterrouter')
const counterAssignmentRouter = require('./apis/counterAssignmentRouter');
const ticketRouter = require('./apis/ticketRouter');
const queueDisplayRouter = require('./apis/queueDisplayRouter')

router.use("/api/v1",authRouter);
router.use("/api/v2",organizationrouter);
router.use("/api/v3",organizationOwnerRouter);
router.use("/api/v4",branchRouter);
router.use("/api/v5",organizationMemberRouter);
router.use("/api/v6",DepartmentRoute);
router.use("/api/v7",ServiceCatalogueRoute);
router.use("/api/v8",staffRouter);
router.use("/api/v9",counterRouter);
router.use("/api/v10",counterAssignmentRouter);
router.use("/api/v11",ticketRouter);
router.use("/api/v12",queueDisplayRouter);


module.exports=router
