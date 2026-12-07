
const Joi = require("joi");



const objectId = Joi.string()
  .hex()
  .length(24)
  .messages({
    "string.hex": "Invalid MongoDB ObjectId",
    "string.length": "Invalid MongoDB ObjectId",
  });

const email = Joi.string()
  .trim()
  .lowercase()
  .email()
  .max(100);

const phone = Joi.string()
  .trim()
  .pattern(/^[0-9+\-\s()]{7,20}$/)
  .messages({
    "string.pattern.base": "Please provide a valid phone number",
  });

const password = Joi.string()
  .min(8)
  .max(128)
  .messages({
    "string.min": "Password must contain at least 8 characters",
  });

const addressSchema = Joi.object({
  street: Joi.string().trim().max(150).allow("", null),
  city: Joi.string().trim().max(100).allow("", null),
  district: Joi.string().trim().max(100).allow("", null),
  state: Joi.string().trim().max(100).allow("", null),
  country: Joi.string().trim().max(100).allow("", null),
  postalCode: Joi.string().trim().max(20).allow("", null),
}).unknown(false);



const registerOrganizationOwnerSchema = Joi.object({
  firstName: Joi.string().trim().min(2).max(50).required(),

  lastName: Joi.string().trim().min(2).max(50).required(),

  email: email.required(),

  phone: phone.required(),

  alternatePhone: phone.allow("", null),

  dateOfBirth: Joi.date()
    .iso()
    .max("now")
    .allow(null),

  gender: Joi.string().valid(
    "MALE",
    "FEMALE",
    "OTHER",
    "PREFER_NOT_TO_SAY"
  ).allow(null),

  address: addressSchema,

  qualification: Joi.string().trim().max(100).allow("", null),

  occupation: Joi.string().trim().max(100).allow("", null),

  designation: Joi.string().trim().max(100).allow("", null),

  experience: Joi.number().min(0).max(100).allow(null),

  specialization: Joi.string().trim().max(150).allow("", null),

  identityType: Joi.string().valid(
    "AADHAAR",
    "PASSPORT",
    "VOTER_ID",
    "DRIVING_LICENSE",
    "OTHER"
  ).allow(null),

  identityNumber: Joi.string().trim().max(100).allow("", null),

  bio: Joi.string().trim().max(500).allow("", null),

  password: password.required(),
}).unknown(false);



const loginOrganizationOwnerSchema = Joi.object({
  email: email.required(),
  password: Joi.string().required(),
}).unknown(false);



const updateOrganizationOwnerProfileSchema = Joi.object({
  firstName: Joi.string().trim().min(2).max(50),

  lastName: Joi.string().trim().min(2).max(50),

  phone: phone,

  alternatePhone: phone.allow("", null),

  dateOfBirth: Joi.date().iso().max("now").allow(null),

  gender: Joi.string().valid(
    "MALE",
    "FEMALE",
    "OTHER",
    "PREFER_NOT_TO_SAY"
  ).allow(null),

  address: addressSchema,
  identityType: Joi.string().valid(
    "AADHAAR",
    "PASSPORT",
    "VOTER_ID",
    "DRIVING_LICENSE",
    "OTHER"
  ).allow(null),

  identityNumber: Joi.string().trim().max(100).allow("", null),

  qualification: Joi.string().trim().max(100).allow("", null),

  occupation: Joi.string().trim().max(100).allow("", null),

  designation: Joi.string().trim().max(100).allow("", null),

  experience: Joi.number().min(0).max(100).allow(null),

  specialization: Joi.string().trim().max(150).allow("", null),

  bio: Joi.string().trim().max(500).allow("", null),
})
  .min(1)
  .unknown(false);



const changeOrganizationOwnerPasswordSchema = Joi.object({
  currentPassword: Joi.string().required(),

  newPassword: password.required(),

  confirmPassword: Joi.string()
    .valid(Joi.ref("newPassword"))
    .required()
    .messages({
      "any.only": "Confirm password does not match new password",
    }),
}).unknown(false);



const getAllOrganizationOwnersSchema = Joi.object({
  firstName: Joi.string().trim().max(50),

  lastName: Joi.string().trim().max(50),

  email: email,

  approvalStatus: Joi.string().valid(
    "PENDING",
    "APPROVED",
    "REJECTED"
  ),

  isBlocked: Joi.boolean(),

  page: Joi.number().integer().min(1).default(1),

  limit: Joi.number().integer().min(1).max(100).default(10),
}).unknown(false);



const ownerIdParamSchema = Joi.object({
  id: objectId.required(),
}).unknown(false);



const updateOrganizationOwnerApprovalSchema = Joi.object({
  approvalStatus: Joi.string()
    .valid("APPROVED", "REJECTED")
    .required(),

  rejectionReason: Joi.when("approvalStatus", {
    is: "REJECTED",
    then: Joi.string().trim().min(3).max(500).required(),
    otherwise: Joi.string().allow("", null),
  }),
}).unknown(false);

const forgetPassword = Joi.object({
    email: Joi.string().email().required().trim().messages({
      "string.email": "place provide a valid email",
      "string.required": "Email is required",
      "any.required": "Email is required",
    }),
  });



const updateOrganizationOwnerBlockStatusSchema = Joi.object({
  isBlocked: Joi.boolean().required(),
}).unknown(false);



const updateOrganizationOwnerActiveStatusSchema = Joi.object({
  isActive: Joi.boolean().required(),
}).unknown(false);



module.exports = {
  registerOrganizationOwnerSchema,
  loginOrganizationOwnerSchema,
  updateOrganizationOwnerProfileSchema,
  changeOrganizationOwnerPasswordSchema,
  getAllOrganizationOwnersSchema,
  ownerIdParamSchema,
  updateOrganizationOwnerApprovalSchema,
  updateOrganizationOwnerBlockStatusSchema,
  updateOrganizationOwnerActiveStatusSchema,
  forgetPassword
};
