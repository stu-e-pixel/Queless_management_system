const mongoose = require("mongoose");

const OrganizationMemberSchema = new mongoose.Schema(
  {
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Organization",
      required: true,
    },

    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    requestedRole: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
    },

    // Final role assigned by organization admin
    role: {
      type: String,
      default: null,
      trim: true,
      uppercase: true,
    },

    requestedBranchIds: {
      type: [
        {
          type: mongoose.Schema.Types.ObjectId,
          ref: "Branch",
        },
      ],
      required: true,
      validate: [
        {
          validator: function (value) {
            return value.length >= 1 && value.length <= 5;
          },
          message: "You must select between 1 and 5 branches",
        },
        {
          validator: function (value) {
            const ids = value.map((id) => id.toString());
            return new Set(ids).size === ids.length;
          },
          message: "Duplicate branches are not allowed",
        },
      ],
    },

    assignedBranchId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Branch",
      default: null,
    },

    status: {
      type: String,
      enum: ["PENDING", "APPROVED", "REJECTED"],
      default: "PENDING",
    },

    approvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      refPath: "approvedByModel",
      default: null,
    },

    approvedByModel: {
      type: String,
      enum: ["User", "OrganizationOwner"],
      default: null,
    },

    approvedAt: {
      type: Date,
      default: null,
    },

    isDeleted: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

// One membership per user per organization
OrganizationMemberSchema.index(
  { organizationId: 1, userId: 1 },
  { unique: true }
);

module.exports = mongoose.model(
  "OrganizationMember",
  OrganizationMemberSchema
);