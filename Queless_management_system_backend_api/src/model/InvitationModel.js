const mongoose = require("mongoose");
const Schema = mongoose.Schema;

const InvitationSchema = new Schema(
    {
  email: String,

  organizationId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Organization"
  },

  branchIds: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: "Branch"
  }],

  role: {
    type: String,
    enum: [
      "BRANCH_MANAGER",
      "STAFF"
    ]
  },

  tokenHash: String,

  invitedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User"
  },

  expiresAt: Date,

  acceptedAt: Date,

  status: {
    type: String,
    enum: [
      "PENDING",
      "ACCEPTED",
      "EXPIRED",
      "REVOKED"
    ],
    default: "PENDING"
  }
},{
    timestamps:true
}
)