const mongoose = require("mongoose");

const queueSequenceSchema = new mongoose.Schema(
  {
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Organization",
      required: true,
    },
    branchId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Branch",
      required: true,
    },
    departmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Department",
      required: true,
    },
    queueDate: {
      type: String,
      required: true,
    },
    sequence: {
      type: Number,
      default: 0,
    },
  },
  { timestamps: true }
);

queueSequenceSchema.index(
  {
    organizationId: 1,
    branchId: 1,
    departmentId: 1,
    queueDate: 1,
  },
  { unique: true }
);

module.exports = mongoose.model("QueueSequence", queueSequenceSchema);