import nodemailer from "nodemailer";
import { randomUUID } from "node:crypto";
import path from "node:path";
import { env } from "../config/env.js";
import { dataFiles, uploadsDirectory } from "../config/paths.js";
import { readJson, updateJson } from "./jsonStore.js";

function fail(message, statusCode = 400) { const error = new Error(message); error.statusCode = statusCode; throw error; }
function personalize(value, recipient) {
  return String(value || "")
    .replace(/{{\s*name\s*}}/gi, recipient.name || "")
    .replace(/{{\s*email\s*}}/gi, recipient.email || "")
    .replace(/{{\s*organization\s*}}/gi, recipient.organization || "");
}
function createTransport() {
  if (env.emailTransport === "json") return nodemailer.createTransport({ jsonTransport: true });
  if (env.emailTransport !== "smtp") fail("EMAIL_TRANSPORT must be either json or smtp.", 500);
  if (!env.smtpHost || !env.smtpUser || !env.smtpPass || !env.smtpFromEmail) {
    fail("SMTP is not configured. Complete SMTP_HOST, SMTP_USER, SMTP_PASS, and SMTP_FROM_EMAIL in server/.env.", 503);
  }
  return nodemailer.createTransport({
    host: env.smtpHost, port: env.smtpPort, secure: env.smtpSecure,
    auth: { user: env.smtpUser, pass: env.smtpPass }
  });
}
export async function resolveMessage(input, { allowMoreRecipients = false } = {}) {
  let source = input;
  if (input.draftId) {
    const drafts = await readJson(dataFiles.drafts);
    source = drafts.find((item) => item.id === input.draftId);
    if (!source) fail("Draft not found.", 404);
  }
  const subject = String(source.subject || "").trim();
  const body = String(source.body || "").trim();
  if (!subject || !body) fail("Email subject and message body are required.");
  const recipients = await readJson(dataFiles.recipients);
  const groups = await readJson(dataFiles.groups);
  const ids = new Set(Array.isArray(source.recipientIds) ? source.recipientIds : []);
  for (const groupId of (Array.isArray(source.groupIds) ? source.groupIds : [])) {
    const group = groups.find((item) => item.id === groupId);
    if (!group) fail("A selected recipient group no longer exists.", 404);
    (group.recipientIds || []).forEach((id) => ids.add(id));
  }
  const selected = recipients.filter((item) => ids.has(item.id));
  if (!selected.length) fail("Select at least one recipient or recipient group.");
  if (!allowMoreRecipients && selected.length > 100) fail("A single send request is limited to 100 recipients. Use the sending queue for larger campaigns.");
  const attachmentIds = [...new Set(Array.isArray(source.attachmentIds) ? source.attachmentIds : [])];
  const metadata = await readJson(dataFiles.attachments);
  const attachments = attachmentIds.map((id) => {
    const item = metadata.find((file) => file.id === id);
    if (!item) fail("A selected attachment no longer exists.", 404);
    return { filename: item.originalName, path: path.join(uploadsDirectory, "attachments", path.basename(item.storedName)) };
  });
  return { subject, body, selected, attachments };
}

export async function sendIndividualEmails(input) {
  const { subject, body, selected, attachments } = await resolveMessage(input);
  const testMode = env.emailTransport === "json";
  const transport = createTransport();
  const batchId = randomUUID();
  const results = [];
  for (const recipient of selected) {
    const mail = {
      from: { name: env.smtpFromName, address: testMode ? (env.smtpFromEmail || "test@mailpilot.local") : env.smtpFromEmail },
      to: recipient.email,
      subject: personalize(subject, recipient),
      text: personalize(body, recipient),
      attachments
    };
    try {
      const info = await transport.sendMail(mail);
      results.push({
        id: randomUUID(), batchId, recipientId: recipient.id, recipientEmail: recipient.email,
        recipientName: recipient.name, subject: mail.subject, status: "sent",
        testMode, messageId: info.messageId || null, accepted: info.accepted || [],
        createdAt: new Date().toISOString()
      });
    } catch (error) {
      results.push({
        id: randomUUID(), batchId, recipientId: recipient.id, recipientEmail: recipient.email,
        recipientName: recipient.name, subject: mail.subject, status: "failed",
        testMode, error: error.message, createdAt: new Date().toISOString()
      });
    }
  }
  await updateJson(dataFiles.emailHistory, (items) => [...results, ...items]);
  await updateJson(dataFiles.emailBatches, (items) => [{
    id: batchId, total: results.length,
    sent: results.filter((item) => item.status === "sent").length,
    failed: results.filter((item) => item.status === "failed").length,
    testMode, createdAt: new Date().toISOString()
  }, ...items]);
  return {
    batchId, testMode, total: results.length,
    sent: results.filter((item) => item.status === "sent").length,
    failed: results.filter((item) => item.status === "failed").length,
    results
  };
}


export async function sendQueuedMessage(batchId, recipient, subject, body, attachments) {
  const testMode = env.emailTransport === "json";
  const mail = {
    from: { name: env.smtpFromName, address: testMode ? (env.smtpFromEmail || "test@mailpilot.local") : env.smtpFromEmail },
    to: recipient.email,
    subject: personalize(subject, recipient),
    text: personalize(body, recipient),
    attachments
  };
  const createdAt = new Date().toISOString();
  try {
    const transport = createTransport();
    const info = await transport.sendMail(mail);
    return {
      id: randomUUID(), batchId, recipientId: recipient.id, recipientEmail: recipient.email,
      recipientName: recipient.name, subject: mail.subject, status: "sent", testMode,
      messageId: info.messageId || null, accepted: info.accepted || [], createdAt
    };
  } catch (error) {
    return {
      id: randomUUID(), batchId, recipientId: recipient.id, recipientEmail: recipient.email,
      recipientName: recipient.name, subject: mail.subject, status: "failed", testMode,
      error: error.message, createdAt
    };
  }
}

export async function getEmailHistory() { return readJson(dataFiles.emailHistory); }
export async function getEmailBatches() { return readJson(dataFiles.emailBatches); }
