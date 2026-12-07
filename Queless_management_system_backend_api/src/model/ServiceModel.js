const mongoose = require("mongoose");

const serviceSchema = new mongoose.Schema(
  {
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Organization",
      required: true,
      index: true,
    },

    branchId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Branch",
      required: true,
      index: true,
    },

    departmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Department",
      required: true,
      index: true,
    },

    name: {
      type: String,
      required: [true, "Service name is required"],
      trim: true,
      maxlength: 150,
    },

    serviceCode: {
      type: String,
      required: [true, "Service code is required"],
      trim: true,
      uppercase: true,
      maxlength: 40,
    },

    description: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: "",
    },
    estimatedDuration: {
      type: Number,
      required: [true, "Estimated duration is required"],
      min: [1, "Estimated duration must be at least 1 minute"],
    },
    fee: {
      type: Number,
      default: 0,
      min: [0, "Fee cannot be negative"],
    },

    isActive: {
      type: Boolean,
      default: true,
    },

    isDeleted: {
      type: Boolean,
      default: false,
      index: true,
    },

    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
    },

    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      default: null,
    },

    deletedBy: {
      type: mongoose.Schema.Types.ObjectId,
      default: null,
    },

    deletedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);
serviceSchema.index(
  {
    organizationId: 1,
    branchId: 1,
    departmentId: 1,
    serviceCode: 1,
  },
  {
    unique: true,
    partialFilterExpression: { isDeleted: false },
  }
);


serviceSchema.index({
  organizationId: 1,
  branchId: 1,
  departmentId: 1,
  isDeleted: 1,
  createdAt: -1,
});

module.exports = mongoose.model("Service", serviceSchema);