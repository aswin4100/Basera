const { CloudinaryStorage } = require("multer-storage-cloudinary-v2");
const cloudinary = require("cloudinary").v2;
cloudinary.config({
    cloud_name: process.env.CLOUD_NAME,
    api_key: process.env.CLOUD_API_KEY,
    api_secret: process.env.CLOUD_API_SECRET
})
const storage = new CloudinaryStorage({
  cloudinary: cloudinary,
  params: {
    folder: 'basera_dev',
    allowed_formats : ["png","jpg","jpeg"],
  },
});
module.exports = {
    cloudinary,
    storage,
}