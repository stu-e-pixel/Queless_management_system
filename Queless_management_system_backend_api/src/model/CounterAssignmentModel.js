const mongoose = require("mongoose");

const counterAssignmentSchema = new mongoose.Schema(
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
    counterId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Counter",
      required: true,
      index: true,
    },
    membershipId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "OrganizationMember",
      required: true,
      index: true,
    },
    assignedBy: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    isDeleted: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

// Same membership cannot have duplicate active assignment to the same counter
counterAssignmentSchema.index(
  { organizationId: 1, membershipId: 1, counterId: 1 },
  {
    unique: true,
    partialFilterExpression: { isDeleted: false },
  }
);

counterAssignmentSchema.index({
  organizationId: 1,
  branchId: 1,
  counterId: 1,
  isDeleted: 1,
});

module.exports = mongoose.model(
  "CounterAssignment",
  counterAssignmentSchema
);