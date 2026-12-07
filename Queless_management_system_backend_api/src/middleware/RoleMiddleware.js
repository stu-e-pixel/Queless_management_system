const statuscode = require('../utils/statuscode');

const roleMiddleware = (...allowedRoles)=>{
    return(req,res,next)=>{
        if(!req.account){
            return res.status(statuscode.UNAUTHORIZED).json({
                status:false,
                message:"Unauthorized"
            })
        }
        if(!allowedRoles.includes(req.account.platformRole)){
            return res.status(statuscode.NOT_FOUND).json({
                status:false,
                message:"Access Denied"
            })
        }

        next();
    }
    
}

module.exports=roleMiddleware