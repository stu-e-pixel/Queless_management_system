const cloudinary = require('../config/cloudinary.config');
const logger = require('../utils/logger')
const removeCloudinaryFile = async (publicId) => {
  if (!publicId) return;

  try {
    await cloudinary.uploader.destroy(publicId);
  } catch (error) {
    logger.error("Cloudinary file deletion failed", {
      publicId,
      error: error.message,
    });
  }
};

module.exports=removeCloudinaryFile