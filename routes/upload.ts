import crypto from "crypto";
import fs from "fs";
import path from "path";
import multer from "multer";
import { Router, Response } from "express";
import { authenticate, AuthRequest } from "../lib/auth.middleware.js";
import { uploadLimiter } from "../lib/rateLimiter.js";
import { addMediaAsset } from "../lib/mediaDb.js";
import { PhotoQueueFullError, readUploadedType, removePhotoDetails } from "../lib/uploadedFile.js";

const router = Router();

const uploadDir = path.join(process.cwd(), "uploads");
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadDir),
  // The folder is public: until the content was checked, the file has a name without a type.
  filename: (_req, _file, cb) => cb(null, crypto.randomUUID()),
});

// Allow larger media uploads for Explorer videos.
const upload = multer({ storage, limits: { fileSize: 512 * 1024 * 1024 } });

router.post("/", uploadLimiter, authenticate, upload.single("file"), async (req: AuthRequest, res: Response) => {
  if (!req.file) return res.status(400).json({ error: "No file" });
  const file = req.file;
  let busy = false;
  const type = await readUploadedType(file.path)
    .then((found) => found && removePhotoDetails(file.path, found))
    .catch((err: unknown) => {
      busy = err instanceof PhotoQueueFullError;
      return null;
    });
  if (!type) {
    await fs.promises.rm(file.path, { force: true });
    if (busy) return res.status(503).json({ code: "BUSY", error: "Many photos are being saved. Try again in a minute." });
    return res.status(415).json({
      code: "FILE_TYPE_NOT_ALLOWED",
      error: "Only photos, videos (MP4, MOV, WebM) and PDF files can be uploaded.",
    });
  }
  // The type in the name decides how a browser opens the file, so it comes from the content.
  const fileName = `${req.file.filename}.${type.extension}`;
  const storagePath = path.join(uploadDir, fileName);
  try {
    await fs.promises.rename(req.file.path, storagePath);
  } catch (err) {
    console.error("Failed to save an upload:", err);
    await fs.promises.rm(req.file.path, { force: true });
    return res.status(500).json({ error: "The file could not be saved" });
  }
  const publicPath = `/uploads/${fileName}`;
  try {
    await addMediaAsset({
      uploaderId: req.user?.userId || null,
      url: publicPath,
      storagePath,
      fileName,
      mimeType: type.mimeType,
      fileSizeBytes: (await fs.promises.stat(storagePath)).size,
      metadata: { originalName: req.file.originalname },
    });
  } catch (err) {
    console.warn("media-db insert failed (non-fatal):", err);
  }
  res.json({ url: publicPath, path: publicPath });
});

export default router;
