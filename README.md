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

➡️ **[Open the Detailed Setup & User Guide](docs/SETUP_AND_USER_GUIDE.md)**

It covers prerequisites, installation, running the frontend and backend, environment configuration, SMTP setup, and how to use MailPilot's features.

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
      Import Excel and CSV files, preview rows, map columns, validate records, search, edit, and manage contacts.
    </td>
    <td width="50%">
      <h3>👥 Recipient groups</h3>
      Create named groups, manage membership, and select individuals or groups when composing.
    </td>
  </tr>
  <tr>
    <td>
      <h3>✉️ Personalized composer</h3>
      Compose messages with <code>{{name}}</code>, <code>{{email}}</code>, and <code>{{organization}}</code> placeholders.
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
      <h3>⏳ Queue & scheduling</h3>
      Process messages sequentially, monitor progress, pause/resume batches, and schedule future sends.
    </td>
    <td>
      <h3>📊 History & dashboard</h3>
      Search message history, filter outcomes, inspect recipient-level results, and review delivery metrics.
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
git checkout feature/phase-1-foundation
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
- Messages are processed sequentially with a configurable delay.
- Queue progress and per-recipient outcomes are available in the workspace.
- Active batches can be paused and resumed.
- Scheduled messages are transferred to the sending queue when due.
- A scheduled job can be cancelled while it is still scheduled.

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
| Email | `GET /api/email/queue` | List queue batches |
| Email | `GET /api/email/history` | Read email history |
| Email | `POST /api/email/schedule` | Schedule a message |
| Attachments | `GET /api/attachments` | List attachment metadata |
| Attachments | `POST /api/attachments` | Upload a file |
| Settings | `GET /api/settings` | Read workspace settings |
| Settings | `PUT /api/settings` | Update workspace settings |

For route parameters and request payload details, see the implementation under `server/routes/`.

## 🧪 Validation checklist

Before using real SMTP delivery, verify the main workflows locally in JSON test mode:

- [ ] Start the frontend and backend.
- [ ] Add, edit, search, and delete a recipient.
- [ ] Import a spreadsheet and review invalid/duplicate rows.
- [ ] Create a group and manage its members.
- [ ] Compose a message using personalization placeholders.
- [ ] Save a draft, reopen it, and check its saved selections.
- [ ] Save and reuse a template.
- [ ] Upload, select, download, and delete an attachment.
- [ ] Queue a test message and inspect per-recipient results.
- [ ] Pause and resume a queue batch.
- [ ] Schedule a message and cancel it before it is processed.
- [ ] Build the frontend using `npm run build`.

Automated email tests should use a mock or test transport and must never send real emails.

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
