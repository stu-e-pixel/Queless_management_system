const express = require('express');
const router = express.Router();
const AuthController= require('../../controller/Apis/AuthController');
const upload = require('../../utils/multer')
const UserSchemaValidation = require('../../Validation/UserSchemaValidation')
const validate = require('../../Validation/index');
const AuthMiddleware = require('../../middleware/AuthMiddleware');
const roleMiddleware = require('../../middleware/RoleMiddleware');

router.post("/createuser",upload.single('image'),validate(UserSchemaValidation.registerSchema),AuthController.registerUser);
router.post("/verify",AuthController.verify)
router.post("/login",validate(UserSchemaValidation.loginSchema),AuthController.login)
router.post("/logout",AuthMiddleware.verifyToken,AuthController.logout)
router.get("/refresh-token",AuthController.refreshToken);
router.get("/profile",AuthMiddleware.verifyToken,AuthController.userProfile);
router.get("/getAllUsers",AuthMiddleware.verifyToken,roleMiddleware("SUPER_ADMIN"),AuthController.getAllUsers);
router.post(
  "/reset-password/link",
  validate(UserSchemaValidation.forgetPassword),
  AuthController.resetPasswordLink
);

router.post("/resetpassword/:id/:token", AuthController.resetPassword);
router.put(
  "/update/profile/:id",
  upload.single('image'),
  AuthMiddleware.verifyToken,
  validate(UserSchemaValidation.updateProfileSchema),
  AuthController.updateprofile
);

router.patch("/change/password/:id",AuthMiddleware.verifyToken,validate(UserSchemaValidation.changePasswordSchema),AuthController.changePassword)

router.patch(
  "/users/:userId/block",
  AuthMiddleware.verifyToken,
  roleMiddleware("SUPER_ADMIN"),
  AuthController.blockUser
);

router.patch(
  "/users/:userId/unblock",
   AuthMiddleware.verifyToken,
  roleMiddleware("SUPER_ADMIN"),
  AuthController.unblockUser
);

router.patch(
  "/users/:userId/status",
   AuthMiddleware.verifyToken,
  roleMiddleware("SUPER_ADMIN"),
  AuthController.updateUserStatus
);

router.delete(
  "/users/:userId",
   AuthMiddleware.verifyToken,
  roleMiddleware("SUPER_ADMIN"),
  AuthController.deleteUser
);
router.patch("/users/retrive/:id",AuthMiddleware.verifyToken,roleMiddleware("SUPER_ADMIN"),AuthController.retriveDeletedUser)
router.delete("/users/force/:id",AuthMiddleware.verifyToken,roleMiddleware("SUPER_ADMIN"),AuthController.forceDeleteUser);

module.exports=router