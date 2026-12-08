import { useEffect, useMemo, useState } from "react";

const API = import.meta.env.VITE_API_URL || "http://localhost:5000";
async function request(path, options = {}) {
  const response = await fetch(API + path, options);
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.message || "Request failed.");
  return data;
}
function previewText(value, recipient) {
  return String(value || "")
    .replace(/{{\s*name\s*}}/gi, recipient?.name || "Recipient name")
    .replace(/{{\s*email\s*}}/gi, recipient?.email || "recipient@example.com")
    .replace(/{{\s*organization\s*}}/gi, recipient?.organization || "Organization");
}

export default function ComposePage({ onMessage, onError }) {
  const [recipients, setRecipients] = useState([]);
  const [groups, setGroups] = useState([]);
  const [templates, setTemplates] = useState([]);
  const [drafts, setDrafts] = useState([]);
  const [attachments, setAttachments] = useState([]);
  const [attachmentIds, setAttachmentIds] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [uploadCategory, setUploadCategory] = useState("other");
  const [recipientIds, setRecipientIds] = useState([]);
  const [recipientSearch, setRecipientSearch] = useState("");
  const [groupIds, setGroupIds] = useState([]);
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [templateId, setTemplateId] = useState("");
  const [draftId, setDraftId] = useState(null);
  const [draftWarning, setDraftWarning] = useState("");
  const [templateName, setTemplateName] = useState("");
  const [showTemplateForm, setShowTemplateForm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [previewRecipientId, setPreviewRecipientId] = useState("");
  const [queueBatch, setQueueBatch] = useState(null);
  const [queueBusy, setQueueBusy] = useState(false);
  const [scheduledAt, setScheduledAt] = useState("");
  const [scheduledEmails, setScheduledEmails] = useState([]);
  const [scheduleBusy, setScheduleBusy] = useState(false);

  async function refreshLists() {
    const [r, g, t, d, a] = await Promise.all([
      request("/api/recipients"), request("/api/groups"),
      request("/api/composer/templates"), request("/api/composer/drafts"), request("/api/attachments")
    ]);
    setRecipients(r.recipients); setGroups(g.groups); setTemplates(t.templates); setDrafts(d.drafts); setAttachments(a.attachments);
  }
  useEffect(() => {
    refreshLists().catch((error) => onError(error.message));
    request("/api/email/queue")
      .then((data) => {
        const latestBatch = (data.batches || [])[0];
        if (latestBatch) setQueueBatch(latestBatch);
      })
      .catch((error) => onError(error.message));
  }, []);

  useEffect(() => {
    if (!queueBatch?.id || !["queued", "sending", "paused"].includes(queueBatch.status)) return undefined;
    let active = true;
    const refreshQueueStatus = async () => {
      try {
        const data = await request(`/api/email/queue/${queueBatch.id}`);
        if (active) setQueueBatch(data.batch);
      } catch (error) {
        if (active) onError(error.message);
      }
    };
    const timer = window.setInterval(refreshQueueStatus, 2000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [queueBatch?.id, queueBatch?.status]);

  const selectedRecipients = useMemo(() => {
    const ids = new Set(recipientIds);
    groups.filter((group) => groupIds.includes(group.id)).forEach((group) => {
      group.recipientIds.forEach((id) => ids.add(id));
    });
    return recipients.filter((recipient) => ids.has(recipient.id));
  }, [recipients, groups, recipientIds, groupIds]);
  const filteredRecipients = useMemo(() => {
    const term = recipientSearch.trim().toLowerCase();
    if (!term) return recipients;
    return recipients.filter((item) => [item.name, item.email, item.organization].some((value) => String(value || "").toLowerCase().includes(term)));
  }, [recipients, recipientSearch]);
  const allRecipientsSelected = recipients.length > 0 && recipients.every((item) => recipientIds.includes(item.id));
  const previewRecipient = recipients.find((item) => item.id === previewRecipientId) || selectedRecipients[0] || null;

  useEffect(() => {
    let active = true;
    const refreshScheduled = async () => { try { const data = await request("/api/email/scheduled"); if (active) setScheduledEmails(data.scheduled || []); } catch (error) { if (active) onError(error.message); } };
    refreshScheduled();
    const timer = window.setInterval(refreshScheduled, 5000);
    return () => { active = false; window.clearInterval(timer); };
  }, []);

  useEffect(() => {
    if (!queueBatch?.id || !["queued", "sending", "paused"].includes(queueBatch.status)) return;
    let active = true;
    const refreshQueue = async () => { try { const data = await request(`/api/email/queue/${queueBatch.id}`); if (active) setQueueBatch(data.batch); } catch (error) { if (active) onError(error.message); } };
    refreshQueue();
    const timer = window.setInterval(refreshQueue, 1000);
    return () => { active = false; window.clearInterval(timer); };
  }, [queueBatch?.id, queueBatch?.status]);

  function resetComposer() {
    setDraftId(null); setDraftWarning(""); setTemplateId(""); setSubject(""); setBody("");
    setRecipientIds([]); setGroupIds([]); setAttachmentIds([]); setPreviewRecipientId("");
  }
  async function saveDraft() {
    setBusy(true); onError("");
    try {
      const payload = { subject, body, recipientIds, groupIds, attachmentIds, templateId };
      const data = await request(draftId ? `/api/composer/drafts/${draftId}` : "/api/composer/drafts", {
        method: draftId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload)
      });
      setDraftId(data.draft.id);
      await refreshLists();
      onMessage("Draft saved locally.");
    } catch (error) { onError(error.message); }
    finally { setBusy(false); }
  }
  async function sendEmails() {
    if (!selectedRecipients.length) { onError("Select at least one recipient or group before sending."); return; }
    if (!subject.trim() || !body.trim()) { onError("Enter an email subject and message before sending."); return; }
    const confirmed = window.confirm("Add " + selectedRecipients.length + " individual email(s) to the sending queue? Test mode simulates delivery unless SMTP is enabled in server/.env.");
    if (!confirmed) return;
    setBusy(true); onError("");
    try {
      const result = await request("/api/email/queue", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subject, body, recipientIds, groupIds, attachmentIds })
      });
      setQueueBatch(result.batch);
      onMessage(result.batch.testMode ? `Campaign created with ${result.batch.batchCount || 1} batch(es). Test mode will simulate delivery; no real email will be sent.` : `Campaign added to the queue in ${result.batch.batchCount || 1} batch(es).`);
    } catch (error) { onError(error.message); }
    finally { setBusy(false); }
  }
  async function scheduleEmail() {
    if (!selectedRecipients.length) { onError("Select at least one recipient or group before scheduling."); return; }
    if (!subject.trim() || !body.trim()) { onError("Enter an email subject and message before scheduling."); return; }
    if (!scheduledAt || new Date(scheduledAt).getTime() <= Date.now()) { onError("Choose a future date and time."); return; }
    setScheduleBusy(true); onError("");
    try {
      const result = await request("/api/email/schedule", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ subject, body, recipientIds, groupIds, attachmentIds, scheduledAt: new Date(scheduledAt).toISOString() }) });
      setScheduledEmails((current) => [result.scheduled, ...current]);
      setScheduledAt("");
      onMessage("Email scheduled successfully.");
    } catch (error) { onError(error.message); }
    finally { setScheduleBusy(false); }
  }
  async function cancelSchedule(id) {
    try {
      const result = await request("/api/email/scheduled/" + id, { method: "DELETE" });
      setScheduledEmails((current) => current.map((item) => item.id === id ? result.scheduled : item));
      onMessage("Scheduled email cancelled.");
    } catch (error) { onError(error.message); }
  }
  async function controlQueue(action) {
    if (!queueBatch) return;
    setQueueBusy(true); onError("");
    try {
      const result = await request(`/api/email/queue/${queueBatch.id}/${action}`, { method: "POST" });
      setQueueBatch(result.batch);
      onMessage(action === "pause" ? "Sending queue paused." : "Sending queue resumed.");
    } catch (error) { onError(error.message); }
    finally { setQueueBusy(false); }
  }
  async function loadDraft(id) {
    try {
      const data = await request(`/api/composer/drafts/${id}`);
      const draft = data.draft;
      const savedRecipientIds = draft.recipientIds || [];
      const savedGroupIds = draft.groupIds || [];
      const savedAttachmentIds = draft.attachmentIds || [];
      const availableRecipientIds = savedRecipientIds.filter((id) => recipients.some((item) => item.id === id));
      const missingRecipientCount = savedRecipientIds.length - availableRecipientIds.length;
      const existingSavedGroups = groups.filter((item) => savedGroupIds.includes(item.id));
      const groupsWithAvailableMembers = existingSavedGroups.filter((group) => (group.recipientIds || []).every((id) => recipients.some((item) => item.id === id)));
      const availableGroupIds = groupsWithAvailableMembers.map((group) => group.id);
      const missingGroupCount = savedGroupIds.length - availableGroupIds.length;
      const missingGroupMemberCount = existingSavedGroups
        .filter((group) => !groupsWithAvailableMembers.some((item) => item.id === group.id))
        .reduce((total, group) => total + (group.recipientIds || []).filter((id) => !recipients.some((item) => item.id === id)).length, 0);
      const availableAttachmentIds = savedAttachmentIds.filter((id) => attachments.some((item) => item.id === id));
      const missingAttachmentCount = savedAttachmentIds.length - availableAttachmentIds.length;
      const warnings = [];
      if (missingRecipientCount) warnings.push(`${missingRecipientCount} previously selected individual recipient(s) are no longer available`);
      if (missingGroupCount) warnings.push(`${missingGroupCount} previously selected group(s) are no longer available`);
      if (missingGroupMemberCount) warnings.push(`${missingGroupMemberCount} recipient(s) in the saved group selection are no longer available`);
      if (missingAttachmentCount) warnings.push(`${missingAttachmentCount} previously selected attachment(s) are no longer available`);
      setDraftWarning(warnings.length ? warnings.join(". ") + ". Please select replacement recipients or groups below if needed." : "");
      setDraftId(draft.id); setSubject(draft.subject); setBody(draft.body);
      setRecipientIds(availableRecipientIds); setGroupIds(availableGroupIds); setAttachmentIds(availableAttachmentIds);
      setTemplateId(draft.templateId || "");
      onMessage(warnings.length ? "Draft loaded with unavailable saved selections. Review the warning and choose replacements." : "Draft loaded.");
    } catch (error) { onError(error.message); }
  }
  async function removeDraft(id) {
    try {
      await request(`/api/composer/drafts/${id}`, { method: "DELETE" });
      if (draftId === id) resetComposer();
      await refreshLists(); onMessage("Draft deleted.");
    } catch (error) { onError(error.message); }
  }
  function applyTemplate(id) {
    const template = templates.find((item) => item.id === id);
    if (!template) { setTemplateId(""); return; }
    setTemplateId(id); setSubject(template.subject); setBody(template.body);
  }
  async function saveTemplate(event) {
    event.preventDefault(); setBusy(true); onError("");
    try {
      await request("/api/composer/templates", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: templateName, subject, body })
      });
      setTemplateName(""); setShowTemplateForm(false);
      await refreshLists(); onMessage("Template saved.");
    } catch (error) { onError(error.message); }
    finally { setBusy(false); }
  }
  async function removeTemplate(id) {
    try {
      await request(`/api/composer/templates/${id}`, { method: "DELETE" });
      if (templateId === id) setTemplateId("");
      await refreshLists(); onMessage("Template deleted.");
    } catch (error) { onError(error.message); }
  }

  return (
    <>
      <section className="recipients-toolbar">
        <div><div className="eyebrow">MESSAGE WORKSPACE</div><h2>Compose an email</h2><p>Prepare personalized messages and save them for sending later.</p></div>
        <div className="toolbar-actions"><button className="secondary-button" onClick={resetComposer}>New message</button><button className="secondary-button" onClick={saveDraft} disabled={busy || (!subject.trim() && !body.trim())}>Save draft</button><button className="primary-button" onClick={sendEmails} disabled={busy || !subject.trim() || !body.trim() || !selectedRecipients.length}>{busy ? "Working..." : "Send individually"}</button></div>
      </section>

      {queueBatch && <section className="panel queue-progress">
        <div className="form-heading"><div><div className="eyebrow">SENDING QUEUE</div><h3>Campaign progress</h3><p>{queueBatch.testMode ? "Test mode · no real email is sent" : "SMTP delivery mode"}</p></div>
          {["queued", "sending"].includes(queueBatch.status) && <button className="secondary-button" disabled={queueBusy} onClick={() => controlQueue("pause")}>Pause</button>}
          {queueBatch.status === "paused" && <button className="primary-button" disabled={queueBusy} onClick={() => controlQueue("resume")}>Resume</button>}
        </div>
        <div className="queue-progress-meta"><strong>{queueBatch.completed || 0} / {queueBatch.total} processed</strong><span>{queueBatch.status.replaceAll("_", " ")}</span></div>
        <div className="queue-progress-track"><span style={{ width: (((queueBatch.completed || 0) / Math.max(queueBatch.total, 1)) * 100) + "%" }} /></div>
        <div className="campaign-batch-list"><div className="campaign-batch-heading"><strong>{queueBatch.batchCount || queueBatch.batchGroups?.length || 1} campaign batch(es)</strong><small>Up to {queueBatch.batchSize || 100} recipients per batch</small></div>{(queueBatch.batchGroups || []).map((group) => <div className="campaign-batch-row" key={group.number}><span><strong>Batch {group.number}</strong><small>Recipients {group.start}–{group.end}</small></span><span>{group.completed}/{group.total} processed</span><span className={"queue-status " + group.status}>{group.status.replaceAll("_", " ")}</span></div>)}</div>
        <div className="queue-counts"><span>Queued: {queueBatch.queued || 0}</span><span>Sending: {queueBatch.sending || 0}</span><span>Sent: {queueBatch.sent || 0}</span><span>Failed: {queueBatch.failed || 0}</span></div>
        <div className="queue-results">{queueBatch.items?.map((item) => <div className="queue-result-row" key={item.id}><span className={"queue-status " + item.status}>{item.status}</span><span>{item.recipientName || item.recipientEmail}</span><small>{item.error || item.recipientEmail}</small></div>)}</div>
      </section>}

      {draftWarning && <div className="draft-recipient-warning" role="alert"><strong>Some saved selections are unavailable.</strong><span>{draftWarning}</span><button type="button" onClick={() => setDraftWarning("")} aria-label="Dismiss warning">×</button></div>}

      <div className="compose-layout">
        <section className="panel compose-editor">
          <div className="form-heading"><div><h3>Message details</h3><p>Choose recipients, then write your subject and message.</p></div>{draftId && <span className="count-pill">Draft saved</span>}</div>
          <div className="compose-field"><label>Recipient groups</label>
            <div className="compose-choice-list">
              {groups.map((group) => <label key={group.id}><input type="checkbox" checked={groupIds.includes(group.id)} onChange={(event) => setGroupIds((current) => event.target.checked ? [...current, group.id] : current.filter((id) => id !== group.id))}/><span>{group.name}<small>{group.recipientCount} contacts</small></span></label>)}
              {!groups.length && <small className="muted-note">No groups created yet.</small>}
            </div>
          </div>
          <div className="compose-field"><div className="recipient-picker-heading"><label>Individual recipients</label><span>{recipientIds.length} selected directly</span></div>
            <input className="recipient-search-input" type="search" value={recipientSearch} onChange={(event) => setRecipientSearch(event.target.value)} placeholder="Search recipients by name, email, or organization..." aria-label="Search recipients" />
            <div className="recipient-picker-actions"><div className="recipient-selection-buttons"><button type="button" className="select-all-button" onClick={() => setRecipientIds(recipients.map((item) => item.id))} disabled={!recipients.length || allRecipientsSelected}>Select all contacts</button><button type="button" className="clear-selection-button" onClick={() => setRecipientIds([])} disabled={!recipientIds.length}>Clear selection</button></div><span>{filteredRecipients.length} shown · {recipientIds.length} selected</span></div>
            <div className="compose-choice-list recipient-choice-list">
              {filteredRecipients.map((recipient) => <label key={recipient.id}><input type="checkbox" checked={recipientIds.includes(recipient.id)} onChange={(event) => setRecipientIds((current) => event.target.checked ? [...current, recipient.id] : current.filter((id) => id !== recipient.id))}/><span>{recipient.name}<small>{recipient.email}</small></span></label>)}
              {!recipients.length && <small className="muted-note">No recipients yet. Add or import contacts from the Recipients page first.</small>}
              {!!recipients.length && !filteredRecipients.length && <small className="muted-note">No recipients match your search.</small>}
            </div>
          </div>
          <div className="compose-field"><label htmlFor="compose-template">Use a saved template</label>
            <select id="compose-template" value={templateId} onChange={(event) => applyTemplate(event.target.value)}><option value="">Choose a template (optional)</option>{templates.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select>
          </div>
          <div className="compose-field"><label htmlFor="compose-subject">Subject</label><input id="compose-subject" value={subject} onChange={(event) => setSubject(event.target.value)} placeholder="Enter email subject"/></div>
          <div className="compose-field"><label htmlFor="compose-body">Message</label><textarea id="compose-body" rows="11" value={body} onChange={(event) => setBody(event.target.value)} placeholder={"Dear {{name}},\n\nWrite your message here..."} /></div>
          <details className="compose-advanced-section"><summary>Schedule this email <span>Optional</span></summary><div className="schedule-composer-row"><label htmlFor="schedule-date">Schedule date and time</label><input id="schedule-date" type="datetime-local" value={scheduledAt} min={new Date(Date.now() + 60000).toISOString().slice(0,16)} onChange={(event) => setScheduledAt(event.target.value)} /><button type="button" className="secondary-button" onClick={scheduleEmail} disabled={scheduleBusy || !scheduledAt || !selectedRecipients.length || !subject.trim() || !body.trim()}>{scheduleBusy ? "Scheduling..." : "Schedule email"}</button></div>
          </details>
          <div className="compose-token-note"><strong>Personalization fields</strong><span>{"{{name}}"} · {"{{email}}"} · {"{{organization}}"}</span><small>These placeholders are kept in the draft and replaced for each recipient during a later sending phase.</small></div>
          <details className="compose-advanced-section"><summary>Add attachments <span>{attachmentIds.length} selected</span></summary><section className="attachment-manager">
            <div className="attachment-heading"><div><strong>Attachments</strong><small>Upload documents and select files to include with this draft.</small></div><span className="count-pill">{attachmentIds.length} selected</span></div>
            <div className="attachment-upload-row">
              <select aria-label="Attachment category" value={uploadCategory} onChange={(event) => setUploadCategory(event.target.value)}><option value="other">Other</option><option value="cv">CV / Resume</option><option value="transcripts">Transcript</option><option value="certificates">Certificate</option><option value="motivation-letters">Motivation letter</option></select>
              <label className="primary-button attachment-upload-button">{uploading ? "Uploading..." : "Upload file"}<input type="file" accept=".pdf,.doc,.docx,.xls,.xlsx,.csv,.txt,.png,.jpg,.jpeg" disabled={uploading} onChange={async (event) => {
                const file = event.target.files?.[0]; if (!file) return;
                const formData = new FormData(); formData.append("file", file); formData.append("category", uploadCategory);
                setUploading(true); onError("");
                try { const result = await request("/api/attachments", { method: "POST", body: formData }); setAttachments((current) => [...current, result.attachment]); setAttachmentIds((current) => [...current, result.attachment.id]); onMessage("Attachment uploaded locally."); }
                catch (error) { onError(error.message); } finally { setUploading(false); event.target.value = ""; }
              }}/></label>
            </div>
            <small className="muted-note">Maximum 10 MB per file. PDF, Word, Excel, CSV, TXT, PNG and JPG formats.</small>
            <div className="attachment-list">{attachments.map((file) => <div className="attachment-row" key={file.id}>
              <input type="checkbox" aria-label={"Attach " + file.originalName} checked={attachmentIds.includes(file.id)} onChange={(event) => setAttachmentIds((current) => event.target.checked ? [...current, file.id] : current.filter((id) => id !== file.id))}/>
              <span className="attachment-file-icon">↗</span><span className="attachment-file-info"><strong>{file.originalName}</strong><small>{(file.size / 1024 / 1024).toFixed(2)} MB · {file.category}</small></span>
              <a className="attachment-download" href={API + "/api/attachments/" + file.id + "/download"} target="_blank" rel="noreferrer">Download</a>
              <button type="button" className="delete-action" onClick={async () => { if (!window.confirm("Delete this uploaded file?")) return; try { await request("/api/attachments/" + file.id, { method: "DELETE" }); setAttachments((current) => current.filter((item) => item.id !== file.id)); setAttachmentIds((current) => current.filter((id) => id !== file.id)); await refreshLists(); onMessage("Attachment deleted."); } catch (error) { onError(error.message); } }}>Delete</button>
            </div>)}{!attachments.length && <div className="empty-state">No uploaded attachments yet.</div>}</div>
          </section></details>
          <div className="compose-bottom"><span>{selectedRecipients.length} unique recipients selected</span><div><button className="secondary-button" onClick={() => setShowTemplateForm((value) => !value)}>Save as template</button><button className="primary-button" onClick={saveDraft} disabled={busy || (!subject.trim() && !body.trim())}>Save draft</button></div></div>
          {showTemplateForm && <form className="template-save-form" onSubmit={saveTemplate}><label>Template name<input required value={templateName} onChange={(event) => setTemplateName(event.target.value)} placeholder="e.g. University outreach"/></label><button className="primary-button" disabled={busy}>Save template</button></form>}
        </section>

        <aside className="compose-side">
          <section className="panel preview-panel"><div className="form-heading"><div><div className="eyebrow">LIVE PREVIEW</div><h3>Message preview</h3></div></div>
            {selectedRecipients.length > 1 && <label className="preview-select">Preview recipient<select value={previewRecipient?.id || ""} onChange={(event) => setPreviewRecipientId(event.target.value)}>{selectedRecipients.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>}
            <div className="email-preview"><div><small>TO</small><span>{previewRecipient?.email || "recipient@example.com"}</span></div><div><small>SUBJECT</small><strong>{previewText(subject, previewRecipient) || "Your subject will appear here"}</strong></div><p>{previewText(body, previewRecipient) || "Your message preview will appear here."}</p></div>
            {!selectedRecipients.length && <small className="muted-note">Select recipients or a group to preview personalization.</small>}
          </section>
          <section className="panel saved-items-panel"><div className="form-heading"><div><h3>Scheduled emails</h3><p>{scheduledEmails.filter((item) => item.status === "scheduled").length} upcoming</p></div></div>
            {scheduledEmails.map((item) => <div className="saved-item" key={item.id}><div><strong>{item.subject}</strong><small>{new Date(item.scheduledAt).toLocaleString()} · {item.recipients.length} recipients · {item.status}</small></div>{item.status === "scheduled" && <button className="delete-action" onClick={() => cancelSchedule(item.id)}>Cancel</button>}</div>)}
            {!scheduledEmails.length && <div className="empty-state">No scheduled emails yet.</div>}
          </section>
          <section className="panel saved-items-panel"><div className="form-heading"><div><h3>Saved drafts</h3><p>{drafts.length} saved</p></div></div>
            {drafts.map((draft) => <div className="saved-item" key={draft.id}><button onClick={() => loadDraft(draft.id)}><strong>{draft.subject || "Untitled draft"}</strong><small>{new Date(draft.updatedAt).toLocaleString()}</small></button><button className="delete-action" onClick={() => removeDraft(draft.id)}>Delete</button></div>)}
            {!drafts.length && <div className="empty-state">No saved drafts yet.</div>}
          </section>
          <section className="panel saved-items-panel"><div className="form-heading"><div><h3>Templates</h3><p>{templates.length} saved</p></div></div>
            {templates.map((item) => <div className="saved-item" key={item.id}><button onClick={() => applyTemplate(item.id)}><strong>{item.name}</strong><small>{item.subject}</small></button><button className="delete-action" onClick={() => removeTemplate(item.id)}>Delete</button></div>)}
            {!templates.length && <div className="empty-state">Save a message as a template to reuse it.</div>}
          </section>
        </aside>
      </div>
    </>
  );
}
