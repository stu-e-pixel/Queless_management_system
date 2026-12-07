const mongoose = require("mongoose");
const Schema = mongoose.Schema;

const OrganizationSchema = new Schema(
  {
    name: {
      type: String,
      required: [true, "Name is required"],
      trim: true,
    },

    slug: {
      type: String,
      unique: true,
      lowercase: true,
      trim: true,
    },

    organizationType: {
      type: String,
      required: [true, "Organization type is required"],
      enum: [
        "HOSPITAL",
        "SCHOOL",
        "COLLEGE",
        "GOVERNMENT_OFFICE",
      ],
    },

    registrationNumber: {
      type: String,
      required: [true, "Registration Number is required"],
      trim: true,
      unique: true,
    },

    email: {
      type: String,
      required: [true, "Email is required"],
      trim: true,
      lowercase: true,
      unique: true,
    },

    phone: {
      type: String,
      required: [true, "Phone Number is required"],
      unique: true,
      trim: true,
    },

    address: {
      street: String,
      city: String,
      state: String,
      country: String,
      postalCode: String,
    },

    logo: {
      type: String,
      default: null,
    },

    public_id: {
      type: String,
      default: null,
    },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: "OrganizationOwner",
      required: true,
    },

    status: {
      type: String,
      enum: [
        "PENDING",
        "APPROVED",
        "REJECTED",
        "SUSPENDED",
      ],
      default: "PENDING",
    },

    approvedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    approvedAt: Date,

    isDeleted: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

const OrganizationModel = mongoose.model(
  "Organization",
  OrganizationSchema
);

module.exports = OrganizationModel;