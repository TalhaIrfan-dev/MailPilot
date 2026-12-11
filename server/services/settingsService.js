import { dataFiles } from "../config/paths.js";
import { readJson, updateJson } from "./jsonStore.js";

const defaults = {
  senderName: "MailPilot",
  signature: "",
  sendingDelayMs: 1000,
  sendingDelayMode: "fixed",
  sendingDelayMin: 30,
  sendingDelayMax: 120,
  sendingDelayUnit: "seconds",
  maximumBatchSize: 100,
  maximumAttachmentSizeMb: 10,
  theme: "system"
};
const delayUnits = { seconds: 1000, minutes: 60000, hours: 3600000 };
const MAX_RANDOM_DELAY_MS = 24 * 60 * 60 * 1000;

function invalid(message) { const error = new Error(message); error.statusCode = 400; throw error; }

export async function getSettings() {
  return { ...defaults, ...(await readJson(dataFiles.settings)) };
}

export function resolveSendingDelay(settings = {}) {
  if (settings.sendingDelayMode !== "random") {
    const configuredDelay = Number(settings.sendingDelayMs ?? defaults.sendingDelayMs);
    return {
      delayMode: "fixed",
      delayMs: Number.isFinite(configuredDelay) ? Math.max(0, Math.min(60000, configuredDelay)) : defaults.sendingDelayMs,
      delayMinMs: null,
      delayMaxMs: null
    };
  }

  const unit = delayUnits[settings.sendingDelayUnit] ? settings.sendingDelayUnit : defaults.sendingDelayUnit;
  const multiplier = delayUnits[unit];
  const min = Number(settings.sendingDelayMin);
  const max = Number(settings.sendingDelayMax);
  if (!Number.isInteger(min) || !Number.isInteger(max) || min < 0 || max < min || max * multiplier > MAX_RANDOM_DELAY_MS) {
    invalid("Randomized delay must use whole numbers, with a minimum no greater than the maximum and a maximum of 24 hours.");
  }
  return {
    delayMode: "random",
    delayMs: null,
    delayMinMs: min * multiplier,
    delayMaxMs: max * multiplier
  };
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
    if (!Number.isInteger(value) || value < 0 || value > 60000) invalid("Fixed sending delay must be between 0 and 60000 milliseconds.");
    next.sendingDelayMs = value;
  }
  if (input.sendingDelayMode !== undefined) {
    if (!["fixed", "random"].includes(input.sendingDelayMode)) invalid("Sending delay mode must be fixed or random.");
    next.sendingDelayMode = input.sendingDelayMode;
  }
  if (input.sendingDelayMin !== undefined) next.sendingDelayMin = Number(input.sendingDelayMin);
  if (input.sendingDelayMax !== undefined) next.sendingDelayMax = Number(input.sendingDelayMax);
  if (input.sendingDelayUnit !== undefined) {
    if (!Object.hasOwn(delayUnits, input.sendingDelayUnit)) invalid("Randomized delay unit must be seconds, minutes, or hours.");
    next.sendingDelayUnit = input.sendingDelayUnit;
  }
  if (["sendingDelayMin", "sendingDelayMax", "sendingDelayUnit", "sendingDelayMode"].some((key) => input[key] !== undefined)) {
    resolveSendingDelay(next);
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
