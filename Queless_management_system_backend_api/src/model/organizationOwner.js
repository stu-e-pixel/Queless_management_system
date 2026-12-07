const mongoose = require("mongoose");

const OrganizationOwnerSchema = new mongoose.Schema(
  {
    firstName: {
      type: String,
      required: true,
      trim: true,
    },

    lastName: {
      type: String,
      required: true,
      trim: true,
    },

    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },

    phone: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },

    alternatePhone: {
      type: String,
      default: null,
      trim: true,
    },

    dateOfBirth: {
      type: Date,
      default: null,
    },

    gender: {
      type: String,
      enum: ["MALE", "FEMALE", "OTHER", "PREFER_NOT_TO_SAY"],
      default: null,
    },

    address: {
      street: String,
      city: String,
      district: String,
      state: String,
      country: String,
      postalCode: String,
    },

    platformRole: {
      type: String,
      enum: ["ORGANIZATION_OWNER"],
      default: "ORGANIZATION_OWNER",
    },

    qualification: {
      type: String,
      trim: true,
      default: null,
    },

    occupation: {
      type: String,
      trim: true,
      default: null,
    },

    designation: {
      type: String,
      trim: true,
      default: null,
    },

    experience: {
      type: Number,
      min: 0,
      default: 0,
    },

    specialization: {
      type: String,
      trim: true,
      default: null,
    },

    identityType: {
      type: String,
      enum: ["AADHAAR", "PASSPORT", "VOTER_ID", "DRIVING_LICENSE", "OTHER"],
      default: null,
    },

    identityNumber: {
      type: String,
      default: null,
      select: false,
    },

    identityDocument: {
      url: {
        type: String,
        default: null,
      },
      public_id: {
        type: String,
        default: null,
      },
    },

    image: {
      url: {
        type: String,
        default: null,
      },
      public_id: {
        type: String,
        default: null,
      },
    },

    bio: {
      type: String,
      trim: true,
      maxlength: 500,
      default: null,
    },

    password: {
      type: String,
      required: true,
      select: false,
    },

    isEmailVerified: {
      type: Boolean,
      default: false,
    },

    isPhoneVerified: {
      type: Boolean,
      default: false,
    },

    approvalStatus: {
      type: String,
      enum: ["PENDING", "APPROVED", "REJECTED"],
      default: "PENDING",
    },

    approvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    approvedAt: {
      type: Date,
      default: null,
    },

    rejectionReason: {
      type: String,
      default: null,
    },

    isBlocked: {
      type: Boolean,
      default: false,
    },

    isActive: {
      type: Boolean,
      default: true,
    },

    is_Deleted: {
      type: Boolean,
      default: false,
    },

    refreshToken: {
      type: String,
      default: null,
      select: false,
    },

    passwordChangedAt: {
      type: Date,
      default: null,
    },

    lastLoginAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  },
);

module.exports = mongoose.model("OrganizationOwner", OrganizationOwnerSchema);
