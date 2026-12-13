<div align="center">

<a href="https://github.com/TalhaIrfan-dev/MailPilot">
  <img src="https://capsule-render.vercel.app/api?type=waving&color=6C5CE7,8E7CFF&height=190&section=header&text=MailPilot&fontSize=58&fontColor=ffffff&fontAlignY=38&desc=Your%20emails,%20organized%20and%20delivered.&descAlignY=60&descSize=17" width="100%" alt="MailPilot animated header" />
</a>

<p>
  <img src="https://readme-typing-svg.demolab.com?font=Inter&weight=600&size=19&pause=1200&color=6C5CE7&center=true&vCenter=true&width=650&lines=Import+contacts+from+Excel+and+CSV;Organize+recipients+into+groups;Compose+personalized+emails;Queue%2C+schedule+and+track+messages" alt="MailPilot feature animation" />
</p>

<p>
  <img src="https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=20232A" alt="React 19" />
  <img src="https://img.shields.io/badge/Node.js-20%2B-339933?style=for-the-badge&logo=nodedotjs&logoColor=white" alt="Node.js 20+" />
  <img src="https://img.shields.io/badge/Express-5-000000?style=for-the-badge&logo=express&logoColor=white" alt="Express 5" />
  <img src="https://img.shields.io/badge/Vite-7-646CFF?style=for-the-badge&logo=vite&logoColor=white" alt="Vite 7" />
  <img src="https://img.shields.io/badge/Storage-JSON-4B8BBE?style=for-the-badge&logo=json&logoColor=white" alt="JSON storage" />
</p>

<p>
  <strong>A local-first email workspace for managing contacts and sending personalized messages individually.</strong>
</p>

<p>
  <a href="#-features">Features</a> ·
  <a href="#-getting-started">Getting started</a> ·
  <a href="#-how-it-works">How it works</a> ·
  <a href="#-configuration">Configuration</a> ·
  <a href="#-api-overview">API</a>
</p>

</div>

---

## 📚 Documentation

The main README provides a quick overview of MailPilot. **For complete, step-by-step installation and usage instructions, see the documentation in the `docs/` folder.**

➡️ **[Setup & Configuration Guide](docs/SETUP_AND_USER_GUIDE.md)** · **[System User Guide](docs/USER_GUIDE.md)**

The setup guide covers installation, environment configuration, and SMTP. The system user guide explains the workspace screens and the complete contact-to-campaign workflow.

---

## ✨ What is MailPilot?

MailPilot helps you manage outreach from one workspace. Import a contact list, organize people into groups, prepare personalized messages, attach documents, and send individual emails through a sequential queue. You can also save drafts, reuse templates, schedule messages, and review delivery outcomes.

MailPilot is **local-first**: application records are stored as JSON files on the computer running the backend. It does not require a database server.

> **Development status:** MailPilot is an actively developed project. Features described below reflect the current project implementation; use JSON test mode while developing and verifying workflows.

## 🚀 Features

<table>
  <tr>
    <td width="50%">
      <h3>📇 Contact management</h3>
      Import Excel and CSV files, preview rows, map columns including primary/backup email, organization, and country, validate records, search, edit, and manage contacts.
    </td>
    <td width="50%">
      <h3>👥 Recipient groups</h3>
      Create named groups, manage membership, and select individuals or groups when composing.
    </td>
  </tr>
  <tr>
    <td>
      <h3>✉️ Personalized composer</h3>
      Compose messages with <code>{{name}}</code>, <code>{{email}}</code>, <code>{{organization}}</code>, and <code>{{country}}</code> placeholders.
    </td>
    <td>
      <h3>📝 Drafts & templates</h3>
      Save messages for later, reopen drafts, and reuse message templates.
    </td>
  </tr>
  <tr>
    <td>
      <h3>📎 Attachment library</h3>
      Upload, categorize, select, download, and delete local attachments.
    </td>
    <td>
      <h3>📬 Individual sending</h3>
      Generate a separate personalized email for each recipient, with duplicate targets removed.
    </td>
  </tr>
  <tr>
    <td>
      <h3>⏳ Queue, batches & scheduling</h3>
      Process messages sequentially with fixed or independently randomized delays, choose automatic or manual batch progression, pause/resume or terminate campaigns, and schedule future sends.
    </td>
    <td>
      <h3>📊 Campaigns, history & dashboard</h3>
      Monitor campaign and batch progress, inspect recipient-level results, and review email history and delivery metrics.
    </td>
  </tr>
</table>

## 🧭 How it works

<div align="center">

```mermaid
flowchart TD
    A[Import Excel / CSV contacts] --> B[Review and manage recipients]
    B --> C[Organize recipients into groups]
    C --> D[Compose personalized message]
    D --> E[Select recipients and attachments]
    E --> F{Choose an action}
    F --> G[Save as draft]
    F --> H[Schedule for later]
    F --> I[Add to sending queue]
    H --> I
    I --> J[Send individual messages]
    J --> K[Review history and results]
```

</div>

Each recipient receives an individual message rather than being exposed to a shared To/CC recipient list. Personalization placeholders are replaced using that recipient's contact details.

## 🧰 Technology stack

| Layer | Technologies |
|---|---|
| Frontend | React 19, Vite 7, JavaScript, CSS |
| Backend | Node.js 20+, Express 5 |
| Storage | Local JSON files |
| Spreadsheet parsing | SheetJS (`xlsx`) |
| File uploads | Multer |
| Email | Nodemailer |
| Configuration | dotenv |
| API style | REST |

**No database server is used.** MailPilot does not currently use MySQL, MongoDB, PostgreSQL, or SQLite.

## 💻 Getting started

### Prerequisites

- Node.js 20 or newer
- npm
- Git

### 1. Clone the repository

```bash
git clone https://github.com/TalhaIrfan-dev/MailPilot.git
cd MailPilot
git checkout main
```

### 2. Install dependencies

```bash
npm install
npm install --prefix server
npm install --prefix client
```

### 3. Configure the backend

Create your local environment file from the example.

**Windows PowerShell**
```powershell
Copy-Item .env.example server/.env
```

**Windows Command Prompt**
```cmd
copy .env.example server\.env
```

Open `server/.env` and review the values. Keep credentials private and never commit this file.

### 4. Start MailPilot

From the repository root:

```bash
npm run dev
```

| Service | Local address |
|---|---|
| Frontend | http://localhost:5173 |
| Backend | http://localhost:5000 |
| API health check | http://localhost:5000/api/health |

You can also run each service separately:

```bash
npm run dev:server
npm run dev:client
```

## ✍️ Personalization

Use these placeholders in the email subject or body:

| Placeholder | Replaced with |
|---|---|
| `{{name}}` | Recipient's name |
| `{{email}}` | Recipient's email address |
| `{{organization}}` | Recipient's organization |
| `{{country}}` | Recipient's country |

Example:

```text
Subject: Research Opportunity – {{organization}}

Dear {{name}},

I am contacting you at {{organization}} to discuss a
potential academic collaboration.

Kind regards,
Your Name
```

MailPilot prepares the message separately for each selected recipient.

## 📬 Email sending and safety

MailPilot uses JSON test transport by default:

```env
EMAIL_TRANSPORT=json
```

In this mode, Nodemailer generates test message output. **No email is sent to a real recipient.**

To enable real sending, configure the SMTP settings in the backend's `server/.env` file and explicitly set:

```env
EMAIL_TRANSPORT=smtp
SMTP_HOST=
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=
SMTP_PASS=
SMTP_FROM_NAME=MailPilot
SMTP_FROM_EMAIL=
```

Provide the correct SMTP host, port, TLS configuration, account credentials, and an authorized sender address for your email provider. SMTP providers may restrict which From addresses an authenticated account can use.

**Security reminders**
- Keep SMTP credentials only in `server/.env`.
- Never expose SMTP secrets in frontend code or frontend environment variables.
- Never commit `server/.env`.
- Test with `EMAIL_TRANSPORT=json` before enabling real delivery.
- SMTP acceptance does not guarantee inbox placement.

## ⏱️ Queue and scheduled sending

- Selected recipients are expanded into individual queue items.
- Duplicate recipient targets are removed.
- Messages are processed sequentially with either a fixed interval or an independently randomized interval configured in Settings. Randomized mode uses inclusive minimum and maximum whole-number bounds in seconds, minutes, or hours (up to 24 hours). Each gap between messages gets its own random delay; the final message has no following delay.
- Campaign progress, batch summaries, and individual recipient outcomes are shown on the separate **Campaigns** page.
- Failed recipients can be selected for recovery: review and retry all or selected failures in Compose, or create a reusable group from all or selected failures. Retries open in Compose for review and do not automatically resend successful recipients.
- Choose **Automatic** progression to continue to the next batch when the current batch completes, or **Manual** progression to wait for you to start each next batch.
- Active campaigns can be paused and resumed. A campaign can also be terminated; remaining queued recipients are cancelled.
- An email already being sent may still finish after termination. Emails already sent cannot be recalled.
- Scheduled messages are transferred to the sending queue when due. A scheduled job can be cancelled while it is still scheduled.

The queue and scheduler run inside the single Node.js backend process. This JSON-backed implementation is **not a distributed multi-instance queue**; run one backend instance only.

## 📎 Attachments

The attachment library currently supports PDF, Word, Excel, CSV, TXT, PNG, and JPG/JPEG files.

- Maximum upload size: 10 MB per file
- Files are stored locally under `server/uploads/attachments/`
- Attachment metadata is stored in `server/data/attachments.json`
- Stored filenames are generated identifiers; original filenames are retained as metadata

Uploaded documents and local application data are excluded from Git. Back up these folders privately if you need to preserve them.

## 🗂️ Local data and project structure

On first startup, MailPilot initializes its JSON data files under `server/data/`. Common files include:

```text
server/
├── config/
├── data/                 # Local JSON records (Git-ignored)
├── middleware/
├── routes/
├── services/
├── uploads/              # Local uploaded documents (Git-ignored)
├── app.js
└── package.json

client/
├── src/
│   ├── App.jsx
│   ├── ComposePage.jsx
│   ├── GroupsPage.jsx
│   ├── main.jsx
│   └── styles.css
├── index.html
├── package.json
└── vite.config.js

.env.example
.gitignore
package.json
README.md
```

Key local data files include:

- `recipients.json`
- `groups.json`
- `templates.json`
- `drafts.json`
- `attachments.json`
- `email-history.json`
- `email-batches.json`
- `email-queue.json`
- `scheduled-emails.json`
- `settings.json`

The backend storage service is `server/services/jsonStore.js`.

### Backing up your workspace

Stop the backend before copying the data. Make a private backup of `server/data/` and `server/uploads/` and store it outside the repository. These folders may contain personal contact details and private documents.

## 🔌 API overview

MailPilot exposes REST endpoints through the Express backend.

| Area | Method & endpoint | Purpose |
|---|---|---|
| Recipients | `GET /api/recipients` | List/search recipients |
| Recipients | `POST /api/recipients` | Create a recipient |
| Recipients | `PUT /api/recipients/:id` | Update a recipient |
| Recipients | `DELETE /api/recipients/:id` | Delete a recipient |
| Recipients | `POST /api/recipients/import/preview` | Preview spreadsheet data |
| Recipients | `POST /api/recipients/import` | Import mapped rows |
| Groups | `GET /api/groups` | List groups |
| Groups | `POST /api/groups` | Create a group |
| Groups | `PUT /api/groups/:id` | Update a group |
| Groups | `DELETE /api/groups/:id` | Delete a group |
| Composer | `GET /api/composer/templates` | List templates |
| Composer | `POST /api/composer/templates` | Save a template |
| Composer | `GET /api/composer/drafts` | List drafts |
| Composer | `POST /api/composer/drafts` | Save a draft |
| Email | `POST /api/email/queue` | Create a sending batch |
| Email | `GET /api/email/queue` | List campaigns and queue batches |
| Email | `POST /api/email/queue/:id/pause` | Pause an active campaign |
| Email | `POST /api/email/queue/:id/resume` | Resume a paused campaign |
| Email | `POST /api/email/queue/:id/next` | Start the next manual batch |
| Email | `POST /api/email/queue/:id/terminate` | Terminate a campaign and cancel remaining queued items |
| Email | `GET /api/email/history` | Read email history |
| Email | `POST /api/email/schedule` | Schedule a message |
| Email | `GET /api/email/scheduled` | List scheduled messages |
| Email | `GET /api/email/scheduled/:id` | Read a scheduled message |
| Email | `DELETE /api/email/scheduled/:id` | Cancel a scheduled message that has not entered queue processing |
| Attachments | `GET /api/attachments` | List attachment metadata |
| Attachments | `POST /api/attachments` | Upload a file |
| Attachments | `GET /api/attachments/:id/download` | Download an attachment |
| Attachments | `DELETE /api/attachments/:id` | Delete an attachment |
| Settings | `GET /api/settings` | Read workspace settings |
| Settings | `PUT /api/settings` | Update workspace settings |

For route parameters and request payload details, see the implementation under `server/routes/`.

## 🧪 Validation checklist

Before using real SMTP delivery, verify the main workflows locally in JSON test mode:

- [ ] Start the frontend and backend.
- [ ] Add, edit, search, and delete a recipient.
- [ ] Import a spreadsheet and review new, existing, duplicate, and invalid row counts.
- [ ] Re-import some contacts and confirm they are classified as existing without losing their metadata.
- [ ] Import a spreadsheet with **Also create a group from this import** enabled; test all, new-only, and existing-only membership.
- [ ] Create directory-wide new-recipient and existing-recipient groups.
- [ ] Create import-specific new-recipient and existing-recipient groups.
- [ ] Confirm smart-group membership is a snapshot and does not change automatically after a later import.
- [ ] Test the Import status and Outreach status filters independently.
- [ ] Test Delete All Contacts and confirm groups are emptied while import and campaign/email history are preserved.
- [ ] Create a group and manage its members.
- [ ] Compose a message using personalization placeholders.
- [ ] Save a draft, reopen it, and check its saved selections.
- [ ] Save and reuse a template.
- [ ] Upload, select, download, and delete an attachment.
- [ ] Queue a test message and inspect per-recipient results.
- [ ] Test Fixed Delay and confirm the configured interval is used between messages.
- [ ] Test Randomized Delay with a small range (for example, 2–5 seconds) and confirm each observed gap stays within the inclusive bounds; repeated values are possible.
- [ ] Change delay Settings after creating a campaign and confirm the existing campaign keeps its original delay configuration.
- [ ] Schedule a message, change delay Settings, and confirm the scheduled message uses the configuration captured when it was scheduled.
- [ ] Pause and resume a campaign from the Campaigns page.
- [ ] Test automatic batch progression with more recipients than the configured batch size.
- [ ] Test manual progression and use Start batch N to continue.
- [ ] Terminate a campaign and confirm remaining queued recipients are cancelled.
- [ ] Schedule a message and cancel it before it is processed.
- [ ] Build the frontend using `npm run build`.

Automated email tests should use a mock or test transport and must never send real emails.

## 📖 User documentation

- [Setup & Configuration Guide](docs/SETUP_AND_USER_GUIDE.md)
- [System User Guide](docs/USER_GUIDE.md)

## 🛣️ Development roadmap

| Phase | Area | Status |
|---|---|---|
| 1 | Foundation, React/Vite, Express API, JSON storage | Implemented |
| 2 | Recipient management and spreadsheet import | Implemented |
| 3 | Recipient groups | Implemented |
| 4 | Composer, templates, and drafts | Implemented |
| 5 | Attachment management | Implemented |
| 6 | SMTP configuration and individual sending | Implemented |
| 7 | Sequential queue and progress | Implemented |
| 8 | Email history and dashboard | Implemented |
| 9 | Scheduling and workspace settings | Implemented |
| 10 | Fixed and randomized sending delays | Implemented |

## 🤝 Contributing

Contributions, suggestions, and bug reports are welcome.

1. Fork the repository.
2. Create a focused feature branch.
3. Make and test your changes locally.
4. Open a pull request with a clear description of the change.

Please do not include real contact data, uploaded documents, SMTP credentials, or private environment files in commits.

## 📄 License

MailPilot is licensed under the Apache License 2.0. See [LICENSE](LICENSE) for details.

---

<div align="center">

<strong>Built to make individual outreach simpler.</strong>

<a href="https://github.com/TalhaIrfan-dev/MailPilot">
  <img src="https://capsule-render.vercel.app/api?type=waving&color=8E7CFF,6C5CE7&height=110&section=footer" width="100%" alt="Animated footer" />
</a>

</div>


## Smart Contact Management

MailPilot maintains a central contact registry and compares trimmed, lowercased primary email addresses during each Excel/CSV import. The import summary separates newly added contacts, contacts already in the directory, duplicate rows within the file, and invalid rows. Existing contacts are updated with non-empty imported details while their import and outreach metadata is retained.

### How new and existing status works

- **New recipient:** A contact first added by an import. It has an import count of one.
- **Existing recipient:** A contact already in the directory before the current import. This includes manually added contacts and contacts imported previously. After a repeat import, its import count increases.
- **Duplicate row:** A repeated primary email within the same spreadsheet. Duplicate rows are skipped.
- **Invalid row:** A row that does not contain the required valid contact details. Invalid rows are skipped.

The Recipients page keeps import status separate from outreach status. A contact can be existing but never contacted. Only real SMTP attempts update outreach metadata; JSON test-mode simulations do not count as real outreach.

### Import history and groups

Import history records each source filename, date, classification counts, and the contact IDs associated with that import. During import, you can optionally create a group and choose to include all valid contacts from that file, only the new contacts, or only the existing contacts from that file.

The Groups page also supports four smart-group options:

- **All new recipients (entire directory):** all contacts currently imported exactly once.
- **All existing recipients (entire directory):** all manually added contacts and all contacts imported more than once.
- **New recipients from a specific import:** contacts classified as new in the selected import.
- **Existing recipients from a specific import:** contacts classified as existing in the selected import.

Directory-wide groups do not need a source import. Import-specific groups require one. Smart groups store a snapshot of the matching contact IDs when created; later imports do not automatically update their membership. Custom groups remain available for manually managed membership.

### Bulk deletion and preserved records

**Delete All Contacts** removes all contacts from the directory and clears membership from existing groups. It preserves group records, import history, campaign records, and email history. This action cannot be undone; back up `server/data/` before using it. The next import starts with an empty contact directory, so previously imported addresses are classified as new again.

Primary email is the unique matching key. Backup email is stored as an alternate contact detail and is not used for deduplication.

### Live campaign delay control

The Campaigns page lets you change the minimum and maximum sending delay (in seconds) while a campaign is queued, sending, or paused. Applying a new range immediately recalculates the active waiting countdown; an email already in progress is not interrupted. The range is saved with the campaign (whole seconds, maximum 24 hours).

### Runtime batch progression

On the Campaigns page, switch an active campaign between **Automatic** and **Manual** batch progression. Automatic mode starts the next batch when the current batch finishes. Manual mode pauses at the batch boundary until **Start batch** is selected. The mode can be changed while a campaign is queued, sending, paused, or waiting for the next batch.


### Add contacts to existing groups

During an Excel/CSV import, you can choose to create a new group or add the selected imported contacts to an existing group. You can include all contacts from the file, only new recipients, or only existing recipients. The same create-new-or-add-existing choice is available when grouping all failed campaign recipients or only the failed recipients you selected. Existing group membership is preserved; duplicate members are not added twice.

### Edit a campaign message while it is active
Open **Campaigns** and choose **Edit message** on a queued, sending, paused, or waiting campaign. Update the subject and body, then save. The email already being transmitted keeps its original content; all recipients still queued use the revised message. You can pause a campaign first, edit it, and resume it later. Completed campaigns cannot be edited. Previous message versions are retained in the campaign queue record.
