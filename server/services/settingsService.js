import { dataFiles } from "../config/paths.js";
import { readJson, updateJson } from "./jsonStore.js";

const defaults = {
  senderName: "MailPilot",
  signature: "",
  sendingDelayMs: 1000,
  maximumBatchSize: 100,
  maximumAttachmentSizeMb: 10,
  theme: "system"
};
function invalid(message) { const error = new Error(message); error.statusCode = 400; throw error; }
export async function getSettings() {
  return { ...defaults, ...(await readJson(dataFiles.settings)) };
}
export async function updateSettings(input = {}) {
  const current = await getSettings();
  const next = { ...current };
  if (input.senderName !== undefined) {
    if (typeof input.senderName !== "string" || input.senderName.trim().length > 80) invalid("Sender name must be 80 characters or fewer.");
    next.senderName = input.senderName.trim() || defaults.senderName;
  }
  if (input.signature !== undefined) {
    if (typeof input.signature !== "string" || input.signature.length > 2000) invalid("Signature must be 2000 characters or fewer.");
    next.signature = input.signature.trim();
  }
  if (input.sendingDelayMs !== undefined) {
    const value = Number(input.sendingDelayMs);
    if (!Number.isInteger(value) || value < 0 || value > 60000) invalid("Sending delay must be between 0 and 60000 milliseconds.");
    next.sendingDelayMs = value;
  }
  if (input.maximumBatchSize !== undefined) {
    const value = Number(input.maximumBatchSize);
    if (!Number.isInteger(value) || value < 1 || value > 100) invalid("Maximum batch size must be between 1 and 100.");
    next.maximumBatchSize = value;
  }
  if (input.maximumAttachmentSizeMb !== undefined) {
    const value = Number(input.maximumAttachmentSizeMb);
    if (!Number.isInteger(value) || value < 1 || value > 25) invalid("Maximum attachment size must be between 1 and 25 MB.");
    next.maximumAttachmentSizeMb = value;
  }
  if (input.theme !== undefined) {
    if (!["light", "dark", "system"].includes(input.theme)) invalid("Theme must be light, dark, or system.");
    next.theme = input.theme;
  }
  await updateJson(dataFiles.settings, () => next);
  return next;
}
