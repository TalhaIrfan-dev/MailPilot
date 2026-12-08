import dotenv from "dotenv";
import path from "node:path";
import { fileURLToPath } from "node:url";

const currentDirectory = path.dirname(fileURLToPath(import.meta.url));
const serverDirectory = path.resolve(currentDirectory, "..");
dotenv.config({ path: path.join(serverDirectory, ".env") });

export const env = {
  nodeEnv: process.env.NODE_ENV || "development",
  port: Number(process.env.PORT) || 5000,
  clientOrigin: process.env.CLIENT_ORIGIN || "http://localhost:5173",
  emailTransport: process.env.EMAIL_TRANSPORT || "json",
  smtpHost: process.env.SMTP_HOST || "",
  smtpPort: Number(process.env.SMTP_PORT) || 587,
  smtpSecure: process.env.SMTP_SECURE === "true",
  smtpUser: process.env.SMTP_USER || "",
  smtpPass: process.env.SMTP_PASS || "",
  smtpFromName: process.env.SMTP_FROM_NAME || "MailPilot",
  smtpFromEmail: process.env.SMTP_FROM_EMAIL || "",
  emailSendDelayMs: Math.max(0, Number(process.env.EMAIL_SEND_DELAY_MS) || 1000),
  emailSchedulerIntervalMs: Math.max(1000, Number(process.env.EMAIL_SCHEDULER_INTERVAL_MS) || 5000)
};
