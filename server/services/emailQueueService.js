import { randomInt, randomUUID } from "node:crypto";
import { env } from "../config/env.js";
import { dataFiles } from "../config/paths.js";
import { readJson, updateJson } from "./jsonStore.js";
import { resolveMessage, sendQueuedMessage } from "./emailService.js";
import { recordRecipientOutreach } from "./recipientService.js";
import { resolveSendingDelay } from "./settingsService.js";

let workerRunning = false;
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
function sampleBatchDelay(batch) {
  const min = Math.max(0, Number(batch.delayMinMs ?? batch.delayMs) || 0);
  const max = Math.max(min, Number(batch.delayMaxMs ?? batch.delayMs) || min);
  return min === max ? min : randomInt(min, max + 1);
}
async function waitForBatchDelay(batchId) {
  let latest = (await readJson(dataFiles.emailQueue)).find((item) => item.id === batchId);
  if (!latest) return;
  let revision = latest.delayUpdatedAt || "";
  let deadline = Date.now() + sampleBatchDelay(latest);
  while (Date.now() < deadline) {
    await wait(Math.min(200, Math.max(1, deadline - Date.now())));
    latest = (await readJson(dataFiles.emailQueue)).find((item) => item.id === batchId);
    if (!latest || ["paused", "terminated", "completed", "completed_with_errors", "waiting_next_batch"].includes(latest.status)) return;
    if ((latest.delayUpdatedAt || "") !== revision) {
      revision = latest.delayUpdatedAt || "";
      deadline = Date.now() + sampleBatchDelay(latest);
    }
  }
}
function fail(message, statusCode = 400) { const error = new Error(message); error.statusCode = statusCode; throw error; }
async function updateBatch(batchId, updater) {
  let updated;
  await updateJson(dataFiles.emailQueue, (batches) => {
    const index = batches.findIndex((item) => item.id === batchId);
    if (index < 0) fail("Queue batch not found.", 404);
    updated = updater(batches[index]); batches[index] = updated; return batches;
  });
  return updated;
}
function summarize(batch) {
  const counts = batch.items.reduce((result, item) => { result[item.status] = (result[item.status] || 0) + 1; return result; }, {});
  const batchSize = Math.max(1, Number(batch.batchSize) || batch.total || 1), batchGroups = [];
  for (let start = 0; start < batch.total; start += batchSize) {
    const items = batch.items.slice(start, start + batchSize);
    const groupCounts = items.reduce((result, item) => { result[item.status] = (result[item.status] || 0) + 1; return result; }, {});
    const done = (groupCounts.sent || 0) + (groupCounts.failed || 0);
    batchGroups.push({ number: batchGroups.length + 1, start: start + 1, end: start + items.length, total: items.length, queued: groupCounts.queued || 0, sending: groupCounts.sending || 0, sent: groupCounts.sent || 0, failed: groupCounts.failed || 0, completed: done, status: done === items.length ? ((groupCounts.failed || 0) ? "completed_with_errors" : "completed") : (groupCounts.sending ? "sending" : (done ? "in_progress" : "queued")) });
  }
  return { ...batch, batchGroups, batchCount: batchGroups.length, queued: counts.queued || 0, sending: counts.sending || 0, sent: counts.sent || 0, failed: counts.failed || 0, cancelled: counts.cancelled || 0, completed: (counts.sent || 0) + (counts.failed || 0) };
}
async function runWorker() {
  if (workerRunning) return;
  workerRunning = true;
  try {
    while (true) {
      const batches = await readJson(dataFiles.emailQueue);
      // Keep campaign execution FIFO even though new campaigns are stored at the front
      // for newest-first display. This prevents a newly created campaign from
      // preempting an older campaign between recipients.
      const batch = batches
        .filter((item) => item.status === "queued" || item.status === "sending")
        .sort((a, b) => {
          const aCreated = Date.parse(a.createdAt || "") || 0;
          const bCreated = Date.parse(b.createdAt || "") || 0;
          return aCreated - bCreated;
        })[0];
      if (!batch) break;
      if (batch.status === "paused") continue;
      const activeBatchNumber = Number(batch.currentBatchNumber) || 1;
      const next = batch.items.find((item) => item.status === "queued" && (batch.batchMode !== "manual" || item.batchNumber === activeBatchNumber));
      if (!next) {
        const hasQueued = batch.items.some((item) => item.status === "queued");
        if (hasQueued && batch.batchMode === "manual") { await updateBatch(batch.id, (current) => ({ ...current, status: "waiting_next_batch", updatedAt: new Date().toISOString() })); break; }
        await updateBatch(batch.id, (current) => ({ ...current, status: current.items.some((item) => item.status === "failed") ? "completed_with_errors" : "completed", completedAt: new Date().toISOString() }));
        continue;
      }
      await updateBatch(batch.id, (current) => current.status === "terminated" ? current : ({ ...current, status: "sending", items: current.items.map((item) => item.id === next.id ? { ...item, status: "sending", startedAt: new Date().toISOString() } : item) }));
      const beforeSend = (await readJson(dataFiles.emailQueue)).find((item) => item.id === batch.id);
      if (beforeSend?.status === "terminated" || beforeSend?.items.find((item) => item.id === next.id)?.status !== "sending") break;
      if (beforeSend?.status === "paused") {
        await updateBatch(batch.id, (current) => ({ ...current, items: current.items.map((item) => item.id === next.id && item.status === "sending" ? { ...item, status: "queued", startedAt: null } : item), status: "paused", updatedAt: new Date().toISOString() }));
        break;
      }
      // Snapshot the latest saved message immediately before sending. Edits never
      // change an email already in flight, but apply to every recipient still queued.
      const messageSnapshot = { subject: beforeSend.subject, body: beforeSend.body, attachments: beforeSend.attachments };
      const result = await sendQueuedMessage(batch.id, next.recipient, messageSnapshot.subject, messageSnapshot.body, messageSnapshot.attachments);
      await updateJson(dataFiles.emailHistory, (history) => [result, ...history]);
      await recordRecipientOutreach(result);
      await updateBatch(batch.id, (current) => {
        const items = current.items.map((item) => item.id === next.id ? { ...item, ...result, status: result.status, completedAt: new Date().toISOString() } : item);
        const remaining = items.some((item) => item.status === "queued" || item.status === "sending");
        const status = current.status === "terminated" ? "terminated" : (current.status === "paused" ? "paused" : (remaining ? "queued" : (items.some((item) => item.status === "failed") ? "completed_with_errors" : "completed")));
        return { ...current, items, status, updatedAt: new Date().toISOString(), ...(!remaining || status === "terminated" ? { completedAt: new Date().toISOString() } : {}) };
      });
      const latest = (await readJson(dataFiles.emailQueue)).find((item) => item.id === batch.id);
      if (latest?.status === "terminated") break;
      if (latest?.status === "paused") continue;
      const hasNextEmail = latest?.items.some((item) => item.status === "queued" && (latest.batchMode !== "manual" || item.batchNumber === (Number(latest.currentBatchNumber) || 1)));
      if (hasNextEmail) {
        await waitForBatchDelay(batch.id);
      }
    }
  } catch (error) { console.error("MailPilot queue worker error:", error); }
  finally {
    workerRunning = false;
    const batches = await readJson(dataFiles.emailQueue).catch(() => []);
    if (batches.some((item) => item.status === "queued" || item.status === "sending")) setTimeout(runWorker, 0);
  }
}
export async function initializeEmailQueue() {
  await updateJson(dataFiles.emailQueue, (batches) => batches.map((batch) => {
    const items = batch.items.map((item) => item.status === "sending" ? { ...item, status: "queued", recoveredAt: new Date().toISOString() } : item);
    return { ...batch, items, status: batch.status === "sending" ? "queued" : batch.status };
  }));
  runWorker();
}
export async function createQueueBatch(input) {
  const resolved = await resolveMessage(input, { allowMoreRecipients: true });
  return createQueueBatchFromResolved(resolved, input.delayMs, null, input.batchMode, null, input.sourceCampaignId || null);
}
export async function createQueueBatchFromResolved(resolved, delayMs, sourceScheduleId = null, batchMode = "automatic", savedDelayConfig = null, sourceCampaignId = null) {
  const preferences = await readJson(dataFiles.settings);
  const maximumBatchSize = Math.max(1, Math.min(100, Number(preferences.maximumBatchSize) || 100));
  const delayConfig = savedDelayConfig || resolveSendingDelay(preferences);
  if (sourceScheduleId) {
    const existing = (await readJson(dataFiles.emailQueue)).find((item) => item.sourceScheduleId === sourceScheduleId);
    if (existing) return summarize(existing);
  }
  const batchId = randomUUID(), attachments = resolved.attachments;
  const items = resolved.selected.map((recipient, index) => ({ id: randomUUID(), recipient: { id: recipient.id, name: recipient.name, email: recipient.email, organization: recipient.organization || "" }, recipientId: recipient.id, recipientName: recipient.name, recipientEmail: recipient.email, batchNumber: Math.floor(index / maximumBatchSize) + 1, status: "queued", createdAt: new Date().toISOString() }));
  const effectiveDelayMs = delayConfig.delayMode === "fixed" ? (delayMs === undefined ? delayConfig.delayMs : Math.max(0, Math.min(60000, Number(delayMs) || 0))) : null;
  const batch = { id: batchId, sourceScheduleId, sourceCampaignId, subject: resolved.subject, body: resolved.body, attachments, total: items.length, batchSize: maximumBatchSize, batchCount: Math.ceil(items.length / maximumBatchSize), batchMode: batchMode === "manual" ? "manual" : "automatic", currentBatchNumber: 1, delayMode: delayConfig.delayMode, delayMs: effectiveDelayMs, delayMinMs: delayConfig.delayMinMs, delayMaxMs: delayConfig.delayMaxMs, status: "queued", testMode: env.emailTransport === "json", items, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
  await updateJson(dataFiles.emailQueue, (batches) => [batch, ...batches]);
  runWorker(); return summarize(batch);
}
export async function listQueueBatches() { return (await readJson(dataFiles.emailQueue)).map(summarize); }
export async function getQueueBatch(id) { const batch = (await readJson(dataFiles.emailQueue)).find((item) => item.id === id); if (!batch) fail("Queue batch not found.", 404); return summarize(batch); }
export async function updateQueueBatchMessage(id, input = {}) {
  if (typeof input.subject !== "string" || !input.subject.trim()) fail("Email subject is required.");
  if (typeof input.body !== "string" || !input.body.trim()) fail("Email message is required.");
  const now = new Date().toISOString();
  const batch = await updateBatch(id, (current) => {
    if (!["queued", "sending", "paused", "waiting_next_batch"].includes(current.status)) {
      fail("Only an active campaign can be edited.", 409);
    }
    const messageVersions = [...(current.messageVersions || []), {
      version: (current.messageVersions || []).length + 1,
      subject: current.subject || "",
      body: current.body || "",
      changedAt: now
    }];
    return { ...current, subject: input.subject.trim(), body: input.body, messageVersions, messageUpdatedAt: now, updatedAt: now };
  });
  return summarize(batch);
}
export async function updateQueueBatchMode(id, input = {}) {
  const mode = input.batchMode;
  if (!["automatic", "manual"].includes(mode)) fail("Batch progression mode must be automatic or manual.");
  const now = new Date().toISOString();
  const batch = await updateBatch(id, (current) => {
    if (!["queued", "sending", "paused", "waiting_next_batch"].includes(current.status)) {
      fail("Batch progression can only be changed for an active campaign.", 409);
    }
    const shouldResume = mode === "automatic" && current.status === "waiting_next_batch";
    return { ...current, batchMode: mode, ...(shouldResume ? { status: "queued" } : {}), batchModeUpdatedAt: now, updatedAt: now };
  });
  if (mode === "automatic" && batch.status === "queued") runWorker();
  return summarize(batch);
}
export async function updateQueueBatchDelay(id, input = {}) {
  const minSeconds = Number(input.delayMinSeconds);
  const maxSeconds = Number(input.delayMaxSeconds);
  const maxAllowedSeconds = 24 * 60 * 60;
  if (!Number.isInteger(minSeconds) || !Number.isInteger(maxSeconds) || minSeconds < 0 || maxSeconds < minSeconds || maxSeconds > maxAllowedSeconds) {
    fail("Delay values must be whole seconds, with a minimum no greater than the maximum and a maximum of 24 hours.");
  }
  const now = new Date().toISOString();
  const batch = await updateBatch(id, (current) => {
    if (!["queued", "sending", "paused"].includes(current.status)) fail("Delay can only be changed for an active campaign.", 409);
    return { ...current, delayMode: "random", delayMs: null, delayMinMs: minSeconds * 1000, delayMaxMs: maxSeconds * 1000, delayUpdatedAt: now, updatedAt: now };
  });
  return summarize(batch);
}
export async function pauseQueueBatch(id) {
  const batch = await updateBatch(id, (current) => { if (!["queued", "sending"].includes(current.status)) fail("Only an active queue batch can be paused.", 409); return { ...current, status: "paused", updatedAt: new Date().toISOString() }; });
  return summarize(batch);
}
export async function startNextQueueBatch(id) {
  const batch = await updateBatch(id, (current) => { if (current.status !== "waiting_next_batch") fail("This campaign is not waiting for the next batch.", 409); const nextNumber = (Number(current.currentBatchNumber) || 1) + 1; if (!current.items.some((item) => item.status === "queued" && item.batchNumber === nextNumber)) fail("There is no next batch to start.", 409); return { ...current, currentBatchNumber: nextNumber, status: "queued", updatedAt: new Date().toISOString() }; });
  runWorker(); return summarize(batch);
}
export async function resumeQueueBatch(id) {
  const batch = await updateBatch(id, (current) => { if (current.status !== "paused") fail("This queue batch is not paused.", 409); return { ...current, status: "queued", updatedAt: new Date().toISOString() }; });
  runWorker(); return summarize(batch);
}
export async function terminateQueueBatch(id) {
  const batch = await updateBatch(id, (current) => {
    if (!["queued", "sending", "paused", "waiting_next_batch"].includes(current.status)) fail("Only an active campaign can be terminated.", 409);
    const items = current.items.map((item) => item.status === "queued" ? { ...item, status: "cancelled", cancelledAt: new Date().toISOString() } : item);
    return { ...current, items, status: "terminated", terminatedAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
  });
  return summarize(batch);
}
