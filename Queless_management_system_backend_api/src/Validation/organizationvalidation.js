const Joi = require("joi");

const organizationTypes = [
  "HOSPITAL",
  "SCHOOL",
  "COLLEGE",
  "GOVERNMENT_OFFICE",
];

const organizationStatuses = [
  "PENDING",
  "APPROVED",
  "REJECTED",
  "SUSPENDED",
];

const addressSchema = Joi.object({
  street: Joi.string().trim().max(200),
  city: Joi.string().trim().max(100),
  state: Joi.string().trim().max(100),
  country: Joi.string().trim().max(100),
  postalCode: Joi.string().trim().max(20),
}).min(1);

const createOrganizationSchema = Joi.object({
  name: Joi.string().trim().min(2).max(150).required(),

  organizationType: Joi.string()
    .valid(...organizationTypes)
    .required(),

  registrationNumber: Joi.string()
    .trim()
    .min(2)
    .max(100)
    .required(),

  email: Joi.string()
    .trim()
    .email()
    .lowercase()
    .required(),

  phone: Joi.string()
    .trim()
    .pattern(/^[+]?[0-9]{7,15}$/)
    .required(),

  address: addressSchema.required(),

  logo: Joi.string().uri().allow(null, ""),

  public_id: Joi.string().allow(null, ""),
}).unknown(false);


const updateOrganizationSchema = Joi.object({
  name: Joi.string().trim().min(2).max(150),

  organizationType: Joi.string().valid(...organizationTypes),

  registrationNumber: Joi.string().trim().min(2).max(100),

  email: Joi.string().trim().email().lowercase(),

  phone: Joi.string()
    .trim()
    .pattern(/^[+]?[0-9]{7,15}$/),

  address: addressSchema,

  logo: Joi.string().uri().allow(null, ""),

  public_id: Joi.string().allow(null, ""),
})
  .min(1)
  .unknown(false);


const organizationIdSchema = Joi.object({
  id: Joi.string()
    .hex()
    .length(24)
    .required(),
});


const organizationQuerySchema = Joi.object({
  page: Joi.number().integer().min(1).default(1),

  limit: Joi.number().integer().min(1).max(100).default(10),

  status: Joi.string().valid(...organizationStatuses),

  organizationType: Joi.string().valid(...organizationTypes),

  search: Joi.string().trim().max(150),
}).unknown(false);


const organizationStatusSchema = Joi.object({
  status: Joi.string()
    .valid("APPROVED", "REJECTED", "SUSPENDED")
    .required(),
}).unknown(false);

module.exports = {
  createOrganizationSchema,
  updateOrganizationSchema,
  organizationIdSchema,
  organizationQuerySchema,
  organizationStatusSchema,
};