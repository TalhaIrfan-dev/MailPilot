import { Router } from "express";
import { getEmailBatches, getEmailHistory, sendIndividualEmails } from "../services/emailService.js";
import { createQueueBatch, getQueueBatch, listQueueBatches, pauseQueueBatch, resumeQueueBatch, startNextQueueBatch, terminateQueueBatch, updateQueueBatchDelay, updateQueueBatchMessage, updateQueueBatchMode } from "../services/emailQueueService.js";
import { cancelScheduledEmail, createScheduledEmail, getScheduledEmail, listScheduledEmails } from "../services/scheduledEmailService.js";

const router = Router();
router.post("/send", async (req, res, next) => {
  try {
    const result = await sendIndividualEmails(req.body || {});
    res.status(result.failed ? 207 : 200).json({ success: result.failed === 0, ...result });
  } catch (error) { next(error); }
});
router.post("/queue", async (req, res, next) => {
  try { res.status(201).json({ success: true, batch: await createQueueBatch(req.body || {}) }); }
  catch (error) { next(error); }
});
router.get("/queue", async (_req, res, next) => {
  try { res.json({ success: true, batches: await listQueueBatches() }); }
  catch (error) { next(error); }
});
router.get("/queue/:id", async (req, res, next) => {
  try { res.json({ success: true, batch: await getQueueBatch(req.params.id) }); }
  catch (error) { next(error); }
});
router.patch("/queue/:id/message", async (req, res, next) => {
  try { res.json({ success: true, batch: await updateQueueBatchMessage(req.params.id, req.body || {}) }); }
  catch (error) { next(error); }
});
router.patch("/queue/:id/batch-mode", async (req, res, next) => {
  try { res.json({ success: true, batch: await updateQueueBatchMode(req.params.id, req.body || {}) }); }
  catch (error) { next(error); }
});
router.patch("/queue/:id/delay", async (req, res, next) => {
  try { res.json({ success: true, batch: await updateQueueBatchDelay(req.params.id, req.body || {}) }); }
  catch (error) { next(error); }
});
router.post("/queue/:id/pause", async (req, res, next) => {
  try { res.json({ success: true, batch: await pauseQueueBatch(req.params.id) }); }
  catch (error) { next(error); }
});
router.post("/queue/:id/terminate", async (req, res, next) => {
  try { res.json({ success: true, batch: await terminateQueueBatch(req.params.id) }); }
  catch (error) { next(error); }
});
router.post("/queue/:id/next", async (req, res, next) => {
  try { res.json({ success: true, batch: await startNextQueueBatch(req.params.id) }); }
  catch (error) { next(error); }
});
router.post("/queue/:id/resume", async (req, res, next) => {
  try { res.json({ success: true, batch: await resumeQueueBatch(req.params.id) }); }
  catch (error) { next(error); }
});
router.post("/schedule", async (req, res, next) => {
  try { res.status(201).json({ success: true, scheduled: await createScheduledEmail(req.body || {}) }); }
  catch (error) { next(error); }
});
router.get("/scheduled", async (_req, res, next) => {
  try { res.json({ success: true, scheduled: await listScheduledEmails() }); }
  catch (error) { next(error); }
});
router.get("/scheduled/:id", async (req, res, next) => {
  try { res.json({ success: true, scheduled: await getScheduledEmail(req.params.id) }); }
  catch (error) { next(error); }
});
router.delete("/scheduled/:id", async (req, res, next) => {
  try { res.json({ success: true, scheduled: await cancelScheduledEmail(req.params.id) }); }
  catch (error) { next(error); }
});
router.get("/history", async (_req, res, next) => {
  try { res.json({ success: true, history: await getEmailHistory() }); }
  catch (error) { next(error); }
});
router.get("/batches", async (_req, res, next) => {
  try { res.json({ success: true, batches: await getEmailBatches() }); }
  catch (error) { next(error); }
});
export default router;
