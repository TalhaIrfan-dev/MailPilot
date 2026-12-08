import { randomUUID } from "node:crypto";
import { dataFiles } from "../config/paths.js";
import { updateJson, readJson } from "./jsonStore.js";

function fail(message, statusCode = 400) {
  const error = new Error(message);
  error.statusCode = statusCode;
  throw error;
}
function text(value) { return String(value || "").trim(); }
function validateMessage(input, isTemplate = false) {
  const subject = text(input.subject);
  const body = String(input.body || "").trim();
  if (!subject) fail("Email subject is required.");
  if (!body) fail("Email message body is required.");
  if (isTemplate && !text(input.name)) fail("Template name is required.");
  return { name: text(input.name), subject, body };
}

export async function listTemplates() {
  return readJson(dataFiles.templates);
}
export async function saveTemplate(input, id = null) {
  const values = validateMessage(input, true);
  let saved;
  await updateJson(dataFiles.templates, (items) => {
    const duplicate = items.some((item) => item.name.toLowerCase() === values.name.toLowerCase() && item.id !== id);
    if (duplicate) fail("A template with this name already exists.", 409);
    const now = new Date().toISOString();
    if (id) {
      const index = items.findIndex((item) => item.id === id);
      if (index < 0) fail("Template not found.", 404);
      saved = { ...items[index], ...values, updatedAt: now };
      items[index] = saved;
    } else {
      saved = { id: randomUUID(), ...values, createdAt: now, updatedAt: now };
      items.push(saved);
    }
    return items;
  });
  return saved;
}
export async function deleteTemplate(id) {
  let removed = false;
  await updateJson(dataFiles.templates, (items) => {
    const next = items.filter((item) => item.id !== id);
    removed = next.length !== items.length;
    return next;
  });
  if (!removed) fail("Template not found.", 404);
}
export async function listDrafts() {
  return readJson(dataFiles.drafts);
}
export async function getDraft(id) {
  const drafts = await listDrafts();
  const draft = drafts.find((item) => item.id === id);
  if (!draft) fail("Draft not found.", 404);
  return draft;
}
export async function saveDraft(input, id = null) {
  const subject = text(input.subject);
  const body = String(input.body || "").trim();
  const recipientIds = Array.isArray(input.recipientIds) ? [...new Set(input.recipientIds)] : [];
  const groupIds = Array.isArray(input.groupIds) ? [...new Set(input.groupIds)] : [];
  const attachmentIds = Array.isArray(input.attachmentIds) ? [...new Set(input.attachmentIds)] : [];
  if (!subject && !body && !recipientIds.length && !groupIds.length && !attachmentIds.length) fail("Add some content before saving a draft.");
  const recipients = await readJson(dataFiles.recipients);
  const groups = await readJson(dataFiles.groups);
  const attachments = await readJson(dataFiles.attachments);
  // Drafts should remain saveable even if a selected contact, group, or
  // attachment was deleted after it was selected. Keep only references that
  // still exist; the message content itself must never be blocked by stale IDs.
  const validRecipientIds = recipientIds.filter((value) => recipients.some((item) => item.id === value));
  const validGroupIds = groupIds.filter((value) => groups.some((item) => item.id === value));
  const validAttachmentIds = attachmentIds.filter((value) => attachments.some((item) => item.id === value));
  let saved;
  await updateJson(dataFiles.drafts, (items) => {
    const now = new Date().toISOString();
    const values = {
      subject, body, recipientIds: validRecipientIds, groupIds: validGroupIds, attachmentIds: validAttachmentIds,
      templateId: text(input.templateId) || null,
      updatedAt: now
    };
    if (id) {
      const index = items.findIndex((item) => item.id === id);
      if (index < 0) fail("Draft not found.", 404);
      saved = { ...items[index], ...values };
      items[index] = saved;
    } else {
      saved = { id: randomUUID(), ...values, createdAt: now };
      items.push(saved);
    }
    return items;
  });
  return saved;
}
export async function deleteDraft(id) {
  let removed = false;
  await updateJson(dataFiles.drafts, (items) => {
    const next = items.filter((item) => item.id !== id);
    removed = next.length !== items.length;
    return next;
  });
  if (!removed) fail("Draft not found.", 404);
}
