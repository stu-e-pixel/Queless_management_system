const mongoose = require('mongoose');
const Schema = mongoose.Schema

const AuditLogSchema = new Schema(
    {
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User"
  },

  organizationId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Organization"
  },

  action: String,

  description: String,

  ipAddress: String,

  userAgent: String,

  metadata: mongoose.Schema.Types.Mixed,

  createdAt: {
    type: Date,
    default: Date.now
  }
}
)

const AuditLogModel = mongoose.model("AuditLog",AuditLogSchema);
module.exports=AuditLogModel