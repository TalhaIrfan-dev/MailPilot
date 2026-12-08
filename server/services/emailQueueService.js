import { randomUUID } from "node:crypto";
import { env } from "../config/env.js";
import { dataFiles } from "../config/paths.js";
import { readJson, updateJson } from "./jsonStore.js";
import { resolveMessage, sendQueuedMessage } from "./emailService.js";

let workerRunning = false;
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
function fail(message, statusCode = 400) { const error = new Error(message); error.statusCode = statusCode; throw error; }

async function updateBatch(batchId, updater) {
  let updated;
  await updateJson(dataFiles.emailQueue, (batches) => {
    const index = batches.findIndex((item) => item.id === batchId);
    if (index < 0) fail("Queue batch not found.", 404);
    updated = updater(batches[index]);
    batches[index] = updated;
    return batches;
  });
  return updated;
}
function summarize(batch) {
  const counts = batch.items.reduce((result, item) => {
    result[item.status] = (result[item.status] || 0) + 1;
    return result;
  }, {});
  return { ...batch, queued: counts.queued || 0, sending: counts.sending || 0, sent: counts.sent || 0, failed: counts.failed || 0, completed: (counts.sent || 0) + (counts.failed || 0) };
}
async function runWorker() {
  if (workerRunning) return;
  workerRunning = true;
  try {
    while (true) {
      const batches = await readJson(dataFiles.emailQueue);
      const batch = batches.find((item) => item.status === "queued" || item.status === "sending");
      if (!batch) break;
      if (batch.status === "paused") continue;
      const next = batch.items.find((item) => item.status === "queued");
      if (!next) {
        await updateBatch(batch.id, (current) => ({ ...current, status: current.items.some((item) => item.status === "failed") ? "completed_with_errors" : "completed", completedAt: new Date().toISOString() }));
        continue;
      }
      await updateBatch(batch.id, (current) => ({
        ...current, status: "sending",
        items: current.items.map((item) => item.id === next.id ? { ...item, status: "sending", startedAt: new Date().toISOString() } : item)
      }));
      const result = await sendQueuedMessage(batch.id, next.recipient, batch.subject, batch.body, batch.attachments);
      await updateJson(dataFiles.emailHistory, (history) => [result, ...history]);
      await updateBatch(batch.id, (current) => {
        const items = current.items.map((item) => item.id === next.id ? { ...item, ...result, status: result.status, completedAt: new Date().toISOString() } : item);
        const remaining = items.some((item) => item.status === "queued" || item.status === "sending");
        return { ...current, items, status: current.status === "paused" ? "paused" : (remaining ? "queued" : (items.some((item) => item.status === "failed") ? "completed_with_errors" : "completed")), updatedAt: new Date().toISOString(), ...(!remaining ? { completedAt: new Date().toISOString() } : {}) };
      });
      const latest = (await readJson(dataFiles.emailQueue)).find((item) => item.id === batch.id);
      if (latest?.status === "paused") continue;
      if (latest?.items.some((item) => item.status === "queued")) await wait(latest.delayMs);
    }
  } catch (error) {
    console.error("MailPilot queue worker error:", error);
  } finally {
    workerRunning = false;
    const batches = await readJson(dataFiles.emailQueue).catch(() => []);
    if (batches.some((item) => item.status === "queued" || item.status === "sending")) setTimeout(runWorker, 0);
  }
}
export async function initializeEmailQueue() {
  await updateJson(dataFiles.emailQueue, (batches) => batches.map((batch) => {
    const items = batch.items.map((item) => item.status === "sending" ? { ...item, status: "queued", recoveredAt: new Date().toISOString() } : item);
    const status = batch.status === "sending" ? "queued" : batch.status;
    return { ...batch, items, status };
  }));
  runWorker();
}
export async function createQueueBatch(input) {
  const resolved = await resolveMessage(input);
  return createQueueBatchFromResolved(resolved, input.delayMs, null);
}
export async function createQueueBatchFromResolved(resolved, delayMs, sourceScheduleId = null) {
  const preferences = await readJson(dataFiles.settings);
  const maximumBatchSize = Number(preferences.maximumBatchSize) || 50;
  if (resolved.selected.length > maximumBatchSize) {
    const error = new Error(`This workspace allows up to ${maximumBatchSize} recipients per queue batch.`);
    error.statusCode = 400;
    throw error;
  }
  if (sourceScheduleId) {
    const existing = (await readJson(dataFiles.emailQueue)).find((item) => item.sourceScheduleId === sourceScheduleId);
    if (existing) return summarize(existing);
  }
  const batchId = randomUUID();
  const attachments = resolved.attachments;
  const items = resolved.selected.map((recipient) => ({
    id: randomUUID(), recipient: { id: recipient.id, name: recipient.name, email: recipient.email, organization: recipient.organization || "" },
    recipientId: recipient.id, recipientName: recipient.name, recipientEmail: recipient.email, status: "queued", createdAt: new Date().toISOString()
  }));
  const batch = {
    id: batchId, sourceScheduleId, subject: resolved.subject, body: resolved.body, attachments,
    total: items.length, delayMs: Number.isFinite(Number(delayMs ?? preferences.sendingDelayMs ?? env.emailSendDelayMs)) ? Math.max(0, Math.min(60000, Number(delayMs ?? preferences.sendingDelayMs ?? env.emailSendDelayMs))) : env.emailSendDelayMs,
    status: "queued", testMode: env.emailTransport === "json",
    items, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString()
  };
  await updateJson(dataFiles.emailQueue, (batches) => [batch, ...batches]);
  runWorker();
  return summarize(batch);
}
export async function listQueueBatches() {
  return (await readJson(dataFiles.emailQueue)).map(summarize);
}
export async function getQueueBatch(id) {
  const batch = (await readJson(dataFiles.emailQueue)).find((item) => item.id === id);
  if (!batch) fail("Queue batch not found.", 404);
  return summarize(batch);
}
export async function pauseQueueBatch(id) {
  const batch = await updateBatch(id, (current) => {
    if (!["queued", "sending"].includes(current.status)) fail("Only an active queue batch can be paused.", 409);
    return { ...current, status: "paused", updatedAt: new Date().toISOString() };
  });
  return summarize(batch);
}
export async function resumeQueueBatch(id) {
  const batch = await updateBatch(id, (current) => {
    if (current.status !== "paused") fail("This queue batch is not paused.", 409);
    return { ...current, status: "queued", updatedAt: new Date().toISOString() };
  });
  runWorker();
  return summarize(batch);
}
