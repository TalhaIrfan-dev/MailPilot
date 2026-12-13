# MailPilot — Setup & User Guide

This guide explains how to install MailPilot on Windows, configure email sending, run the application, and use its main features.

- Main project overview: [README.md](../README.md)
- System usage instructions: [USER_GUIDE.md](USER_GUIDE.md)
- Repository: https://github.com/TalhaIrfan-dev/MailPilot
- Release/default branch: `main`

---

## 1. What you need

Install these before starting:

1. **Node.js 20 or newer** — includes npm. Download from https://nodejs.org/
2. **Git** — download from https://git-scm.com/
3. A code editor such as Visual Studio Code (recommended).
4. An SMTP-enabled email account only if you want to send real emails. You can run and explore MailPilot without SMTP using its safe JSON test mode.

Check that Node.js, npm, and Git are installed. Open PowerShell or the VS Code terminal and run:

```powershell
node --version
npm --version
git --version
```

Node should report version 20 or newer.

## 2. Download the project

Open PowerShell and run:

```powershell
git clone https://github.com/TalhaIrfan-dev/MailPilot.git
cd MailPilot
git checkout main
```

If you already have the project folder, open its terminal and switch to the development branch:

```powershell
git checkout main
git pull origin main
```

Do not put your private `server/.env` file, contacts, or uploaded documents into Git.

## 3. Install dependencies

Run these commands from the main `MailPilot` folder:

```powershell
npm install
npm install --prefix server
npm install --prefix client
```

Wait for all three commands to finish successfully.

## 4. Create the backend environment file

MailPilot reads its private environment settings from **`server/.env`**.

From the project root, create it using PowerShell:

```powershell
Copy-Item .env.example server/.env
```

If you use Command Prompt instead:

```cmd
copy .env.example server\.env
```

Open `server/.env` in your editor. It should contain settings similar to:

```env
PORT=5000
NODE_ENV=development
CLIENT_ORIGIN=http://localhost:5173

EMAIL_TRANSPORT=json

SMTP_HOST=
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=
SMTP_PASS=
SMTP_FROM_NAME=MailPilot
SMTP_FROM_EMAIL=

EMAIL_SEND_DELAY_MS=1000
EMAIL_SCHEDULER_INTERVAL_MS=5000
```

**Important:** Keep this file private. It contains email credentials when SMTP is configured. Never commit it or share its password.

## 5. Start MailPilot

Open a terminal in the main project folder and run:

```powershell
npm run dev
```

This starts both the frontend and backend.

Open the frontend in your browser:

- MailPilot: http://localhost:5173
- Backend health check: http://localhost:5000/api/health

Keep the terminal running while you use the app. To stop both services, press `Ctrl + C` in that terminal.

If you need to run them separately, open two terminals in the project root:

**Terminal 1 — backend**
```powershell
npm run dev:server
```

**Terminal 2 — frontend**
```powershell
npm run dev:client
```

If the browser says the API is offline, check that the backend terminal is still running and that the health-check URL opens.

---

## 6. Configure SMTP to send real emails

### First understand the two transport modes

| Setting | What happens |
|---|---|
| `EMAIL_TRANSPORT=json` | Safe test mode. Creates test message output; it does not send an email to a real recipient. |
| `EMAIL_TRANSPORT=smtp` | Uses the SMTP server and credentials configured below to attempt real email delivery. |

**Start with `json` mode.** Test recipient management, drafts, templates, queue, and scheduling before enabling SMTP.

### SMTP environment variables — what each one means

Edit only the values in `server/.env`:

| Variable | What to enter | Example / explanation |
|---|---|---|
| `EMAIL_TRANSPORT` | Transport mode | Use `json` for testing; set to `smtp` for real sending. |
| `SMTP_HOST` | Outgoing mail server hostname from your email provider | Gmail's SMTP host is `smtp.gmail.com`. Other providers have different hostnames. |
| `SMTP_PORT` | Port supplied by your email provider | Common submission ports are 587 (STARTTLS) or 465 (implicit TLS). Follow your provider's instructions. |
| `SMTP_SECURE` | Whether the connection uses implicit TLS immediately | Usually `false` with port 587; usually `true` with port 465. |
| `SMTP_USER` | Account used to authenticate with SMTP | Usually the full email address. |
| `SMTP_PASS` | SMTP password or provider-generated app password | Do not use or share your normal password unless your provider explicitly instructs it. |
| `SMTP_FROM_NAME` | Display name shown beside the sender address | Example: `Talha Irfan` or `MailPilot`. |
| `SMTP_FROM_EMAIL` | Sender email address placed in the From header | Must be an address your SMTP account is authorized to send as. |

### Example: Gmail SMTP

For a Gmail account, a typical configuration is:

```env
EMAIL_TRANSPORT=smtp

SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false

SMTP_USER=youraddress@gmail.com
SMTP_PASS=your_google_app_password
SMTP_FROM_NAME=Your Name
SMTP_FROM_EMAIL=youraddress@gmail.com
```

Replace the example values with your own. Gmail generally requires 2-Step Verification and an App Password for this type of SMTP authentication, where App Passwords are available for the account. Generate it in your Google Account security settings. Do not paste it into chat, commit it, or put it in frontend code.

If you use a university or organization email address, **do not assume Gmail's SMTP host will work**. Ask the university IT/email administrator for the correct SMTP hostname, port, TLS mode, authentication username, and permitted sender address. Some organizations disable SMTP password authentication or require another sending method.

### Which sender address will recipients see?

MailPilot sends using the configured `SMTP_FROM_EMAIL` and `SMTP_FROM_NAME` values. The SMTP account authenticates using `SMTP_USER` and `SMTP_PASS`.

The From address must be permitted by the email provider. Setting another person's address in `SMTP_FROM_EMAIL` does not grant permission to send as that person. The provider may reject the message, rewrite the sender, or mark it as sent on behalf of the authenticated account. Use only an address you own or have been authorized to send from.

### After changing SMTP settings

1. Save `server/.env`.
2. Stop the backend with `Ctrl + C`.
3. Start it again using `npm run dev` (or `npm run dev:server`).
4. Confirm the app is connected.
5. Test with an address you control before sending to a larger recipient list.
6. Check the Email history page for individual results.

The backend reads `server/.env` when it starts. Changing the file without restarting the backend will not apply the new settings.

### Sending delay

`EMAIL_SEND_DELAY_MS=1000` is the environment fallback for the fixed delay in milliseconds. Workspace Settings can select either **Fixed delay** (the same interval between emails) or **Randomized delay** (a new independent delay for each gap between emails). Randomized mode accepts minimum and maximum whole-number values with a shared unit of seconds, minutes, or hours. Both endpoints are inclusive, and the maximum allowed range is 24 hours. A campaign snapshots its delay configuration when created; scheduled emails snapshot it when scheduled. Changing Settings does not change an existing campaign.

The queue is sequential and runs in the backend process. Always respect your SMTP provider's sending limits and policies; randomized timing is a pacing option, not a way to bypass provider restrictions.

### Example: configure and verify a randomized delay

For a short local test, open **Settings** and choose:

| Setting | Test value |
|---|---:|
| Delay mode | Randomized |
| Minimum | 2 |
| Maximum | 5 |
| Unit | Seconds |

Save Settings, then create a small campaign containing a few test addresses that you control. Keep `EMAIL_TRANSPORT=json` enabled while checking the queue behavior. Observe the time between consecutive queue items: each gap should be within 2–5 seconds, inclusive. A value may repeat because each delay is selected independently. There is no delay after the final message.

To compare modes, switch to **Fixed delay**, configure a short interval, and create a new test campaign. The gaps should use that fixed interval. Settings are captured when a campaign is created, so changing the delay configuration affects new campaigns rather than campaigns already in progress. Scheduled messages capture the delay configuration when they are scheduled.

This is a behavior check, not a delivery-speed guarantee. Scheduler timing, process load, and SMTP response time can affect the total time observed. Do not use randomized timing to exceed or evade your provider's sending limits.


`EMAIL_SCHEDULER_INTERVAL_MS=5000` controls how often the scheduler checks for due jobs (5000 ms = 5 seconds).

---

## 7. How to use MailPilot

### Step 1 — Add or import recipients

1. Open **Recipients** from the left navigation.
2. To add one person, click **Add recipient**.
3. Enter their full name and email address. Organization and notes are optional.
4. Click **Save recipient**.

To import a spreadsheet:

1. Prepare an Excel `.xlsx`, `.xls`, or CSV file.
2. Include a column containing each person's name and another containing their email address.
3. Open **Recipients** and click **Import Excel**.
4. Select your file.
5. Review the preview and map the source columns to Name, Email, Backup Email, Organization, Country, Category, and Notes where those columns are present.
6. Click the import button.
7. Review the import summary. Duplicate email addresses and invalid rows are skipped.

The import preview displays up to the first ten rows. The upload is processed in memory; the original spreadsheet is not retained as an uploaded file. Name and primary email are the essential contact fields. Backup Email is stored as an alternate contact detail; the current sending workflow uses the primary Email field. Country is an optional contact field used for directory filtering and the `{{country}}` personalization placeholder. Category is an optional label for classifying contacts.

MailPilot compares trimmed, lowercased primary email addresses with the central contact directory. The import summary distinguishes **new** contacts (added for the first time), **existing** contacts (already in the directory), duplicate rows within the current file, and invalid rows. Re-importing a known address updates its non-empty imported details and increments its import count without resetting its contact or outreach history. Manually added contacts are classified as existing when they later appear in an import. Backup Email is not used for matching.

Before confirming an import, you can optionally enable **Also create a group from this import**. Enter a unique group name and choose **All contacts from this file**, **Only new recipients**, or **Only existing recipients**. MailPilot creates the group from the selected valid contacts after the import. Import history is available on the Recipients page and records the filename, date, counts, and contact IDs.

### Step 2 — Create recipient groups

Open **Groups** and create a group with a unique name. Choose one of these membership options:

- **Custom group (add members later):** create an empty group and add or remove recipients manually.
- **All new recipients (entire directory):** include every contact currently imported exactly once.
- **All existing recipients (entire directory):** include manually added contacts and contacts imported more than once.
- **New recipients from a specific import:** select an import and include the contacts classified as new in that file.
- **Existing recipients from a specific import:** select an import and include the contacts classified as existing in that file.

The Source import selector is shown only for import-specific options. Directory-wide options collect matching contacts across the complete current directory.

Smart groups store a snapshot of matching contact IDs when created. A later import does not automatically update the membership of an existing smart group. You can edit group membership afterward. A recipient can belong to more than one group. Deleting a group does not delete its recipients.

You can alternatively create an import-specific group during spreadsheet import by enabling **Also create a group from this import**, entering a unique group name, and selecting all, new-only, or existing-only contacts.

### Step 3 — Compose an email

1. Open **Compose**.
2. Enter an email subject.
3. Write the message body.
4. Select individual recipients, groups, or both.
5. Use **Select all contacts** when you want to select every imported contact; use **Clear selection** to clear individual selections.
6. Search the recipient list if you need specific people.
7. Use personalization placeholders to make each message specific to its recipient.
8. Review the preview before sending.

Supported placeholders:

| Placeholder | Example output |
|---|---|
| `{{name}}` | Ayesha Khan |
| `{{email}}` | ayesha@example.com |
| `{{organization}}` | Example University |
| `{{country}}` | Pakistan |

For example, write `Dear {{name}},` in the body. Each recipient's message will use their own name.

When both individuals and groups are selected, duplicate recipient targets are removed so the same contact is not intentionally added twice to the batch.

### Step 4 — Save and reopen a draft

1. Prepare the subject, body, recipient selections, groups, and attachments.
2. Click **Save Draft**.
3. Open the Saved Drafts section to find it later.
4. Select a draft to load it back into the composer.
5. Review the recipient and group selections before sending.

Drafts store the message and selected IDs. If a saved recipient, group, or attachment has since been deleted, that selection cannot be restored. MailPilot may show an unavailable-selection warning; choose replacement recipients or groups before sending. Saving a draft does not send any email.

### Step 5 — Save and reuse a template

1. Prepare the subject and body you want to reuse.
2. Save the message as a template.
3. Later, choose that template in Compose.
4. Edit the content for the current email before saving or sending.

Templates are reusable message starting points. Review all text and placeholders before every send.

### Step 6 — Add attachments

Use the attachment controls in the Compose workspace to upload and select documents for the current message. Supported file types include PDF, DOC/DOCX, XLS/XLSX, CSV, TXT, PNG, JPG, and JPEG. The current server upload route enforces a 10 MB per-file limit.

Only attach files you are authorized to share. Check that you have selected the correct documents before sending.

### Step 7 — Queue and send messages

1. Confirm `EMAIL_TRANSPORT=json` while testing.
2. Select recipients and/or groups.
3. Review subject, body, personalization, and attachments.
4. Use the send/queue action in Compose.
5. Open the queue/progress area and monitor each recipient's result.

The queue sends messages individually and sequentially. Open the **Campaigns** page to monitor campaign progress, batch breakdowns, and individual recipient results. Campaign controls include:

- **Pause / Resume:** Temporarily stop or continue an active campaign. A message already being processed may finish before the pause takes effect.
- **Automatic batch progression:** The next batch starts after the current batch completes.
- **Manual batch progression:** The campaign waits after each batch. Select **Start batch N** on the Campaigns page when you are ready to continue.
- **Terminate:** Stop the campaign and cancel recipients that are still queued. A message already being sent may finish; messages already sent cannot be recalled.

The Campaigns page refreshes active campaign information automatically. You can also use its Refresh button.

**JSON test mode does not send real email.** A test-mode result marked sent means the test transport generated the message, not that a recipient received it.

When you are ready for real sending, configure SMTP as described in Section 6, restart the backend, and send a small test to an email address you control.

### Step 8 — Schedule an email

1. Prepare the message and select recipients/groups.
2. Open the scheduling section in Compose.
3. Choose a future date and time.
4. Save the scheduled job.
5. Review it in the scheduled email area.
6. Cancel it if it is still marked scheduled and you no longer want it processed.

When the scheduled time arrives, the scheduler transfers the job into the sending queue. Once processing begins, it can no longer be cancelled through the scheduled-job cancellation action.

### Step 9 — Monitor campaigns

Open **Campaigns** from the left navigation after adding a campaign to the queue. Each campaign shows its subject, creation time, total recipients, processing progress, status, batch breakdown, and recipient-level results. Status counts distinguish queued, sending, sent, failed, and cancelled recipients. Cancelled recipients are those that were still queued when a campaign was terminated; they are not SMTP delivery failures.

For click-by-click instructions for every workspace page, see the [System User Guide](USER_GUIDE.md).

### Step 10 — Review email history and dashboard

- **Email history** shows individual recipient results. Search and use the available filters to inspect statuses, batches, and errors.
- **Dashboard** summarizes workspace and delivery activity.
- In JSON test mode, remember that a generated test message is not a real delivery.
- In SMTP mode, an accepted message means the SMTP server accepted it; it does not guarantee inbox placement.

### Step 11 — Change workspace settings

Open **Settings** to change preferences such as:

| Setting | Purpose |
|---|---|
| Sender display name | Workspace sender-name preference |
| Theme | System, light, or dark |
| Sending delay mode | Fixed interval or independently randomized interval between messages |
| Randomized delay bounds | Minimum, maximum, and unit (seconds, minutes, or hours; maximum 24 hours) |
| Fixed delay | Existing fixed interval for newly created queue batches |
| Maximum recipients per batch | Batch-size preference (1–100) |
| Maximum attachment size | Preference value; current upload enforcement remains 10 MB |
| Email signature | Stores a reusable signature preference; it is not automatically appended to messages yet |

Click **Save settings** to store preferences. These are saved locally in `server/data/settings.json`.

**SMTP credentials are not entered on the Settings page.** Configure them only in `server/.env`.

---

## 8. Where does MailPilot save its data?

MailPilot stores application records in JSON files under:

```text
server/data/
```

Uploaded documents are stored under:

```text
server/uploads/
```

These files are local to the computer running the backend and are excluded from Git. Back up both folders privately if you want to preserve contacts, drafts, templates, settings, history, scheduled jobs, and uploaded files.

Do not share these folders publicly: they may contain personal information and documents.

## 9. Common problems

| Problem | What to check |
|---|---|
| Frontend says API offline | Confirm the backend is running and open http://localhost:5000/api/health. |
| Port 5000 or 5173 is already in use | Close the other process using that port or configure an available port and matching client origin. |
| Changes to SMTP are not applied | Restart the backend after editing `server/.env`. |
| SMTP is not configured | Check `EMAIL_TRANSPORT=smtp` and confirm `SMTP_HOST`, `SMTP_USER`, `SMTP_PASS`, and `SMTP_FROM_EMAIL` are filled correctly. |
| Authentication fails | Verify the provider's SMTP settings and use the required app password or supported authentication method. |
| Sender address is rejected or rewritten | Use an address authorized by the authenticated SMTP account/provider. |
| Draft warns about unavailable selections | A saved recipient, group, group member, or attachment may have been deleted. Select valid replacements. |
| Queue reports a failed message | Open Email history and read the error for that recipient; also check provider limits and SMTP configuration. |
| Test message is not received | JSON test mode does not send real email. Configure SMTP for real sending. |

## 10. Safe-use checklist

Before sending a real batch:

- [ ] Confirm that `EMAIL_TRANSPORT=smtp` is intentional.
- [ ] Confirm SMTP credentials are private and correct.
- [ ] Confirm the From address is authorized by the SMTP provider.
- [ ] Send a test to an address you control.
- [ ] Check recipient addresses and group membership.
- [ ] Review personalized subject and body previews.
- [ ] Check attachments for accuracy and privacy.
- [ ] Respect the email provider's sending limits and applicable email/privacy rules.

---

If you find a bug, record the steps to reproduce it and include the relevant error message, but never include passwords, app passwords, private contact lists, or personal documents.


## Smart Contact Registry Data

The contact registry remains JSON-backed. On startup, MailPilot creates `imports.json` when it does not already exist and backfills missing outreach metadata from preserved email history. Existing contact, group, campaign, and email-history files are retained.

Primary email addresses are trimmed and lowercased for matching. Imported contacts store first/last import timestamps, import counts, and first/last import IDs. A contact first introduced by an import has an import count of one; each later import of that address increments the count and classifies it as existing for that import. Contacts created manually have no import ID and are treated as existing when viewed in the directory or when they later appear in an import.

Import records store the source filename, timestamp, new/existing/duplicate/invalid counts, and contact IDs classified during that specific import. Groups created from an import or from directory-wide smart-group options save a snapshot of member contact IDs; membership is not dynamically recalculated after later imports.

SMTP outreach metadata is maintained on contact records. Only real SMTP attempts update that metadata; JSON transport simulations are intentionally excluded. Delete All Contacts removes the directory entries and clears existing group membership while retaining group records, import records, and campaign/email history. A future import after bulk deletion starts against an empty directory and classifies those addresses as new again.

Back up the `server/data/` directory before bulk deletion or manual JSON edits.
