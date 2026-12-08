import "./config/env.js";
import express from "express";
import cors from "cors";
import { env } from "./config/env.js";
import { initializeStorage } from "./services/jsonStore.js";
import healthRoutes from "./routes/healthRoutes.js";
import recipientRoutes from "./routes/recipientRoutes.js";
import groupRoutes from "./routes/groupRoutes.js";
import composerRoutes from "./routes/composerRoutes.js";
import attachmentRoutes from "./routes/attachmentRoutes.js";
import emailRoutes from "./routes/emailRoutes.js";
import settingsRoutes from "./routes/settingsRoutes.js";
import { initializeEmailQueue } from "./services/emailQueueService.js";
import { initializeEmailScheduler } from "./services/scheduledEmailService.js";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler.js";

const app = express();

app.use(cors({ origin: env.clientOrigin }));
app.use(express.json({ limit: "1mb" }));

app.get("/", (_request, response) => {
  response.json({
    name: "MailPilot",
    tagline: "Your emails, organized and delivered.",
    api: "/api/health"
  });
});

app.use("/api/health", healthRoutes);
app.use("/api/recipients", recipientRoutes);
app.use("/api/groups", groupRoutes);
app.use("/api/composer", composerRoutes);
app.use("/api/attachments", attachmentRoutes);
app.use("/api/email", emailRoutes);
app.use("/api/settings", settingsRoutes);
app.use(notFoundHandler);
app.use(errorHandler);

async function startServer() {
  try {
    await initializeStorage();
    await initializeEmailQueue();
    await initializeEmailScheduler();
    app.listen(env.port, () => {
      console.log(`MailPilot API running at http://localhost:${env.port}`);
    });
  } catch (error) {
    console.error("MailPilot could not start:", error.message);
    process.exit(1);
  }
}

startServer();
