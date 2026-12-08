import fs from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { dataFiles, uploadsDirectory } from "../config/paths.js";
import { readJson, updateJson } from "./jsonStore.js";

function fail(message, statusCode = 400) {
  const error = new Error(message);
  error.statusCode = statusCode;
  throw error;
}

export async function listAttachments() {
  return readJson(dataFiles.attachments);
}

export async function registerAttachment(file, category = "other") {
  if (!file) fail("Choose a file to upload.");
  const allowedCategories = ["cv", "transcripts", "certificates", "motivation-letters", "other"];
  const safeCategory = allowedCategories.includes(category) ? category : "other";
  const record = {
    id: randomUUID(),
    originalName: file.originalname,
    storedName: file.filename,
    mimeType: file.mimetype,
    size: file.size,
    category: safeCategory,
    createdAt: new Date().toISOString()
  };
  await updateJson(dataFiles.attachments, (items) => [...items, record]);
  return record;
}

export async function getAttachment(id) {
  const items = await listAttachments();
  const attachment = items.find((item) => item.id === id);
  if (!attachment) fail("Attachment not found.", 404);
  return attachment;
}

export async function removeAttachment(id) {
  const attachment = await getAttachment(id);
  await updateJson(dataFiles.attachments, (items) => items.filter((item) => item.id !== id));
  await updateJson(dataFiles.drafts, (items) => items.map((draft) => ({ ...draft, attachmentIds: (draft.attachmentIds || []).filter((attachmentId) => attachmentId !== id) })));
  const filePath = path.join(uploadsDirectory, "attachments", attachment.storedName);
  await fs.rm(filePath, { force: true });
  return attachment;
}

export function attachmentPath(attachment) {
  return path.join(uploadsDirectory, "attachments", path.basename(attachment.storedName));
}
