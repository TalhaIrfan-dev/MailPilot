import fs from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { dataDirectory, dataFiles, uploadsDirectory } from "../config/paths.js";

const writeQueues = new Map();

const defaultData = {
  [dataFiles.recipients]: [],
  [dataFiles.groups]: [],
  [dataFiles.imports]: [],
  [dataFiles.templates]: [],
  [dataFiles.drafts]: [],
  [dataFiles.emailHistory]: [],
  [dataFiles.emailBatches]: [],
  [dataFiles.emailQueue]: [],
  [dataFiles.scheduledEmails]: [],
  [dataFiles.attachments]: [],
  [dataFiles.settings]: {
    senderName: "MailPilot",
    signature: "",
    sendingDelayMs: 1000,
    sendingDelayMode: "fixed",
    sendingDelayMin: 30,
    sendingDelayMax: 120,
    sendingDelayUnit: "seconds",
    maximumBatchSize: 50,
    maximumAttachmentSizeMb: 10,
    theme: "system"
  }
};

function resolveDataFile(fileName) {
  if (!Object.values(dataFiles).includes(fileName)) throw new Error("Unknown application data file.");
  return path.join(dataDirectory, fileName);
}

async function withFileLock(filePath, operation) {
  const previous = writeQueues.get(filePath) || Promise.resolve();
  const current = previous.catch(() => {}).then(operation);
  writeQueues.set(filePath, current);
  try { return await current; }
  finally { if (writeQueues.get(filePath) === current) writeQueues.delete(filePath); }
}

async function writeAtomically(filePath, value) {
  const temporaryPath = `${filePath}.${process.pid}.${randomUUID()}.tmp`;
  try {
    await fs.writeFile(temporaryPath, JSON.stringify(value, null, 2) + "\n", { encoding: "utf8", flag: "wx" });
    await fs.rename(temporaryPath, filePath);
  } catch (error) {
    await fs.rm(temporaryPath, { force: true }).catch(() => {});
    throw error;
  }
}

export async function initializeStorage() {
  await fs.mkdir(dataDirectory, { recursive: true });
  await fs.mkdir(uploadsDirectory, { recursive: true });
  const uploadFolders = ["excel", "cv", "transcripts", "certificates", "motivation-letters", "other"];
  await Promise.all(uploadFolders.map((folder) => fs.mkdir(path.join(uploadsDirectory, folder), { recursive: true })));
  for (const [fileName, initialValue] of Object.entries(defaultData)) {
    const filePath = resolveDataFile(fileName);
    try {
      await fs.writeFile(filePath, JSON.stringify(initialValue, null, 2) + "\n", { encoding: "utf8", flag: "wx" });
    } catch (error) { if (error.code !== "EEXIST") throw error; }
  }

  // Backfill outreach metadata for contacts created before Smart Contact Management.
  const recipientsPath = resolveDataFile(dataFiles.recipients);
  const historyPath = resolveDataFile(dataFiles.emailHistory);
  const [recipients, history] = await Promise.all([
    fs.readFile(recipientsPath, "utf8").then(JSON.parse),
    fs.readFile(historyPath, "utf8").then(JSON.parse)
  ]);
  const normalize = (value) => String(value || "").trim().toLowerCase();
  let migrated = false;
  const updatedRecipients = recipients.map((recipient) => {
    const attempts = history.filter((item) => normalize(item.recipientEmail) === normalize(recipient.email) && !item.testMode)
      .sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
    const sent = attempts.filter((item) => item.status === "sent");
    const newest = attempts[0];
    const earliestSent = sent.length ? sent[sent.length - 1] : null;
    const next = {
      ...recipient,
      importCount: Number.isFinite(Number(recipient.importCount)) ? Number(recipient.importCount) : 0,
      firstImportedAt: recipient.firstImportedAt || null,
      lastImportedAt: recipient.lastImportedAt || null,
      firstContactedAt: recipient.firstContactedAt || (earliestSent ? earliestSent.createdAt : null),
      lastContactedAt: recipient.lastContactedAt || (sent[0] ? sent[0].createdAt : null),
      totalEmailsSent: Math.max(Number(recipient.totalEmailsSent) || 0, sent.length),
      lastEmailStatus: recipient.lastEmailAttemptAt && newest && recipient.lastEmailAttemptAt > newest.createdAt
        ? recipient.lastEmailStatus : (newest ? newest.status : (recipient.lastEmailStatus || null)),
      lastEmailAttemptAt: recipient.lastEmailAttemptAt || (newest ? newest.createdAt : null),
      lastEmailError: recipient.lastEmailAttemptAt && newest && recipient.lastEmailAttemptAt > newest.createdAt
        ? recipient.lastEmailError : (newest ? (newest.error || null) : null)
    };
    if (JSON.stringify(next) !== JSON.stringify(recipient)) migrated = true;
    return next;
  });
  if (migrated) await writeAtomically(recipientsPath, updatedRecipients);
}

export async function readJson(fileName) {
  const filePath = resolveDataFile(fileName);
  try { return JSON.parse(await fs.readFile(filePath, "utf8")); }
  catch (error) {
    if (error.code !== "ENOENT") throw new Error(`Unable to read ${fileName}: ${error.message}`);
    await withFileLock(filePath, async () => {
      try { await fs.writeFile(filePath, JSON.stringify(defaultData[fileName], null, 2) + "\n", { encoding: "utf8", flag: "wx" }); }
      catch (writeError) { if (writeError.code !== "EEXIST") throw writeError; }
    });
    return JSON.parse(await fs.readFile(filePath, "utf8"));
  }
}

export async function writeJson(fileName, value) {
  const filePath = resolveDataFile(fileName);
  return withFileLock(filePath, async () => {
    try { await writeAtomically(filePath, value); }
    catch (error) { throw new Error(`Unable to save ${fileName}: ${error.message}`); }
  });
}

export async function updateJson(fileName, updater) {
  const filePath = resolveDataFile(fileName);
  return withFileLock(filePath, async () => {
    let currentValue;
    try { currentValue = JSON.parse(await fs.readFile(filePath, "utf8")); }
    catch (error) {
      if (error.code !== "ENOENT") throw new Error(`Unable to update ${fileName}: ${error.message}`);
      currentValue = defaultData[fileName];
    }
    const nextValue = await updater(currentValue);
    try { await writeAtomically(filePath, nextValue); }
    catch (error) { throw new Error(`Unable to save ${fileName}: ${error.message}`); }
    return nextValue;
  });
}
