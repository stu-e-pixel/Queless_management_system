const mongoose = require('mongoose');
const Schema = mongoose.Schema

const CustomerProfileSchema = new Schema({
    userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    unique: true
  },

  customerType: {
    type: String,
    enum: [
      "PATIENT",
      "STUDENT",
      "CITIZEN",
      "GENERAL"
    ],
    default: "GENERAL"
  },

  dateOfBirth: Date,

  gender: String,

  address: {
    street: String,
    city: String,
    state: String,
    country: String,
    postalCode: String
  },

  emergencyContact: {
    name: String,
    phone: Number,
    relationship: String
  },

  additionalDetails: {
    type: mongoose.Schema.Types.Mixed,
    default: {}
  }
},{
    timestamps:true
})

const CustomerProfileModel = mongoose.model("CustomerProfile",CustomerProfileSchema);
module.exports=CustomerProfileModel