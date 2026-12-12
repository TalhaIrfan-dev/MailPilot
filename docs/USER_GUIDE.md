# MailPilot — System User Guide

This guide explains how to use the MailPilot interface after installation and startup.

- Installation and SMTP configuration: [Setup & Configuration Guide](SETUP_AND_USER_GUIDE.md)
- Project overview: [README.md](../README.md)

## 1. Open the workspace

Start MailPilot from the project folder:

```bash
npm run dev
```

Open http://localhost:5173 in your browser. Keep the terminal running while using the application. The API status appears near the bottom of the sidebar; it should show **online**.

The left navigation contains:

| Page | Purpose |
|---|---|
| Dashboard | Workspace overview and quick statistics |
| Recipients | Add, import, search, edit, and delete contacts |
| Groups | Organize contacts into reusable recipient groups |
| Compose | Prepare messages, select recipients, save drafts/templates, schedule or queue messages |
| Campaigns | Monitor queued campaigns and control batch progression |
| Email history | Review individual message outcomes |
| Settings | Configure workspace preferences |

The Attachments navigation item may appear as **Soon**; attachment upload and selection are available inside Compose.

## 2. Dashboard

The Dashboard is the starting page. It summarizes saved recipients, organizations, and email activity. Use the left navigation to move to another workspace page.

## 3. Manage recipients

### Add a contact

1. Open **Recipients**.
2. Select **Add recipient**.
3. Enter the person's name and primary email address.
4. Optionally enter Backup Email, Organization, Country, Category, and Notes.
5. Save the contact.

The primary Email is used by the current sending workflow. Backup Email is stored as an alternate contact detail; it is not automatically used as a fallback destination.

### Import an Excel or CSV list

1. Prepare an `.xlsx`, `.xls`, or `.csv` file with one contact per row.
2. Include a name column and a primary email column. Optional columns can include Backup Email, Organization, Country, Category, and Notes.
3. On **Recipients**, select **Import Excel** and choose the file.
4. Review the preview and map each source column to the matching MailPilot field.
5. If you want a group created from this file, enable **Also create a group from this import**, enter a unique group name, and choose its membership:
   - **All contacts from this file** — every valid contact in this import, whether new or existing.
   - **Only new recipients** — contacts added to the directory for the first time by this import.
   - **Only existing recipients** — contacts that were already in the directory before this import.
6. Confirm the import. If group creation is enabled, MailPilot creates the named group from the selected contacts.
7. Review the import summary and the Import history section, which show new, existing, duplicate, and invalid counts.

Use the sample CSV template linked on the Recipients page. The preview shows up to ten rows. Invalid rows and duplicate primary email addresses within the same file are skipped. A primary email is trimmed and lowercased for matching. Backup Email is not used to identify duplicates.

### Search, edit, or delete

Use the search field to find contacts. Use a contact's edit action to update its details. Deleting a contact removes it from the local contact list. Review group membership and saved drafts if you later see unavailable selections.

## 4. Organize recipients into groups

Open **Groups** and create a group with a unique name. Choose the membership type:

- **Custom group (add members later):** create an initially empty group, then add or remove contacts manually.
- **All new recipients (entire directory):** include every contact currently imported exactly once.
- **All existing recipients (entire directory):** include manually added contacts and contacts imported more than once.
- **New recipients from a specific import:** choose a recorded import and include only the contacts classified as new in that import.
- **Existing recipients from a specific import:** choose a recorded import and include only the contacts classified as existing in that import.

The Source import selector appears only for the two import-specific options. Directory-wide options use the complete current contact directory and do not require selecting a file.

Smart groups are snapshots: MailPilot saves the matching contact IDs as group members when the group is created. Later imports do not automatically add or remove members from an existing smart group. You can manage membership afterward. A contact may belong to more than one group. Selecting the same contact directly and through a group does not intentionally create duplicate queue recipients.

You can also create an import-specific group directly in the spreadsheet import flow by enabling **Also create a group from this import**. Choose all contacts, only new recipients, or only existing recipients and provide a unique group name.

## 5. Compose a message

1. Open **Compose**.
2. Choose the batch progression setting:
   - **Automatically after the previous batch completes**: subsequent batches begin automatically.
   - **I will start each next batch manually**: the campaign waits after each batch until you start the next one on Campaigns.
3. Select one or more recipient groups, individual contacts, or both.
4. Use **Select all contacts** to select all contacts, or **Clear selection** to clear direct contact selections.
5. Search the contact list when needed.
6. Choose a saved template if you want to use one.
7. Enter the subject and message body.
8. Review the live preview for a selected recipient.

### Personalization

Use these placeholders in the subject or body:

| Placeholder | Replaced with |
|---|---|
| `{{name}}` | Recipient's name |
| `{{email}}` | Recipient's primary email address |
| `{{organization}}` | Recipient's organization |
| `{{country}}` | Recipient's country |

Example:

```text
Dear {{name}},

I am contacting you at {{organization}}.

Kind regards,
Your Name
```

If a contact has no country value, `{{country}}` is replaced with an empty string. MailPilot prepares an individual message for each selected recipient. Review the preview and message content before sending.

## 6. Save drafts and templates

### Drafts

1. Prepare your subject, body, recipient/group selections, and attachments.
2. Select **Save draft**.
3. Find the saved item in **Saved drafts** on Compose.
4. Select it to restore the message.

Drafts store selected contact, group, and attachment IDs. If an item was deleted after the draft was saved, MailPilot cannot restore that selection. Review any warning and select valid replacements before sending.

### Templates

1. Prepare a reusable subject and message.
2. Select **Save as template**.
3. Enter a template name and save.
4. Later, choose the template from **Use a saved template** in Compose.
5. Review and edit the content for the current campaign.

Templates save message content, not a guarantee that old recipient selections or attachments will be present.

## 7. Add attachments

1. In Compose, expand **Add attachments**.
2. Choose a category, such as CV / Resume, Transcript, Certificate, Motivation letter, or Other.
3. Select **Upload file** and choose a supported file.
4. Tick the file to attach it to the current message.
5. Use Download to inspect it or Delete to remove it from local storage.

The per-file upload limit is 10 MB. Supported types include PDF, Word, Excel, CSV, TXT, PNG, JPG, and JPEG. Only attach files you are authorized to share.

## 8. Schedule an email

1. Compose the message and select recipients/groups.
2. Expand **Schedule this email**.
3. Choose a future date and time.
4. Select **Schedule email**.
5. Review the scheduled item in the Scheduled emails area on Compose.
6. Select **Cancel** while its status is still scheduled if you no longer want it sent.

When due, the scheduler transfers the job to the sending queue. Once it has entered queue processing, the scheduled-job cancellation action is no longer available.

## 9. Queue a campaign

Before queueing, check the subject, body, recipient count, preview, and attachments. Select **Send individually** and confirm the prompt.

- With `EMAIL_TRANSPORT=json`, MailPilot simulates message generation. No real email is delivered.
- With `EMAIL_TRANSPORT=smtp`, the backend attempts real delivery using the SMTP settings in `server/.env`.

For SMTP setup, sender identity, and credential safety, follow the [Setup & Configuration Guide](SETUP_AND_USER_GUIDE.md). Always test with an address you control before sending to a large list.

## 10. Monitor and control campaigns

Open **Campaigns** from the left navigation. Campaign cards show the subject, mode (JSON test or SMTP), creation time, recipient count, progress, current status, and batch breakdown.

Each campaign shows counts for queued, sending, sent, failed, and cancelled recipients. Expand **Recipient results** to inspect the result for each contact.

### Recover failed recipients

When a campaign has failed recipients, choose **Review & retry all failed** to open Compose with only failed contacts selected and the original subject, body, attachments, and batch progression prefilled. Review the recipients and message before selecting **Send individually**; MailPilot does not send automatically. Expand **Recipient results** to select individual failed recipients and choose **Review & retry selected**. Successful recipients from the original campaign are never included in retry selections.

Choose **Create group from all failed** or select specific failed recipients and choose **Create group from selected** to save them as a reusable custom group. A retry is a separate campaign linked to the original campaign; the original campaign results remain unchanged.

### Automatic progression

If Automatic was selected in Compose, the worker continues to later batches after the current batch finishes. No manual action is required to advance the batch.

### Manual progression

If Manual was selected, the campaign changes to **Waiting next batch** after completing the current batch. Select **Start batch N** on that campaign card when you are ready to continue.

### Pause and resume

- Select **Pause** to pause an active campaign.
- Select **Resume** to continue a paused campaign.

An email already being processed may finish before a pause takes effect.

### Terminate

Select **Terminate** and confirm the warning to stop a campaign. Remaining queued recipients are marked **cancelled**. An email already being sent may still finish, and emails already sent cannot be recalled. Termination cannot be undone.

## 11. Email history

Open **Email history** to review individual message records and their outcomes. Use the available search and filters to find a recipient, subject, status, or error. A successful JSON test result means the test transport generated the message; it does not mean the recipient received an email. An SMTP server accepting a message also does not guarantee inbox placement.

## 12. Settings

Open **Settings** to change available workspace preferences, including:

- Sender display-name preference
- Light or dark theme
- Fixed or randomized delay between queued emails (minimum, maximum, and seconds/minutes/hours)
- Maximum recipients per batch (1–100)
- Maximum attachment-size preference
- Email signature preference

For sending delay, choose **Fixed delay** to use the same interval between emails, or **Randomized delay** to independently choose a delay between the configured minimum and maximum. Randomized bounds use whole numbers and can be expressed in seconds, minutes, or hours (up to 24 hours). The bounds are inclusive, so a repeated delay value is possible. A campaign keeps the delay configuration captured when it is created; changing Settings does not alter an existing campaign. Scheduled emails capture the delay configuration when they are scheduled.

The current upload route enforces a 10 MB per-file limit. The signature preference is stored but is not automatically appended to messages yet.

### Example: test the delay settings

To verify the behavior without sending real email:

1. Keep `EMAIL_TRANSPORT=json` in `server/.env`.
2. Open **Settings** and select **Randomized delay**.
3. Set Minimum to `2`, Maximum to `5`, and Unit to **Seconds**.
4. Save the settings.
5. Create a new small campaign using test contacts.
6. Observe the gaps between consecutive queue items. Each configured random gap should be between 2 and 5 seconds, inclusive. The same value can occur more than once.
7. Switch to **Fixed delay**, save a fixed interval, and create another campaign to compare the behavior.

There is no delay after the final message. A campaign keeps the delay settings captured at campaign creation, and a scheduled email keeps the settings captured when it was scheduled. Changing Settings therefore applies to newly created campaigns and newly scheduled emails, not to work that has already captured its configuration.

Actual elapsed time can also include processing and transport overhead. Always respect your SMTP provider's limits; delay settings control pacing and do not increase your permitted sending quota.


SMTP credentials are not configured on the Settings page. They belong only in the private backend `server/.env` file.

## 13. Local data and privacy

MailPilot stores application records in JSON files under `server/data/` and uploaded documents under `server/uploads/` on the computer running the backend. These folders may contain personal contact details and private documents.

Back up these folders privately. Do not commit them, publish them, or share them with people who should not access the data.

## 14. Before sending a real campaign

- [ ] Confirm the recipient list and group membership.
- [ ] Check the primary email addresses.
- [ ] Review the subject, body, and personalization preview.
- [ ] Confirm attachments are correct and safe to share.
- [ ] Confirm the intended automatic or manual batch progression.
- [ ] Verify SMTP configuration and authorized sender address.
- [ ] Send a small test to an address you control.
- [ ] Check Campaigns and Email history for results.

For installation errors, SMTP troubleshooting, and environment variables, see [SETUP_AND_USER_GUIDE.md](SETUP_AND_USER_GUIDE.md).


## Smart Contact Import and Outreach Tracking

When you import an Excel or CSV file, MailPilot compares each normalized primary email address with the contacts already saved in the directory.

### Import classifications

- **New:** The email address was not in MailPilot before this import.
- **Existing:** The email address was already in the directory, including contacts added manually or by an earlier import.
- **Duplicate row:** The same email appears more than once in the current file after normalization.
- **Invalid:** The row does not pass the contact validation rules.

Existing contacts are updated only with non-empty imported values. Their first-import and outreach metadata are retained.

### Create a group during import

In the import preview, enable **Also create a group from this import**, enter a unique group name, and choose one membership scope:

- All contacts from this file.
- Only new recipients.
- Only existing recipients.

The group contains the matching contacts from that import only.

### Create a smart group later

On the Groups page, choose one of four smart-group options:

- **All new recipients (entire directory):** every currently new contact in the directory.
- **All existing recipients (entire directory):** every currently existing contact in the directory.
- **New recipients from a specific import:** only contacts classified as new in the selected import.
- **Existing recipients from a specific import:** only contacts classified as existing in the selected import.

Directory-wide groups do not require a source import. Import-specific groups ask you to select one. Both types store a snapshot of matching contacts at creation time; later imports do not automatically change existing group membership. Custom groups continue to work as before.

### Import and outreach status

The Recipients page has separate filters for **Import status** and **Outreach status**. Import status describes how often a contact has appeared in imports; outreach status describes email sending activity. These are independent: a contact can be existing but never contacted.

- **New:** imported once and currently present in the directory.
- **Existing:** manually added, or imported more than once.
- **Never contacted:** no real SMTP send attempt has been recorded.
- **Contacted:** at least one successful real SMTP send has been recorded.
- **Failed:** the latest recorded real SMTP attempt failed.

Real SMTP send attempts update outreach metadata. JSON test-mode simulations do not count as real outreach.

### Delete all contacts

Use **Delete All Contacts** on the Recipients page to clear the directory. MailPilot asks for confirmation and reports the number of contacts to be removed. Existing group records are retained but emptied. Campaign/email history and import history are preserved. This action cannot be undone; back up `server/data/` before confirming. Because the directory is empty afterward, a contact imported again later will be classified as new.

## Change a campaign's delay while it is running

Open **Campaigns** and find a queued, sending, or paused campaign. In its **Live sending delay** panel, enter the minimum and maximum delay in whole seconds, then select **Apply new delay**. The minimum must not exceed the maximum; the maximum is 24 hours.

Applying a change immediately recalculates an active waiting countdown using a newly randomized value from the updated range. An email already being sent is not interrupted. The updated delay range is stored with the campaign.

## Change batch progression while a campaign is running

In **Campaigns**, use the **Batch progression** selector on a queued, sending, paused, or waiting campaign.

- **Automatic:** the next batch starts as soon as the current batch finishes.
- **Manual:** MailPilot waits at the end of the current batch. Select **Start batch** when you are ready to continue.

You can switch modes during execution. A change made during a batch controls what happens at the next batch boundary. Switching a campaign from manual to automatic while it is waiting for approval starts the next batch automatically. Paused campaigns remain paused until resumed.


## Add contacts to an existing group

### While importing a file

1. Select an Excel or CSV file and map its columns.
2. Enable **Organize imported contacts into a group**.
3. Choose **Add to an existing group** and select the destination group.
4. Choose whether to add all contacts from the file, only new recipients, or only existing recipients.
5. Complete the import. MailPilot adds those contacts to the selected group without removing its current members or creating duplicate memberships.

### From campaign failures

1. Open **Campaigns** and locate the campaign with failed recipients.
2. Choose **Add all failed to group**, or select individual failed recipients and choose **Add selected to group**.
3. Choose **Add to an existing group**, select the destination, and confirm. You can also choose to create a new group instead.

### Edit an active campaign email
1. Open **Campaigns**.
2. On a queued, sending, paused, or waiting-for-next-batch campaign, select **Edit message**.
3. Update the subject and/or message body, then select **Save changes**.
4. The email currently being transmitted is not changed. All recipients that have not started sending yet use the updated content.
5. You may also pause the campaign, edit the message, and resume it when ready. The revised message is used for the remaining queued recipients.

Completed campaigns are read-only. Previous subject/body versions are retained in the campaign queue record when edits are saved.
