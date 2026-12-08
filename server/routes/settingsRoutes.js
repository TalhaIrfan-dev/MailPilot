import { Router } from "express";
import { getSettings, updateSettings } from "../services/settingsService.js";
const router = Router();
router.get("/", async (_request, response, next) => {
  try { response.json({ success: true, settings: await getSettings() }); }
  catch (error) { next(error); }
});
router.put("/", async (request, response, next) => {
  try { response.json({ success: true, settings: await updateSettings(request.body || {}) }); }
  catch (error) { next(error); }
});
export default router;
