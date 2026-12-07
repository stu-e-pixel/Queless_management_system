const mongoose = require("mongoose");
const Schema = mongoose.Schema;

const SessionSchema = new Schema({
    userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true
  },

  refreshTokenHash: String,

  deviceName: String,

  deviceType: String,

  ipAddress: String,

  userAgent: String,

  expiresAt: Date,

  lastUsedAt: Date,

  revokedAt: Date,

  createdAt: {
    type: Date,
    default: Date.now
  }
})

const SessionModel = mongoose.model("Session",SessionSchema);
module.exports=SessionModel