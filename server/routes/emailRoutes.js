import { Router } from "express";
import { getEmailBatches, getEmailHistory, sendIndividualEmails } from "../services/emailService.js";

const router = Router();
router.post("/send", async (req, res, next) => {
  try {
    const result = await sendIndividualEmails(req.body || {});
    res.status(result.failed ? 207 : 200).json({ success: result.failed === 0, ...result });
  } catch (error) { next(error); }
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
