const mongoose = require("mongoose");
const Schema = mongoose.Schema;

const PasswordResetSchema = new Schema(
    {
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User"
  },

  tokenHash: String,

  expiresAt: Date,

  usedAt: Date,

  createdAt: {
    type: Date,
    default: Date.now
  }
}
)

const PasswordResetModel = mongoose.model("PasswordReset",PasswordResetSchema);
module.exports=PasswordResetModel