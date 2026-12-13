import { randomUUID } from "node:crypto";
import { dataFiles } from "../config/paths.js";
import { readJson, updateJson } from "./jsonStore.js";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export function normalizeEmail(value) { return String(value || "").trim().toLowerCase(); }

function getOutreachMetadata(email, history) {
  const attempts = history.filter((item) => normalizeEmail(item.recipientEmail) === normalizeEmail(email) && !item.testMode)
    .sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
  const sent = attempts.filter((item) => item.status === "sent");
  return {
    firstContactedAt: sent.length ? sent[sent.length - 1].createdAt : null,
    lastContactedAt: sent.length ? sent[0].createdAt : null,
    totalEmailsSent: sent.length,
    lastEmailStatus: attempts.length ? attempts[0].status : null,
    lastEmailAttemptAt: attempts.length ? attempts[0].createdAt : null,
    lastEmailError: attempts.length ? (attempts[0].error || null) : null
  };
}

export function validateRecipient(input) {
  const name = String(input.name || "").trim();
  const email = normalizeEmail(input.email);
  const backupEmail = normalizeEmail(input.backupEmail);
  const organization = String(input.organization || "").trim();
  const country = String(input.country || "").trim();
  const category = String(input.category || "").trim();
  const notes = String(input.notes || "").trim();
  if (!name) return { valid: false, message: "Name is required." };
  if (!EMAIL_PATTERN.test(email)) return { valid: false, message: "Enter a valid email address." };
  if (backupEmail && !EMAIL_PATTERN.test(backupEmail)) return { valid: false, message: "Enter a valid backup email address." };
  return { valid: true, recipient: { name, email, backupEmail, organization, country, category, notes } };
}

export async function listRecipients(search = "", filters = {}) {
  const recipients = await readJson(dataFiles.recipients);
  const term = String(search).trim().toLowerCase();
  return recipients.filter((recipient) => {
    const matchesSearch = !term || [recipient.name, recipient.email, recipient.backupEmail, recipient.organization, recipient.country, recipient.category, recipient.notes]
      .some((value) => String(value || "").toLowerCase().includes(term));
    const outreach = recipient.lastEmailStatus === "failed" ? "failed" : recipient.totalEmailsSent > 0 ? "contacted" : "never_contacted";
    const matchesOutreach = !filters.outreach || filters.outreach === "all" || filters.outreach === outreach;
    const matchesCountry = !filters.country || String(recipient.country || "").toLowerCase().includes(String(filters.country).trim().toLowerCase());
    const matchesImport = !filters.importStatus || filters.importStatus === "all" ||
      (filters.importStatus === "new" ? Boolean(recipient.firstImportId) && (recipient.importCount || 0) === 1 : !recipient.firstImportId || (recipient.importCount || 0) > 1);
    return matchesSearch && matchesOutreach && matchesImport && matchesCountry;
  });
}

export async function createRecipient(input) {
  const validation = validateRecipient(input);
  if (!validation.valid) { const error = new Error(validation.message); error.statusCode = 400; throw error; }
  const now = new Date().toISOString();
  const outreach = getOutreachMetadata(validation.recipient.email, await readJson(dataFiles.emailHistory));
  return updateJson(dataFiles.recipients, (recipients) => {
    if (recipients.some((item) => normalizeEmail(item.email) === validation.recipient.email)) {
      const error = new Error("A recipient with this email address already exists."); error.statusCode = 409; throw error;
    }
    recipients.push({ id: randomUUID(), ...validation.recipient, importCount: 0, firstImportedAt: null, lastImportedAt: null, ...outreach, createdAt: now, updatedAt: now });
    return recipients;
  }).then((recipients) => recipients[recipients.length - 1]);
}

export async function editRecipient(id, input) {
  const validation = validateRecipient(input);
  if (!validation.valid) { const error = new Error(validation.message); error.statusCode = 400; throw error; }
  let updatedRecipient;
  await updateJson(dataFiles.recipients, (recipients) => {
    const index = recipients.findIndex((item) => item.id === id);
    if (index === -1) { const error = new Error("Recipient not found."); error.statusCode = 404; throw error; }
    if (recipients.some((item) => item.id !== id && normalizeEmail(item.email) === validation.recipient.email)) {
      const error = new Error("Another recipient already uses this email address."); error.statusCode = 409; throw error;
    }
    updatedRecipient = { ...recipients[index], ...validation.recipient, updatedAt: new Date().toISOString() };
    recipients[index] = updatedRecipient; return recipients;
  });
  return updatedRecipient;
}

export async function removeRecipient(id) {
  let removed = false;
  await updateJson(dataFiles.recipients, (recipients) => {
    const filtered = recipients.filter((item) => item.id !== id);
    removed = filtered.length !== recipients.length; return filtered;
  });
  if (!removed) { const error = new Error("Recipient not found."); error.statusCode = 404; throw error; }
  await updateJson(dataFiles.groups, (groups) => groups.map((group) => ({ ...group, recipientIds: (group.recipientIds || []).filter((recipientId) => recipientId !== id), updatedAt: new Date().toISOString() })));
  return true;
}

export async function removeAllRecipients() {
  const recipients = await readJson(dataFiles.recipients);
  const deletedCount = recipients.length;
  await updateJson(dataFiles.recipients, () => []);
  await updateJson(dataFiles.groups, (groups) => groups.map((group) => ({ ...group, recipientIds: [], updatedAt: new Date().toISOString() })));
  return { deletedCount };
}

export async function importRecipients(rows, options = {}) {
  const groupName = String(options.groupName || "").trim();
  const groupMode = options.groupMode || (options.createGroup ? "create" : "none");
  if (groupMode === "create" || options.createGroup) {
    if (!groupName) { const error = new Error("Enter a name for the import group."); error.statusCode = 400; throw error; }
    const groups = await readJson(dataFiles.groups);
    if (groups.some((group) => group.name.toLowerCase() === groupName.toLowerCase())) {
      const error = new Error("A group with this name already exists."); error.statusCode = 409; throw error;
    }
    if (!["all", "new", "existing"].includes(options.groupScope || "all")) {
      const error = new Error("Choose valid group membership."); error.statusCode = 400; throw error;
    }
  } else if (groupMode === "existing") {
    const groups = await readJson(dataFiles.groups);
    if (!groups.some((group) => group.id === cleanText(options.groupId))) { const error = new Error("Select a valid existing group."); error.statusCode = 400; throw error; }
    if (!["all", "new", "existing"].includes(options.groupScope || "all")) { const error = new Error("Choose valid group membership."); error.statusCode = 400; throw error; }
  }
  const now = new Date().toISOString();
  const emailHistory = await readJson(dataFiles.emailHistory);
  const importId = randomUUID();
  const result = { importId, imported: 0, newCount: 0, existingCount: 0, duplicates: 0, invalid: 0, updated: 0, newRecipientIds: [], existingRecipientIds: [], recipients: [] };
  await updateJson(dataFiles.recipients, (existing) => {
    const byEmail = new Map(existing.map((item) => [normalizeEmail(item.email), item]));
    const seenInFile = new Set();
    for (const row of rows) {
      const validation = validateRecipient(row);
      if (!validation.valid) { result.invalid += 1; continue; }
      const contact = validation.recipient;
      if (seenInFile.has(contact.email)) { result.duplicates += 1; continue; }
      seenInFile.add(contact.email);
      const previous = byEmail.get(contact.email);
      if (previous) {
        const updated = { ...previous };
        for (const key of ["name", "backupEmail", "organization", "country", "category", "notes"]) {
          if (contact[key]) updated[key] = contact[key];
        }
        updated.firstImportedAt = previous.firstImportedAt || now;
        updated.lastImportedAt = now;
        updated.importCount = (Number(previous.importCount) || 0) + 1;
        updated.lastImportId = importId;
        updated.updatedAt = now;
        Object.assign(previous, updated);
        result.existingCount += 1;
        result.updated += 1;
        result.existingRecipientIds.push(previous.id);
        result.recipients.push(previous);
      } else {
        const recipient = { id: randomUUID(), ...contact, firstImportedAt: now, lastImportedAt: now, importCount: 1, firstImportId: importId, lastImportId: importId, ...getOutreachMetadata(contact.email, emailHistory), createdAt: now, updatedAt: now };
        existing.push(recipient); byEmail.set(contact.email, recipient);
        result.imported += 1; result.newCount += 1;
        result.newRecipientIds.push(recipient.id); result.recipients.push(recipient);
      }
    }
    return existing;
  });

  const importRecord = {
    id: importId, fileName: String(options.fileName || "Imported contacts"), createdAt: now,
    totalRows: rows.length, imported: result.imported, newCount: result.newCount,
    existingCount: result.existingCount, duplicates: result.duplicates, invalid: result.invalid,
    updated: result.updated, newRecipientIds: result.newRecipientIds, existingRecipientIds: result.existingRecipientIds,
    recipientIds: [...result.newRecipientIds, ...result.existingRecipientIds]
  };
  await updateJson(dataFiles.imports, (imports) => [importRecord, ...imports]);

  if (groupMode === "create" && groupName) {
    const scope = options.groupScope || "all";
    const memberIds = scope === "new" ? result.newRecipientIds : scope === "existing" ? result.existingRecipientIds : importRecord.recipientIds;
    await updateJson(dataFiles.groups, (groups) => {
      groups.push({ id: randomUUID(), name: groupName, description: `Created from import: ${importRecord.fileName}`, recipientIds: memberIds, sourceImportId: importId, sourceType: "import", createdAt: now, updatedAt: now });
      return groups;
    });
    result.groupCreated = true;
    result.groupName = groupName;
    result.groupRecipientCount = memberIds.length;
  } else if (groupMode === "existing") {
    const scope = options.groupScope || "all";
    const memberIds = scope === "new" ? result.newRecipientIds : scope === "existing" ? result.existingRecipientIds : importRecord.recipientIds;
    let targetGroup;
    await updateJson(dataFiles.groups, (groups) => {
      targetGroup = groups.find((group) => group.id === cleanText(options.groupId));
      if (!targetGroup) { const error = new Error("The selected group no longer exists."); error.statusCode = 404; throw error; }
      const previousIds = new Set(targetGroup.recipientIds || []);
      result.groupRecipientCount = memberIds.filter((id) => !previousIds.has(id)).length;
      targetGroup.recipientIds = [...previousIds, ...memberIds.filter((id) => !previousIds.has(id))];
      targetGroup.updatedAt = now;
      return groups;
    });
    result.groupUpdated = true;
    result.groupName = targetGroup.name;
  } else result.groupCreated = false;

  result.importRecord = importRecord;
  return result;
}

export async function recordRecipientOutreach(emailResult) {
  if (!emailResult || emailResult.testMode || !emailResult.recipientId) return;
  const attemptedAt = emailResult.createdAt || new Date().toISOString();
  await updateJson(dataFiles.recipients, (recipients) => recipients.map((recipient) => {
    if (recipient.id !== emailResult.recipientId) return recipient;
    const sent = emailResult.status === "sent";
    return {
      ...recipient,
      firstContactedAt: sent ? (recipient.firstContactedAt || attemptedAt) : recipient.firstContactedAt || null,
      lastContactedAt: sent ? attemptedAt : recipient.lastContactedAt || null,
      totalEmailsSent: (Number(recipient.totalEmailsSent) || 0) + (sent ? 1 : 0),
      lastEmailStatus: emailResult.status,
      lastEmailAttemptAt: attemptedAt,
      lastEmailError: sent ? null : (emailResult.error || "Email sending failed."),
      updatedAt: attemptedAt
    };
  }));
}

export async function listImports() { return readJson(dataFiles.imports); }
