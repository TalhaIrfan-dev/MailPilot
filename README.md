# MailPilot

**Your emails, organized and delivered.**

MailPilot is a local-first email management application for importing recipients, organizing groups, composing personalized emails, managing attachments, and sending separate individual messages.

## Current development status

Phase 1 establishes the React frontend, Express API, local JSON storage foundation, private upload directories, and development workflow. Feature navigation is being added as later phases are implemented.

## Technology stack

- Frontend: React and Vite
- Backend: Node.js and Express
- Persistent application records: local JSON files
- Uploaded documents: local file system
- Planned integrations: SheetJS (xlsx), Multer, Nodemailer
- HTTP: REST API
- Configuration: dotenv

**MailPilot does not use MySQL, MongoDB, SQLite, or any other database.** Application records are stored in JSON files on the local computer.

## Prerequisites

- Node.js 20 or newer
- npm

## Installation

Clone the repository and switch to the foundation branch:

\`\`\`bash
git clone https://github.com/TalhaIrfan-dev/MailPilot.git
cd MailPilot
git checkout feature/phase-1-foundation
\`\`\`

Install root, backend, and frontend dependencies:

\`\`\`bash
npm install
npm install --prefix server
npm install --prefix client
\`\`\`

Create the backend environment file.

Windows PowerShell:
\`\`\`powershell
Copy-Item .env.example server/.env
\`\`\`

Command Prompt:
\`\`\`cmd
copy .env.example server\\.env
\`\`\`

Review server/.env and change values when needed. Never commit this file.

## Run in development

From the repository root:

\`\`\`bash
npm run dev
\`\`\`

- Frontend: http://localhost:5173
- Backend: http://localhost:5000
- API health check: http://localhost:5000/api/health

The frontend displays the backend connection status in the sidebar.

Run either application separately with npm run dev:server or npm run dev:client.

## Local storage

The backend initializes these files inside server/data/ on first startup:

- recipients.json
- groups.json
- templates.json
- drafts.json
- email-history.json
- email-batches.json
- attachments.json
- settings.json

The centralized storage service is server/services/jsonStore.js. It provides JSON read, write, and update operations. Writes are serialized per file and saved through a temporary file followed by a rename. Missing files are initialized with defaults; malformed JSON is reported instead of silently overwritten.

Uploaded documents will be kept under server/uploads/, organized into folders for Excel files, CVs, transcripts, certificates, motivation letters, and other documents. These local data and upload contents are excluded from Git.

## Environment variables

See .env.example for the available settings. SMTP settings are placeholders for a later email-sending phase. Credentials must remain on the backend and must never be exposed to the React application.

## Backup

Before updating or moving the application, stop the backend and make a private copy of server/data/ and server/uploads/. Keep backups outside the Git repository because these folders may contain personal information and private documents.

## Project structure

\`\`\`text
MailPilot/
├── client/
│   ├── src/
│   │   ├── App.jsx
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
│   ├── services/
│   │   └── jsonStore.js
│   ├── uploads/              # Private local documents; ignored by Git
│   ├── app.js
│   └── package.json
├── .env.example
├── .gitignore
├── package.json
└── README.md
\`\`\`

## Development phases

1. Foundation and JSON storage
2. Excel importing and recipient management
3. Recipient groups
4. Email composer, templates, and drafts
5. Attachment management
6. SMTP configuration and individual email sending
7. Sending queue and progress
8. Email history and dashboard
9. Settings, testing, and documentation

Automated email tests must use a mock/test transport. They must never send real emails.
