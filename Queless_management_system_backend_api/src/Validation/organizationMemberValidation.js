const Joi = require("joi");

const createMembershipSchema = Joi.object({
  organizationId: Joi.string()
    .hex()
    .length(24)
    .required(),

  requestedRole: Joi.string()
    .trim()
    .uppercase()
    .min(2)
    .max(50)
    .required(),

  requestedBranchIds: Joi.array()
    .items(
      Joi.string().hex().length(24).required()
    )
    .min(1)
    .max(5)
    .unique()
    .required(),
}).unknown(false);

const organizationIdSchema = Joi.object({
  organizationId: Joi.string()
    .hex()
    .length(24)
    .required(),
}).unknown(false);

const membershipIdSchema = Joi.object({
  membershipId: Joi.string()
    .hex()
    .length(24)
    .required(),
}).unknown(false);

// Admin review validation
const reviewMembershipSchema = Joi.object({
  status: Joi.string()
    .valid("APPROVED", "REJECTED")
    .required(),

  role: Joi.when("status", {
    is: "APPROVED",
    then: Joi.string()
      .trim()
      .uppercase()
      .min(2)
      .max(50)
      .required(),
    otherwise: Joi.forbidden(),
  }),

  assignedBranchId: Joi.when("status", {
    is: "APPROVED",
    then: Joi.string()
      .hex()
      .length(24)
      .required(),
    otherwise: Joi.forbidden(),
  }),
}).unknown(false);

const membershipQuerySchema = Joi.object({
  status: Joi.string().valid(
    "PENDING",
    "APPROVED",
    "REJECTED"
  ),

  role: Joi.string().trim().uppercase().max(50),
}).unknown(false);

const membershipParamsSchema = Joi.object({
  organizationId: Joi.string().hex().length(24).required(),
  membershipId: Joi.string().hex().length(24).required(),
}).unknown(false);


const updateMembershipSchema = Joi.object({
  role: Joi.string()
    .trim()
    .uppercase()
    .min(2)
    .max(50),

  assignedBranchId: Joi.string()
    .hex()
    .length(24),
})
  .min(1)
  .unknown(false);

module.exports = {
  createMembershipSchema,
  organizationIdSchema,
  membershipIdSchema,
  reviewMembershipSchema,
  membershipQuerySchema,
  membershipParamsSchema,
  updateMembershipSchema

};