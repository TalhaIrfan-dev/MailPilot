import { randomUUID } from "node:crypto";
import { env } from "../config/env.js";
import { dataFiles } from "../config/paths.js";
import { readJson, updateJson } from "./jsonStore.js";
import { resolveMessage } from "./emailService.js";
import { createQueueBatchFromResolved } from "./emailQueueService.js";
import { getSettings, resolveSendingDelay } from "./settingsService.js";

let timer = null;
let checking = false;
function fail(message, statusCode = 400) { const error = new Error(message); error.statusCode = statusCode; throw error; }
const timestamp = () => new Date().toISOString();

export async function createScheduledEmail(input) {
  const scheduledAt = new Date(input.scheduledAt);
  if (!input.scheduledAt || Number.isNaN(scheduledAt.getTime())) fail("Choose a valid scheduled date and time.");
  if (scheduledAt.getTime() <= Date.now() + 5000) fail("Scheduled time must be at least 5 seconds in the future.");
  const resolved = await resolveMessage(input, { allowMoreRecipients: true });
  const delayConfig = resolveSendingDelay(await getSettings());
  const job = {
    id: randomUUID(), subject: resolved.subject, body: resolved.body,
    recipients: resolved.selected.map((recipient) => ({
      id: recipient.id, name: recipient.name, email: recipient.email,
      organization: recipient.organization || ""
    })),
    attachments: resolved.attachments, delayConfig, scheduledAt: scheduledAt.toISOString(),
    status: "scheduled", queueBatchId: null, createdAt: timestamp(), updatedAt: timestamp()
  };
  await updateJson(dataFiles.scheduledEmails, (items) => [job, ...items]);
  return job;
}
export async function listScheduledEmails() {
  return readJson(dataFiles.scheduledEmails);
}
export async function getScheduledEmail(id) {
  const job = (await readJson(dataFiles.scheduledEmails)).find((item) => item.id === id);
  if (!job) fail("Scheduled email not found.", 404);
  return job;
}
export async function cancelScheduledEmail(id) {
  let result;
  await updateJson(dataFiles.scheduledEmails, (items) => {
    const index = items.findIndex((item) => item.id === id);
    if (index < 0) fail("Scheduled email not found.", 404);
    if (items[index].status !== "scheduled") fail("Only an upcoming scheduled email can be cancelled.", 409);
    result = { ...items[index], status: "cancelled", cancelledAt: timestamp(), updatedAt: timestamp() };
    items[index] = result;
    return items;
  });
  return result;
}
async function processDueJobs() {
  if (checking) return;
  checking = true;
  try {
    const dueJobs = (await readJson(dataFiles.scheduledEmails)).filter((item) =>
      ["scheduled", "processing"].includes(item.status) && new Date(item.scheduledAt).getTime() <= Date.now()
    );
    for (const job of dueJobs) {
      await updateJson(dataFiles.scheduledEmails, (items) => items.map((item) =>
        item.id === job.id && item.status === "scheduled"
          ? { ...item, status: "processing", updatedAt: timestamp() }
          : item
      ));
      const current = await getScheduledEmail(job.id);
      if (["queued", "cancelled"].includes(current.status)) continue;
      const resolved = {
        subject: current.subject, body: current.body,
        selected: current.recipients, attachments: current.attachments
      };
      const batch = await createQueueBatchFromResolved(resolved, undefined, current.id, "automatic", current.delayConfig || null);
      await updateJson(dataFiles.scheduledEmails, (items) => items.map((item) =>
        item.id === current.id
          ? { ...item, status: "queued", queueBatchId: batch.id, queuedAt: timestamp(), updatedAt: timestamp() }
          : item
      ));
    }
  } catch (error) {
    console.error("MailPilot scheduled email worker error:", error);
  } finally {
    checking = false;
  }
}
export async function initializeEmailScheduler() {
  await updateJson(dataFiles.scheduledEmails, (items) => items.map((item) =>
    item.status === "processing" ? { ...item, updatedAt: timestamp() } : item
  ));
  await processDueJobs();
  if (!timer) timer = setInterval(processDueJobs, env.emailSchedulerIntervalMs);
}
