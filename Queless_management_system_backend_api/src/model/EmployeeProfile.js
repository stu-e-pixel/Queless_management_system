const mongoose = require('mongoose');
const Schema = mongoose.Schema

const EmployeeProfileSchema = new Schema({
    userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    unique: true
  },

  employeeId: String,

  designation: String,

  departmentId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Department"
  },

  joiningDate: Date,

  employmentStatus: {
    type: String,
    enum: [
      "ACTIVE",
      "INACTIVE",
      "TERMINATED"
    ],
    default: "ACTIVE"
  }

},{
    timestamps:true
})

const EmployeeProfileModel = mongoose.model("EmployeeProfile",EmployeeProfileSchema);
module.exports=EmployeeProfileModel