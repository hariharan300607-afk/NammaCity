const crypto = require("crypto");
const fs = require("fs/promises");
const path = require("path");
const multer = require("multer");
const cloudinary = require("cloudinary").v2;
const ApiError = require("./ApiError");

const allowedExtensions = {
  "image/jpeg": [".jpg", ".jpeg"],
  "image/png": [".png"],
  "image/webp": [".webp"]
};

const hasAllowedImageMetadata = (file) => {
  const extensions = allowedExtensions[file.mimetype];
  return Boolean(extensions && extensions.includes(path.extname(file.originalname || "").toLowerCase()));
};

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024,
    files: 5,
    fields: 20,
    parts: 25,
    fieldNameSize: 100,
    fieldSize: 64 * 1024
  },
  fileFilter: (req, file, callback) => {
    if (!hasAllowedImageMetadata(file)) {
      return callback(new ApiError(400, "Use a matching JPEG, PNG, or WebP file extension and content type."));
    }
    callback(null, true);
  }
});

const imageExtension = (buffer) => {
  if (buffer.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return ".jpg";
  if (buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) return ".png";
  if (buffer.subarray(0, 4).toString() === "RIFF" && buffer.subarray(8, 12).toString() === "WEBP") {
    return ".webp";
  }
  return null;
};

const uploadToCloudinary = (buffer) =>
  new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder: process.env.CLOUDINARY_FOLDER || "nammacity", resource_type: "image" },
      (error, result) => {
        if (error || typeof result?.secure_url !== "string") {
          return reject(new ApiError(502, "Image upload failed."));
        }
        resolve(result.secure_url);
      }
    );
    stream.end(buffer);
  });

const storeImage = async (file) => {
  const extension = imageExtension(file.buffer);
  if (
    !hasAllowedImageMetadata(file) ||
    !extension ||
    !allowedExtensions[file.mimetype].includes(extension)
  ) {
    throw new ApiError(400, "The uploaded file is not a supported image.");
  }

  if (process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET) {
    cloudinary.config({
      cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
      api_key: process.env.CLOUDINARY_API_KEY,
      api_secret: process.env.CLOUDINARY_API_SECRET
    });
    return uploadToCloudinary(file.buffer);
  }

  if (process.env.NODE_ENV === "production") {
    throw new ApiError(503, "Image uploads are not configured for production.");
  }

  const filename = `${crypto.randomBytes(16).toString("hex")}${extension}`;
  const uploadDirectory = path.join(__dirname, "..", "..", "uploads");
  await fs.mkdir(uploadDirectory, { recursive: true });
  await fs.writeFile(path.join(uploadDirectory, filename), file.buffer, { flag: "wx" });
  return `/uploads/${filename}`;
};

module.exports = { upload, storeImage, imageExtension, hasAllowedImageMetadata };
