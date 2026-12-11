import { randomUUID } from "node:crypto";
import { dataFiles } from "../config/paths.js";
import { readJson, updateJson } from "./jsonStore.js";

function fail(message, statusCode = 400) { const error = new Error(message); error.statusCode = statusCode; throw error; }
function cleanText(value) { return String(value || "").trim(); }

export async function listGroups(search = "") {
  const [groups, recipients] = await Promise.all([readJson(dataFiles.groups), readJson(dataFiles.recipients)]);
  const term = cleanText(search).toLowerCase();
  return groups.filter((group) => !term || [group.name, group.description].some((value) => cleanText(value).toLowerCase().includes(term)))
    .map((group) => ({ ...group, recipientCount: group.recipientIds.length, recipients: group.recipientIds.map((id) => recipients.find((recipient) => recipient.id === id)).filter(Boolean) }));
}
export async function getGroup(id) {
  const group = (await listGroups()).find((item) => item.id === id);
  if (!group) fail("Group not found.", 404);
  return group;
}
export async function createGroup(input) {
  const name = cleanText(input.name), description = cleanText(input.description);
  if (!name) fail("Group name is required.");
  let recipientIds = [];
  let sourceImportId = null;
  let sourceType = "custom";
  if (["new", "existing"].includes(input.smartType)) {
    const recipients = await readJson(dataFiles.recipients);
    recipientIds = recipients
      .filter((recipient) => input.smartType === "new"
        ? Boolean(recipient.firstImportId) && Number(recipient.importCount || 0) === 1
        : !recipient.firstImportId || Number(recipient.importCount || 0) > 1)
      .map((recipient) => recipient.id);
    if (!recipientIds.length) fail("There are no " + input.smartType + " recipients in the contact directory.", 409);
    sourceType = input.smartType;
  } else if (["import-new", "import-existing"].includes(input.smartType)) {
    const [imports, recipients] = await Promise.all([readJson(dataFiles.imports), readJson(dataFiles.recipients)]);
    const selectedImport = imports.find((item) => item.id === cleanText(input.importId));
    if (!selectedImport) fail("Select a valid source import.", 400);
    sourceImportId = selectedImport.id;
    sourceType = input.smartType;
    const requestedIds = input.smartType === "import-new"
      ? selectedImport.newRecipientIds || []
      : selectedImport.existingRecipientIds || [];
    const currentIds = new Set(recipients.map((recipient) => recipient.id));
    recipientIds = requestedIds.filter((id) => currentIds.has(id));
    if (!recipientIds.length) fail("The selected import has no matching recipients remaining in the directory.", 409);
  }
  const now = new Date().toISOString();
  return updateJson(dataFiles.groups, (groups) => {
    if (groups.some((group) => group.name.toLowerCase() === name.toLowerCase())) fail("A group with this name already exists.", 409);
    groups.push({ id: randomUUID(), name, description, recipientIds, sourceImportId, sourceType, createdAt: now, updatedAt: now });
    return groups;
  }).then((groups) => groups[groups.length - 1]);
}
export async function editGroup(id, input) {
  const name = cleanText(input.name), description = cleanText(input.description);
  if (!name) fail("Group name is required.");
  let updatedGroup;
  await updateJson(dataFiles.groups, (groups) => {
    const index = groups.findIndex((group) => group.id === id);
    if (index === -1) fail("Group not found.", 404);
    if (groups.some((group) => group.id !== id && group.name.toLowerCase() === name.toLowerCase())) fail("Another group already uses this name.", 409);
    updatedGroup = { ...groups[index], name, description, updatedAt: new Date().toISOString() };
    groups[index] = updatedGroup; return groups;
  });
  return updatedGroup;
}
export async function deleteGroup(id) {
  let removed = false;
  await updateJson(dataFiles.groups, (groups) => { const filtered = groups.filter((group) => group.id !== id); removed = filtered.length !== groups.length; return filtered; });
  if (!removed) fail("Group not found.", 404);
  return true;
}
export async function addRecipientsToGroup(id, recipientIds) {
  if (!Array.isArray(recipientIds) || !recipientIds.length) fail("Select at least one recipient.");
  const uniqueIds = [...new Set(recipientIds.map(cleanText).filter(Boolean))];
  const recipients = await readJson(dataFiles.recipients), existingIds = new Set(recipients.map((recipient) => recipient.id));
  if (uniqueIds.some((recipientId) => !existingIds.has(recipientId))) fail("One or more selected recipients do not exist.", 404);
  let updatedGroup;
  await updateJson(dataFiles.groups, (groups) => {
    const group = groups.find((item) => item.id === id);
    if (!group) fail("Group not found.", 404);
    group.recipientIds = [...new Set([...group.recipientIds, ...uniqueIds])];
    group.updatedAt = new Date().toISOString(); updatedGroup = group; return groups;
  });
  return getGroup(updatedGroup.id);
}
export async function removeRecipientFromGroup(id, recipientId) {
  let found = false;
  await updateJson(dataFiles.groups, (groups) => {
    const group = groups.find((item) => item.id === id);
    if (!group) fail("Group not found.", 404);
    const nextIds = group.recipientIds.filter((value) => value !== recipientId);
    found = nextIds.length !== group.recipientIds.length; group.recipientIds = nextIds; group.updatedAt = new Date().toISOString(); return groups;
  });
  if (!found) fail("Recipient is not a member of this group.", 404);
  return getGroup(id);
}
