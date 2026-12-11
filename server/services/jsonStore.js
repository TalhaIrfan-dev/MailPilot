import fs from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { dataDirectory, dataFiles, uploadsDirectory } from "../config/paths.js";

const writeQueues = new Map();

const defaultData = {
  [dataFiles.recipients]: [],
  [dataFiles.groups]: [],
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
    maximumBatchSize: 100,
    maximumAttachmentSizeMb: 10,
    theme: "system"
  }
};

function resolveDataFile(fileName) {
  if (!Object.values(dataFiles).includes(fileName)) {
    throw new Error("Unknown application data file.");
  }
  return path.join(dataDirectory, fileName);
}

async function withFileLock(filePath, operation) {
  const previous = writeQueues.get(filePath) || Promise.resolve();
  const current = previous.catch(() => {}).then(operation);
  writeQueues.set(filePath, current);
  try {
    return await current;
  } finally {
    if (writeQueues.get(filePath) === current) writeQueues.delete(filePath);
  }
}

async function writeAtomically(filePath, value) {
  const temporaryPath = `${filePath}.${process.pid}.${randomUUID()}.tmp`;
  try {
    await fs.writeFile(temporaryPath, JSON.stringify(value, null, 2) + "\n", {
      encoding: "utf8",
      flag: "wx"
    });
    await fs.rename(temporaryPath, filePath);
  } catch (error) {
    await fs.rm(temporaryPath, { force: true }).catch(() => {});
    throw error;
  }
}

export async function initializeStorage() {
  await fs.mkdir(dataDirectory, { recursive: true });
  await fs.mkdir(uploadsDirectory, { recursive: true });

  const uploadFolders = [
    "excel", "cv", "transcripts", "certificates", "motivation-letters", "other"
  ];
  await Promise.all(uploadFolders.map((folder) =>
    fs.mkdir(path.join(uploadsDirectory, folder), { recursive: true })
  ));

  for (const [fileName, initialValue] of Object.entries(defaultData)) {
    const filePath = resolveDataFile(fileName);
    try {
      await fs.writeFile(filePath, JSON.stringify(initialValue, null, 2) + "\n", {
        encoding: "utf8",
        flag: "wx"
      });
    } catch (error) {
      if (error.code !== "EEXIST") throw error;
    }
  }
}

export async function readJson(fileName) {
  const filePath = resolveDataFile(fileName);
  try {
    return JSON.parse(await fs.readFile(filePath, "utf8"));
  } catch (error) {
    if (error.code !== "ENOENT") {
      throw new Error(`Unable to read ${fileName}: ${error.message}`);
    }

    await withFileLock(filePath, async () => {
      try {
        await fs.writeFile(filePath, JSON.stringify(defaultData[fileName], null, 2) + "\n", {
          encoding: "utf8",
          flag: "wx"
        });
      } catch (writeError) {
        if (writeError.code !== "EEXIST") throw writeError;
      }
    });
    return JSON.parse(await fs.readFile(filePath, "utf8"));
  }
}

export async function writeJson(fileName, value) {
  const filePath = resolveDataFile(fileName);
  return withFileLock(filePath, async () => {
    try {
      await writeAtomically(filePath, value);
    } catch (error) {
      throw new Error(`Unable to save ${fileName}: ${error.message}`);
    }
  });
}

export async function updateJson(fileName, updater) {
  const filePath = resolveDataFile(fileName);
  return withFileLock(filePath, async () => {
    let currentValue;
    try {
      currentValue = JSON.parse(await fs.readFile(filePath, "utf8"));
    } catch (error) {
      if (error.code !== "ENOENT") {
        throw new Error(`Unable to update ${fileName}: ${error.message}`);
      }
      currentValue = defaultData[fileName];
    }

    const nextValue = await updater(currentValue);
    try {
      await writeAtomically(filePath, nextValue);
    } catch (error) {
      throw new Error(`Unable to save ${fileName}: ${error.message}`);
    }
    return nextValue;
  });
}
