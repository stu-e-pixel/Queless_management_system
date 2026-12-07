
const Joi = require("joi");

// ==========================================
// COMMON VALIDATION
// ==========================================

const nameSchema = Joi.string()
  .trim()
  .min(2)
  .max(50)
  .pattern(/^[a-zA-Z\s'-]+$/)
  .messages({
    "string.empty": "Name is required",
    "string.min": "Name must be at least 2 characters",
    "string.max": "Name cannot exceed 50 characters",
    "string.pattern.base": "Name contains invalid characters",
  });

const emailSchema = Joi.string()
  .trim()
  .lowercase()
  .email()
  .max(100)
  .messages({
    "string.empty": "Email is required",
    "string.email": "Please provide a valid email address",
  });

const phoneSchema = Joi.string()
  .pattern(/^[0-9]{10,15}$/)
  .messages({
    "string.empty": "Phone number is required",
    "string.pattern.base": "Phone number must contain 10 to 15 digits",
  });

const passwordSchema = Joi.string()
  .min(8)
  .max(128)
  .pattern(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&#^()_\-+=])[A-Za-z\d@$!%*?&#^()_\-+=]+$/)
  .messages({
    "string.empty": "Password is required",
    "string.min": "Password must be at least 8 characters",
    "string.max": "Password cannot exceed 128 characters",
    "string.pattern.base":
      "Password must contain uppercase, lowercase, number and special character",
  });


// ==========================================
// REGISTER USER VALIDATION
// ==========================================

const registerSchema = Joi.object({
  firstName: nameSchema.required(),

  lastName: nameSchema.required(),

  email: emailSchema.required(),

  phone: phoneSchema.required(),

  password: passwordSchema.required(),
});


// ==========================================
// LOGIN VALIDATION
// ==========================================

const loginSchema = Joi.object({
  email: Joi.string()
    .trim()
    .required()
    .messages({
      "string.empty": "Email or phone number is required",
    }),

  password: Joi.string()
    .required()
    .messages({
      "string.empty": "Password is required",
    }),
});


// ==========================================
// UPDATE PROFILE VALIDATION
// ==========================================

const updateProfileSchema = Joi.object({
  firstName: nameSchema,

  lastName: nameSchema,

  phone: phoneSchema,
})
  .min(1)
  .messages({
    "object.min": "At least one field is required to update profile",
  });


// ==========================================
// CHANGE PASSWORD VALIDATION
// ==========================================

const changePasswordSchema = Joi.object({
  currentPassword: Joi.string()
    .required()
    .messages({
      "string.empty": "Current password is required",
    }),

  newPassword: passwordSchema.required(),
})
  .custom((value, helpers) => {
    if (value.currentPassword === value.newPassword) {
      return helpers.error("any.invalid");
    }

    return value;
  })
  .messages({
    "any.invalid": "New password must be different from current password",
  });


// ==========================================
// UPDATE USER STATUS VALIDATION
// ==========================================

const updateUserStatusSchema = Joi.object({
  isActive: Joi.boolean()
    .required()
    .messages({
      "boolean.base": "isActive must be true or false",
      "any.required": "isActive is required",
    }),
});

const forgetPassword = Joi.object({
    email: Joi.string().email().required().trim().messages({
      "string.email": "place provide a valid email",
      "string.required": "Email is required",
      "any.required": "Email is required",
    }),
  });


// ==========================================
// EXPORT VALIDATIONS
// ==========================================

module.exports = {
  registerSchema,
  loginSchema,
  updateProfileSchema,
  changePasswordSchema,
  updateUserStatusSchema,
  forgetPassword
};
