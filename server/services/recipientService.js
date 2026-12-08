import { randomUUID } from "node:crypto";
import { dataFiles } from "../config/paths.js";
import { readJson, updateJson } from "./jsonStore.js";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizeEmail(value) {
  return String(value || "").trim().toLowerCase();
}

export function validateRecipient(input) {
  const name = String(input.name || "").trim();
  const email = normalizeEmail(input.email);
  const backupEmail = normalizeEmail(input.backupEmail);
  const organization = String(input.organization || "").trim();
  const category = String(input.category || "").trim();
  const notes = String(input.notes || "").trim();

  if (!name) return { valid: false, message: "Name is required." };
  if (!EMAIL_PATTERN.test(email)) return { valid: false, message: "Enter a valid email address." };
  if (backupEmail && !EMAIL_PATTERN.test(backupEmail)) return { valid: false, message: "Enter a valid backup email address." };

  return {
    valid: true,
    recipient: { name, email, backupEmail, organization, category, notes }
  };
}

export async function listRecipients(search = "") {
  const recipients = await readJson(dataFiles.recipients);
  const term = String(search).trim().toLowerCase();
  if (!term) return recipients;

  return recipients.filter((recipient) =>
    [recipient.name, recipient.email, recipient.backupEmail, recipient.organization, recipient.category, recipient.notes]
      .some((value) => String(value || "").toLowerCase().includes(term))
  );
}

export async function createRecipient(input) {
  const validation = validateRecipient(input);
  if (!validation.valid) {
    const error = new Error(validation.message);
    error.statusCode = 400;
    throw error;
  }

  return updateJson(dataFiles.recipients, (recipients) => {
    if (recipients.some((item) => normalizeEmail(item.email) === validation.recipient.email)) {
      const error = new Error("A recipient with this email address already exists.");
      error.statusCode = 409;
      throw error;
    }

    const recipient = {
      id: randomUUID(),
      ...validation.recipient,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    recipients.push(recipient);
    return recipients;
  }).then((recipients) => recipients[recipients.length - 1]);
}

export async function editRecipient(id, input) {
  const validation = validateRecipient(input);
  if (!validation.valid) {
    const error = new Error(validation.message);
    error.statusCode = 400;
    throw error;
  }

  let updatedRecipient;
  await updateJson(dataFiles.recipients, (recipients) => {
    const index = recipients.findIndex((item) => item.id === id);
    if (index === -1) {
      const error = new Error("Recipient not found.");
      error.statusCode = 404;
      throw error;
    }

    const duplicate = recipients.some((item) =>
      item.id !== id && normalizeEmail(item.email) === validation.recipient.email
    );
    if (duplicate) {
      const error = new Error("Another recipient already uses this email address.");
      error.statusCode = 409;
      throw error;
    }

    updatedRecipient = {
      ...recipients[index],
      ...validation.recipient,
      updatedAt: new Date().toISOString()
    };
    recipients[index] = updatedRecipient;
    return recipients;
  });
  return updatedRecipient;
}

export async function removeRecipient(id) {
  let removed = false;
  await updateJson(dataFiles.recipients, (recipients) => {
    const filtered = recipients.filter((item) => item.id !== id);
    removed = filtered.length !== recipients.length;
    return filtered;
  });

  if (!removed) {
    const error = new Error("Recipient not found.");
    error.statusCode = 404;
    throw error;
  }

  await updateJson(dataFiles.groups, (groups) => groups.map((group) => {
    const recipientIds = group.recipientIds.filter((recipientId) => recipientId !== id);
    return recipientIds.length === group.recipientIds.length
      ? group
      : { ...group, recipientIds, updatedAt: new Date().toISOString() };
  }));

  return true;
}

export async function importRecipients(rows) {
  const result = { imported: 0, duplicates: 0, invalid: 0, recipients: [] };

  await updateJson(dataFiles.recipients, (existing) => {
    const knownEmails = new Set(existing.map((item) => normalizeEmail(item.email)));

    for (const row of rows) {
      const validation = validateRecipient(row);
      if (!validation.valid) {
        result.invalid += 1;
        continue;
      }

      if (knownEmails.has(validation.recipient.email)) {
        result.duplicates += 1;
        continue;
      }

      const recipient = {
        id: randomUUID(),
        ...validation.recipient,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      knownEmails.add(recipient.email);
      existing.push(recipient);
      result.recipients.push(recipient);
      result.imported += 1;
    }

    return existing;
  });

  return result;
}
