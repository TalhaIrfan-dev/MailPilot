# MailPilot

**Your emails, organized and delivered.**

MailPilot is a local-first email management application for importing recipients, organizing groups, composing personalized emails, managing attachments, and sending separate individual messages.

## Current development status

- **Phase 1:** React/Vite frontend, Express API, local JSON storage, upload directories, and development setup.
- **Phase 2:** Recipient create, read, update, delete, search, and Excel/CSV import with preview, column mapping, validation, and duplicate detection.
- **Phase 3:** Create, edit, and delete recipient groups; view group members; add and remove recipients without duplicating or deleting recipient records.
- **Phase 4:** Compose personalized email content, reuse templates, preview merge fields, and save/manage drafts locally. SMTP sending is not part of this phase.
- **Phase 5:** Upload, categorize, download, select, and delete local email attachments; attachment selections are saved with drafts.
- **Phase 6:** Configure SMTP, personalize and send separate messages per recipient, attach local files, and record delivery results. JSON test transport is the safe default.
- **Phase 7:** Queue individual messages in JSON storage, process them sequentially with a configurable delay, view live progress and per-recipient results, and pause/resume active batches.
- **Phase 8:** Review searchable email history, filter by status and batch, inspect individual delivery outcomes, and view dashboard delivery metrics.
- **Phase 9:** Schedule emails for a future date/time, review upcoming jobs, cancel before processing, and automatically transfer due messages into the sending queue.

## Technology stack

- Frontend: React and Vite
- Backend: Node.js and Express
- Persistent application records: local JSON files
- Spreadsheet parsing: SheetJS (xlsx)
- Upload handling: Multer (in-memory processing for spreadsheet import)
- Uploaded documents: local file system
- Email integration: Nodemailer (JSON test transport by default; SMTP when explicitly enabled)
- HTTP: REST API
- Configuration: dotenv

**MailPilot does not use MySQL, MongoDB, SQLite, or any other database.** Application records are stored in JSON files on the local computer.

## Prerequisites

- Node.js 20 or newer
- npm

## Installation

Clone the repository and switch to the development branch:

```bash
git clone https://github.com/TalhaIrfan-dev/MailPilot.git
cd MailPilot
git checkout feature/phase-1-foundation
```

Install dependencies:

```bash
npm install
npm install --prefix server
npm install --prefix client
```

Create the backend environment file.

Windows PowerShell:

```powershell
Copy-Item .env.example server/.env
```

Command Prompt:

```cmd
copy .env.example server\.env
```

Review `server/.env`. Never commit this file.

## Run in development

From the repository root:

```bash
npm run dev
```

- Frontend: http://localhost:5173
- Backend: http://localhost:5000
- API health check: http://localhost:5000/api/health

Run either application separately using `npm run dev:server` or `npm run dev:client`.

## Recipient management

Open the Recipients section in the frontend to:

- Add a recipient with name and email (required), organization, and notes.
- Edit or delete an existing recipient.
- Search by name, email, organization, or notes.
- Import an Excel `.xlsx`, legacy `.xls`, or `.csv` file (maximum 10 MB).
- Preview the first ten spreadsheet rows and map source columns to recipient fields.
- Import valid contacts while skipping duplicate email addresses and invalid rows.

The backend also exposes these endpoints:

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/recipients` | List recipients; optional `?search=` |
| POST | `/api/recipients` | Create a recipient |
| PUT | `/api/recipients/:id` | Update a recipient |
| DELETE | `/api/recipients/:id` | Delete a recipient |
| POST | `/api/recipients/import/preview` | Upload and preview a spreadsheet |
| POST | `/api/recipients/import` | Import mapped spreadsheet rows |

Spreadsheet import is processed in memory. The uploaded spreadsheet itself is not retained on the server. Imported recipient records are saved to `server/data/recipients.json`.

## Recipient groups

Open the Groups section to create named groups, add or remove existing recipients, and view each group's membership. Group names are unique (case-insensitive). A recipient can belong to multiple groups, and duplicate membership is prevented. Deleting a group removes only its group record; recipients remain in the directory.

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/groups` | List groups; optional `?search=` |
| GET | `/api/groups/:id` | Get group details and member records |
| POST | `/api/groups` | Create a group |
| PUT | `/api/groups/:id` | Update group name or description |
| DELETE | `/api/groups/:id` | Delete a group without deleting recipients |
| POST | `/api/groups/:id/recipients` | Add recipient IDs to a group |
| DELETE | `/api/groups/:id/recipients/:recipientId` | Remove one recipient from a group |

Groups and their recipient ID memberships are saved in `server/data/groups.json`.

## Email composer, templates, and drafts

Open Compose to prepare an email without sending it. Select individual recipients and/or groups; duplicate recipients are counted once in the selection. Use a saved template, edit the subject and body, and preview the message with recipient-specific values.

Supported personalization placeholders:
- `{{name}}` — recipient name
- `{{email}}` — recipient email address
- `{{organization}}` — recipient organization

Save the current message as a reusable template or save it as a draft and reopen it later. Templates and drafts are stored in `server/data/templates.json` and `server/data/drafts.json`.

Composer API endpoints:

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/composer/templates` | List templates |
| POST | `/api/composer/templates` | Create a template |
| PUT | `/api/composer/templates/:id` | Update a template |
| DELETE | `/api/composer/templates/:id` | Delete a template |
| GET | `/api/composer/drafts` | List drafts |
| GET | `/api/composer/drafts/:id` | Get one draft |
| POST | `/api/composer/drafts` | Save a new draft |
| PUT | `/api/composer/drafts/:id` | Update a draft |
| DELETE | `/api/composer/drafts/:id` | Delete a draft |



## SMTP configuration and individual sending

The Compose page can send a separate email to each selected recipient. Group recipients are expanded and duplicate email targets are removed. Each message receives its own personalized subject and body, using `{{name}}`, `{{email}}`, and `{{organization}}`. Selected local attachments are included in each message.

**Safe default:** `EMAIL_TRANSPORT=json` uses Nodemailer's JSON transport. It simulates message delivery for development and does not contact mail servers or send real emails. Change to `EMAIL_TRANSPORT=smtp` only when you intend to deliver real email.

Configure the backend `server/.env` file:

```env
EMAIL_TRANSPORT=json
SMTP_HOST=
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=
SMTP_PASS=
SMTP_FROM_NAME=MailPilot
SMTP_FROM_EMAIL=
```

For real delivery, set `EMAIL_TRANSPORT=smtp` and provide your SMTP host, port, TLS setting, username, password, and verified sender email. Keep credentials only in `server/.env`; never add them to frontend environment variables or commit them. Restart the backend after changing environment settings.

Email API endpoints:

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/email/send` | Send one separate message per selected recipient |
| GET | `/api/email/history` | Retrieve per-recipient send results |
| GET | `/api/email/batches` | Retrieve send batch summaries |

Send request JSON accepts `subject`, `body`, `recipientIds`, `groupIds`, and `attachmentIds`. Alternatively, send `draftId` to send a saved draft. A maximum of 100 unique recipients is accepted per request. Each recipient result is stored in `server/data/email-history.json`; batch totals are stored in `server/data/email-batches.json`.

A successful result in JSON test mode means the message was generated by the test transport, **not delivered to the recipient**. SMTP mode records accepted/failed results returned by the transport; it does not guarantee inbox placement.

## Sending queue and progress

The Compose page adds each selected recipient as an individual item in a persistent server-side queue. The worker sends one message at a time, waits for the configured delay between messages, records each success or failure in email history, and exposes live batch progress. Active batches can be paused and resumed; a message already in progress is allowed to finish before the worker pauses. If the server restarts while an item is marked `sending`, startup recovery returns that item to `queued` so it can be retried.

Configure `EMAIL_SEND_DELAY_MS` in `server/.env` (default 1000 milliseconds; values are bounded to 0–60000 milliseconds per batch). The queue is stored in `server/data/email-queue.json`. Queue API endpoints:

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/email/queue` | Create and start a queue batch from message fields or `draftId` |
| GET | `/api/email/queue` | List queue batches |
| GET | `/api/email/queue/:id` | Read batch progress and recipient outcomes |
| POST | `/api/email/queue/:id/pause` | Pause an active batch |
| POST | `/api/email/queue/:id/resume` | Resume a paused batch |

The queue worker runs inside this single Node.js server process. Run one backend instance only; this JSON-backed queue is not a distributed multi-server queue. JSON test mode remains the default and simulates messages without contacting mail servers. The legacy `/api/email/send` endpoint remains available for compatibility.

## Attachment management

The Compose workspace includes an attachment library. Upload files, assign a category, select one or more files for the current draft, download them, or delete them. Deleting an attachment also removes its ID from saved draft selections.

- Storage location: `server/uploads/attachments/`
- Metadata location: `server/data/attachments.json`
- Maximum file size: 10 MB per file
- Supported extensions: PDF, DOC, DOCX, XLS, XLSX, CSV, TXT, PNG, JPG, JPEG
- Categories: CV/resume, transcript, certificate, motivation letter, and other
- Stored filenames are generated UUIDs; the original filename is retained as metadata.
- Uploaded documents are local and excluded from Git.

Attachment API endpoints:

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/attachments` | List attachment metadata |
| POST | `/api/attachments` | Upload one file using multipart field `file` and optional `category` |
| GET | `/api/attachments/:id/download` | Download an attachment |
| DELETE | `/api/attachments/:id` | Delete a file and its metadata |

Drafts store selected attachment IDs in `attachmentIds`. This phase prepares attachments for later sending; it does not send email.

## Local storage

The backend initializes these files inside `server/data/` on first startup:

- `recipients.json`
- `groups.json`
- `templates.json`
- `drafts.json`
- `email-history.json`
- `email-batches.json`
- `attachments.json`
- `settings.json`

The centralized storage service is `server/services/jsonStore.js`. It provides JSON read, write, and update operations. Writes are serialized per file and saved through a temporary file followed by a rename. Missing files are initialized with defaults; malformed JSON is reported instead of silently overwritten.

Uploaded documents will be kept under `server/uploads/`, organized into folders for Excel files, CVs, transcripts, certificates, motivation letters, and other documents. These local data and upload contents are excluded from Git.

## Environment variables

See `.env.example` for available settings, including `EMAIL_SEND_DELAY_MS`. Credentials must remain on the backend and must never be exposed to the React application.

## Backup

Before updating or moving the application, stop the backend and make a private copy of `server/data/` and `server/uploads/`. Keep backups outside the Git repository because these folders may contain personal information and private documents.

## Project structure

```text
MailPilot/
├── client/
│   ├── src/
│   │   ├── App.jsx
│   │   ├── ComposePage.jsx
│   │   ├── GroupsPage.jsx
│   │   ├── main.jsx
│   │   └── styles.css
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
├── server/
│   ├── config/
│   ├── data/                 # Generated local JSON files; ignored by Git
│   ├── middleware/
│   ├── routes/
│   │   ├── emailRoutes.js\n│   │   ├── composerRoutes.js
│   │   ├── groupRoutes.js
│   │   └── recipientRoutes.js
│   ├── services/
│   │   ├── emailService.js\n│   │   ├── composerService.js
│   │   ├── groupService.js
│   │   ├── jsonStore.js
│   │   └── recipientService.js
│   ├── uploads/              # Private local documents; ignored by Git
│   ├── app.js
│   └── package.json
├── .env.example
├── .gitignore
├── package.json
└── README.md
```

## Development phases

1. Foundation and JSON storage
2. Excel importing and recipient management
3. Recipient groups (implemented)
4. Email composer, templates, and drafts (implemented)
5. Attachment management
6. SMTP configuration and individual email sending
7. Sending queue and progress
8. Email history and dashboard
9. Settings, testing, and documentation

Automated email tests must use a mock/test transport. They must never send real emails.


## Email history and dashboard

The Email history page reads individual message outcomes from `server/data/email-history.json` and batch summaries from the queue and legacy batch JSON files. Search matches recipient name, email, subject, and error details. Filters narrow the list by status or batch. The page refreshes periodically while open.

Dashboard delivery metrics summarize recorded messages and current queue counts. A message marked sent in JSON test mode is only a generated test message; it is not an actual email delivery. SMTP success means the configured transport accepted the message, not that it reached the recipient's inbox.


## Scheduled email sending

Compose supports scheduling a message for a future date and time. Scheduled jobs store a snapshot of selected recipients and attachment metadata in `server/data/scheduled-emails.json`, so later group edits do not silently change an already scheduled message. The scheduler checks due jobs at the interval configured by `EMAIL_SCHEDULER_INTERVAL_MS` (default 5000 ms) and transfers them into the existing sequential sending queue. A job can be cancelled only while its status is `scheduled`; once processing begins, cancellation is no longer available.

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/email/schedule` | Create a scheduled job with subject/body, recipientIds/groupIds, attachmentIds, and ISO `scheduledAt` |
| GET | `/api/email/scheduled` | List scheduled jobs and statuses |
| GET | `/api/email/scheduled/:id` | Read one scheduled job |
| DELETE | `/api/email/scheduled/:id` | Cancel a job that is still scheduled |

The scheduler and queue run inside the single Node.js backend process. Run one backend instance only; this JSON-backed scheduler is not a distributed multi-instance service. JSON test transport remains the default and does not send real email.


## Application settings and quality checks

Open Settings in the workspace to edit the sender display name, email signature preference, queue delay for new batches, maximum recipients per batch preference, attachment-size preference, and theme. Preferences are stored in `server/data/settings.json`. SMTP credentials are intentionally not exposed through the UI; configure them only in the backend `server/.env` file. The signature is saved for reuse but is not automatically appended to messages in this phase. The attachment-size preference is informational; the current upload route still enforces its existing 10 MB limit.

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/settings` | Read workspace preferences |
| PUT | `/api/settings` | Validate and save workspace preferences |

### Validation and test checklist

Before enabling real SMTP delivery, verify the following locally with `EMAIL_TRANSPORT=json`:

1. Start the backend and frontend using `npm run dev`.
2. Open Settings, change preferences, save, refresh, and confirm values persist.
3. Submit invalid values (negative delay, batch size above 100, unsupported theme) and confirm the API rejects them with HTTP 400.
4. Create a test recipient and group; verify duplicate email and duplicate membership validation.
5. Create a draft, template, and attachment; verify read/update/delete behavior.
6. Queue a message in JSON test mode and confirm it is recorded as a generated test message, not a delivered email.
7. Schedule a message for a future time, confirm it appears in the scheduled list, cancel it, and confirm cancelled jobs are not queued.
8. Run the production build with `npm run build` from the repository root and resolve any reported errors.

Automated email tests must use a mock/test transport and must never send real email. This repository update documents the test plan; the checks above still need to be run in a local development environment.
