import path from "node:path";
import { fileURLToPath } from "node:url";

const currentDirectory = path.dirname(fileURLToPath(import.meta.url));
export const serverDirectory = path.resolve(currentDirectory, "..");
export const dataDirectory = path.join(serverDirectory, "data");
export const uploadsDirectory = path.join(serverDirectory, "uploads");

export const dataFiles = {
  recipients: "recipients.json",
  groups: "groups.json",
  imports: "imports.json",
  templates: "templates.json",
  drafts: "drafts.json",
  emailHistory: "email-history.json",
  emailBatches: "email-batches.json",
  emailQueue: "email-queue.json",
  scheduledEmails: "scheduled-emails.json",
  attachments: "attachments.json",
  settings: "settings.json"
};
