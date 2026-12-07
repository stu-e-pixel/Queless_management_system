const mongoose = require('mongoose');
const Schema = mongoose.Schema;

const RoleAndPermissionSchema = new Schema(
    {
  name: {
    type:String,
    required:[true,"Name is required"],
    trim:true
  },

  scope: {
    type: String,
    enum: ["PLATFORM", "ORGANIZATION"]
  },

  organizationId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Organization"
  },

  permissions: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: "Permission"
  }]
}
)

const RoleAndPermissionModel = mongoose.model("RoleAndPermission",RoleAndPermissionSchema)
module.exports=RoleAndPermissionModel