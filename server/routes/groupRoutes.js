import { Router } from "express";
import { addRecipientsToGroup, createGroup, deleteGroup, editGroup, getGroup, listGroups, removeRecipientFromGroup } from "../services/groupService.js";
import { listImports } from "../services/recipientService.js";

const router = Router();
router.get("/", async (request, response, next) => {
  try { const groups = await listGroups(request.query.search || ""); response.json({ success: true, count: groups.length, groups }); }
  catch (error) { next(error); }
});
router.get("/imports/options", async (_request, response, next) => {
  try { const imports = await listImports(); response.json({ success: true, imports: imports.map(({ id, fileName, createdAt, newCount, existingCount }) => ({ id, fileName, createdAt, newCount, existingCount })) }); }
  catch (error) { next(error); }
});
router.post("/", async (request, response, next) => {
  try { const group = await createGroup(request.body); response.status(201).json({ success: true, group }); }
  catch (error) { next(error); }
});
router.get("/:id", async (request, response, next) => {
  try { const group = await getGroup(request.params.id); response.json({ success: true, group }); }
  catch (error) { next(error); }
});
router.put("/:id", async (request, response, next) => {
  try { const group = await editGroup(request.params.id, request.body); response.json({ success: true, group }); }
  catch (error) { next(error); }
});
router.delete("/:id", async (request, response, next) => {
  try { await deleteGroup(request.params.id); response.json({ success: true, message: "Group deleted. Recipients were kept." }); }
  catch (error) { next(error); }
});
router.post("/:id/recipients", async (request, response, next) => {
  try { const group = await addRecipientsToGroup(request.params.id, request.body.recipientIds); response.json({ success: true, group }); }
  catch (error) { next(error); }
});
router.delete("/:id/recipients/:recipientId", async (request, response, next) => {
  try { const group = await removeRecipientFromGroup(request.params.id, request.params.recipientId); response.json({ success: true, group }); }
  catch (error) { next(error); }
});
export default router;
