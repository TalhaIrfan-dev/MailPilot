import { Router } from "express";
import {
  deleteDraft, deleteTemplate, getDraft, listDrafts, listTemplates,
  saveDraft, saveTemplate
} from "../services/composerService.js";

const router = Router();

router.get("/templates", async (_req, res, next) => {
  try { const templates = await listTemplates(); res.json({ success: true, templates }); }
  catch (error) { next(error); }
});
router.post("/templates", async (req, res, next) => {
  try { const template = await saveTemplate(req.body); res.status(201).json({ success: true, template }); }
  catch (error) { next(error); }
});
router.put("/templates/:id", async (req, res, next) => {
  try { const template = await saveTemplate(req.body, req.params.id); res.json({ success: true, template }); }
  catch (error) { next(error); }
});
router.delete("/templates/:id", async (req, res, next) => {
  try { await deleteTemplate(req.params.id); res.json({ success: true }); }
  catch (error) { next(error); }
});
router.get("/drafts", async (_req, res, next) => {
  try { const drafts = await listDrafts(); res.json({ success: true, drafts }); }
  catch (error) { next(error); }
});
router.get("/drafts/:id", async (req, res, next) => {
  try { const draft = await getDraft(req.params.id); res.json({ success: true, draft }); }
  catch (error) { next(error); }
});
router.post("/drafts", async (req, res, next) => {
  try { const draft = await saveDraft(req.body); res.status(201).json({ success: true, draft }); }
  catch (error) { next(error); }
});
router.put("/drafts/:id", async (req, res, next) => {
  try { const draft = await saveDraft(req.body, req.params.id); res.json({ success: true, draft }); }
  catch (error) { next(error); }
});
router.delete("/drafts/:id", async (req, res, next) => {
  try { await deleteDraft(req.params.id); res.json({ success: true }); }
  catch (error) { next(error); }
});

export default router;
