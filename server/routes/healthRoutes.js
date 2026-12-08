import { Router } from "express";

const router = Router();

router.get("/", (_request, response) => {
  response.json({
    success: true,
    message: "MailPilot API is running.",
    timestamp: new Date().toISOString()
  });
});

export default router;
