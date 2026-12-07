const mongoose = require("mongoose");

const ticketSchema = new mongoose.Schema(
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
    serviceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Service",
      required: true,
    },
    counterId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Counter",
      default: null,
    },
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    queueNumber: {
      type: Number,
      required: true,
    },
    queueDate: {
      type: String, 
      required: true,
    },
    ticketCode: {
      type: String, 
      required: true,
    },

    status: {
      type: String,
      enum: [
        "WAITING",
        "CALLED",
        "SERVING",
        "COMPLETED",
        "CANCELLED",
        "NO_SHOW",
      ],
      default: "WAITING",
      index: true,
    },

    calledAt: { type: Date, default: null },
    servingStartedAt: { type: Date, default: null },
    completedAt: { type: Date, default: null },
    cancelledAt: { type: Date, default: null },

    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    isDeleted: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

ticketSchema.index(
  { organizationId: 1, branchId: 1, departmentId: 1, queueDate: 1, queueNumber: 1 },
  { unique: true }
);

ticketSchema.index({
  organizationId: 1,
  branchId: 1,
  departmentId: 1,
  status: 1,
  queueDate: 1,
});

module.exports = mongoose.model("Ticket", ticketSchema);