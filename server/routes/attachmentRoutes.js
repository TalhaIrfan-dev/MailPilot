import { Router } from "express";
import multer from "multer";
import fs from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { uploadsDirectory } from "../config/paths.js";
import { attachmentPath, getAttachment, listAttachments, registerAttachment, removeAttachment } from "../services/attachmentService.js";

const router = Router();
const attachmentDirectory = path.join(uploadsDirectory, "attachments");
const allowed = new Set([".pdf", ".doc", ".docx", ".xls", ".xlsx", ".csv", ".txt", ".png", ".jpg", ".jpeg"]);
const upload = multer({
  storage: multer.diskStorage({
    destination: async (_req, _file, callback) => {
      try { await fs.mkdir(attachmentDirectory, { recursive: true }); callback(null, attachmentDirectory); }
      catch (error) { callback(error); }
    },
    filename: (_req, file, callback) => callback(null, randomUUID() + path.extname(file.originalname).toLowerCase())
  }),
  limits: { fileSize: 10 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, callback) => {
    const extension = path.extname(file.originalname).toLowerCase();
    if (!allowed.has(extension)) { const error = new Error("Unsupported file type. Upload PDF, DOC/DOCX, XLS/XLSX, CSV, TXT, PNG, or JPG files."); error.statusCode = 400; return callback(error); }
    callback(null, true);
  }
});

router.get("/", async (_req, res, next) => {
  try { res.json({ success: true, attachments: await listAttachments() }); }
  catch (error) { next(error); }
});
router.post("/", (req, res, next) => {
  upload.single("file")(req, res, async (uploadError) => {
    if (uploadError) return next(uploadError);
    try {
      const attachment = await registerAttachment(req.file, req.body.category);
      res.status(201).json({ success: true, attachment });
    } catch (error) {
      if (req.file?.path) await fs.rm(req.file.path, { force: true }).catch(() => {});
      next(error);
    }
  });
});
router.get("/:id/download", async (req, res, next) => {
  try {
    const attachment = await getAttachment(req.params.id);
    res.download(attachmentPath(attachment), attachment.originalName);
  } catch (error) { next(error); }
});
router.delete("/:id", async (req, res, next) => {
  try { await removeAttachment(req.params.id); res.json({ success: true }); }
  catch (error) { next(error); }
});

export default router;
