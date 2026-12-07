const mongoose = require("mongoose");

const staffSchema = new mongoose.Schema(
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
      default: null,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    membershipId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Membership",
      required: true,
    },
    staffCode: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
    },
    designation: {
      type: String,
      trim: true,
      default: "STAFF",
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    isDeleted: {
      type: Boolean,
      default: false,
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
  { timestamps: true, versionKey: false }
);

staffSchema.index(
  { organizationId: 1, branchId: 1, staffCode: 1 },
  { unique: true, partialFilterExpression: { isDeleted: false } }
);

staffSchema.index({
  organizationId: 1,
  branchId: 1,
  departmentId: 1,
  isDeleted: 1,
  createdAt: -1,
});

module.exports = mongoose.model("Staff", staffSchema);