const cloudinary = require('../config/cloudinary.config');
const logger = require('../utils/logger')
const cleanupUploadedFiles = async (files = []) => {
  for (const file of files) {
    try {
      if (file?.filename) {
        await cloudinary.uploader.destroy(file.filename);
      }
    } catch (error) {
      logger.error("Uploaded file cleanup failed", {
        publicId: file?.filename,
        error: error.message,
      });
    }
  }
};

module.exports=cleanupUploadedFiles