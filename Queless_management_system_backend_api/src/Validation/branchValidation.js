
const Joi = require("joi");

const objectId = Joi.string().hex().length(24);

const addressSchema = Joi.object({
  street: Joi.string().trim().max(200),
  city: Joi.string().trim().max(100),
  state: Joi.string().trim().max(100),
  country: Joi.string().trim().max(100),
  postalCode: Joi.string().trim().max(20),
}).min(1);

const createBranchSchema = Joi.object({
  organizationId: objectId.required(),

  name: Joi.string().trim().min(2).max(150).required(),

  branchCode: Joi.string()
    .trim()
    .uppercase()
    .min(2)
    .max(30)
    .required(),

  email: Joi.string().trim().email().lowercase().allow("", null),

  phone: Joi.string()
    .trim()
    .pattern(/^[+]?[0-9]{7,15}$/)
    .allow("", null),

  address: addressSchema,
}).unknown(false);

const updateBranchSchema = Joi.object({
  name: Joi.string().trim().min(2).max(150),

  branchCode: Joi.string()
    .trim()
    .uppercase()
    .min(2)
    .max(30),

  email: Joi.string().trim().email().lowercase().allow("", null),

  phone: Joi.string()
    .trim()
    .pattern(/^[+]?[0-9]{7,15}$/)
    .allow("", null),

  address: addressSchema,

  status: Joi.string().valid("ACTIVE", "INACTIVE"),
}).min(1).unknown(false);

const branchIdSchema = Joi.object({
  id: objectId.required(),
}).unknown(false);

const organizationIdSchema = Joi.object({
  organizationId: objectId.required(),
}).unknown(false);

module.exports = {
  createBranchSchema,
  updateBranchSchema,
  branchIdSchema,
  organizationIdSchema,
};
