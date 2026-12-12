import { useCallback, useEffect, useState } from "react";

const API = import.meta.env.VITE_API_URL || "http://localhost:5000";
async function request(path, options = {}) {
  const response = await fetch(API + path, options);
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.message || "Request failed.");
  return data;
}

export default function CampaignsPage({ onError, onMessage, onRetry }) {
  const [campaigns, setCampaigns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");
  const [selectedFailed, setSelectedFailed] = useState({});
  const [delayDrafts, setDelayDrafts] = useState({});
  const [groupDialog, setGroupDialog] = useState(null);
  const [groupOptions, setGroupOptions] = useState([]);
  const [groupMode, setGroupMode] = useState("create");
  const [groupName, setGroupName] = useState("");
  const [groupId, setGroupId] = useState("");
  const [messageDialog, setMessageDialog] = useState(null);
  const [messageDraft, setMessageDraft] = useState({ subject: "", body: "" });

  const refreshCampaigns = useCallback(async () => {
    try {
      const data = await request("/api/email/queue");
      setCampaigns(data.batches || []);
    } catch (error) {
      onError(error.message);
    } finally {
      setLoading(false);
    }
  }, [onError]);

  useEffect(() => {
    refreshCampaigns();
  }, [refreshCampaigns]);

  useEffect(() => {
    const hasActive = campaigns.some((item) => ["queued", "sending", "paused"].includes(item.status) || (item.status === "terminated" && (item.sending || 0) > 0));
    if (!hasActive) return undefined;
    const timer = window.setInterval(refreshCampaigns, 2000);
    return () => window.clearInterval(timer);
  }, [campaigns, refreshCampaigns]);


  function failedItems(campaign) {
    return (campaign.items || []).filter((item) => item.status === "failed");
  }
  function toggleFailed(campaignId, recipientId, checked) {
    setSelectedFailed((current) => {
      const next = new Set(current[campaignId] || []);
      if (checked) next.add(recipientId); else next.delete(recipientId);
      return { ...current, [campaignId]: [...next] };
    });
  }
  function retryRecipients(campaign, items) {
    const ids = [...new Set(items.map((item) => item.recipientId || item.recipient?.id).filter(Boolean))];
    if (!ids.length) { onError("No valid failed recipients are available to retry."); return; }
    onRetry({
      campaignId: campaign.id,
      subject: campaign.subject || "",
      body: campaign.body || "",
      recipientIds: ids,
      attachmentIds: (campaign.attachments || []).map((item) => typeof item === "string" ? item : item.id).filter(Boolean),
      batchMode: campaign.batchMode || "automatic"
    });
  }
  function openMessageEditor(campaign) {
    setMessageDraft({ subject: campaign.subject || "", body: campaign.body || "" });
    setMessageDialog({ id: campaign.id, title: campaign.subject || "Untitled campaign" });
  }
  async function saveCampaignMessage(event) {
    event.preventDefault();
    if (!messageDialog) return;
    setBusyId(messageDialog.id);
    try {
      const result = await request(`/api/email/queue/${messageDialog.id}/message`, {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(messageDraft)
      });
      setCampaigns((current) => current.map((item) => item.id === messageDialog.id ? result.batch : item));
      setMessageDialog(null);
      onMessage("Campaign message updated. The email currently being transmitted remains unchanged; all remaining queued recipients will receive the revised message.");
    } catch (error) { onError(error.message); }
    finally { setBusyId(""); }
  }

  async function createFailedGroup(campaign, items) {
    const ids = [...new Set(items.map((item) => item.recipientId || item.recipient?.id).filter(Boolean))];
    if (!ids.length) { onError("No valid failed recipients are available for this group."); return; }
    try {
      const data = await request("/api/groups");
      setGroupOptions(data.groups || []);
      setGroupId(data.groups?.[0]?.id || "");
      setGroupName("Failed - " + (campaign.subject || "Campaign").slice(0, 60));
      setGroupMode("create");
      setGroupDialog({ campaignId: campaign.id, recipientIds: ids, subject: campaign.subject || campaign.id });
    } catch (error) { onError(error.message); }
  }
  async function saveFailedGroup(event) {
    event.preventDefault();
    if (!groupDialog) return;
    setBusyId(groupDialog.campaignId);
    try {
      let targetId = groupId;
      let targetName = groupOptions.find((group) => group.id === groupId)?.name || "";
      if (groupMode === "create") {
        const created = await request("/api/groups", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: groupName.trim(), description: "Failed recipients from campaign: " + groupDialog.subject }) });
        targetId = created.group.id;
        targetName = created.group.name;
      }
      await request("/api/groups/" + targetId + "/recipients", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ recipientIds: groupDialog.recipientIds }) });
      onMessage("Added " + groupDialog.recipientIds.length + " failed recipient(s) to group \"" + targetName + "\".");
      setGroupDialog(null);
    } catch (error) { onError(error.message); }
    finally { setBusyId(""); }
  }

  function campaignDelayDraft(campaign) {
    const saved = delayDrafts[campaign.id];
    if (saved) return saved;
    const min = campaign.delayMode === "random" ? campaign.delayMinMs : campaign.delayMs;
    const max = campaign.delayMode === "random" ? campaign.delayMaxMs : campaign.delayMs;
    return { min: Math.round((Number(min) || 0) / 1000), max: Math.round((Number(max ?? min) || 0) / 1000) };
  }
  async function updateCampaignBatchMode(campaign, batchMode) {
    setBusyId(campaign.id);
    try {
      const result = await request(`/api/email/queue/${campaign.id}/batch-mode`, {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ batchMode })
      });
      setCampaigns((current) => current.map((item) => item.id === campaign.id ? result.batch : item));
      onMessage(batchMode === "automatic"
        ? "Automatic batch progression enabled. Waiting campaigns will continue automatically."
        : "Manual batch progression enabled. MailPilot will wait for your approval after the current batch.");
    } catch (error) { onError(error.message); }
    finally { setBusyId(""); }
  }

  async function applyCampaignDelay(campaign) {
    const draft = campaignDelayDraft(campaign);
    setBusyId(campaign.id);
    try {
      const result = await request(`/api/email/queue/${campaign.id}/delay`, {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ delayMinSeconds: Number(draft.min), delayMaxSeconds: Number(draft.max) })
      });
      setCampaigns((current) => current.map((item) => item.id === campaign.id ? result.batch : item));
      setDelayDrafts((current) => ({ ...current, [campaign.id]: { min: draft.min, max: draft.max } }));
      onMessage("Delay updated. The current countdown is being recalculated immediately.");
    } catch (error) { onError(error.message); }
    finally { setBusyId(""); }
  }

  async function controlCampaign(id, action) {
    setBusyId(id);
    try {
      const result = await request(`/api/email/queue/${id}/${action}`, { method: "POST" });
      setCampaigns((current) => current.map((item) => item.id === id ? result.batch : item));
      onMessage(action === "pause" ? "Campaign paused." : action === "resume" ? "Campaign resumed." : action === "terminate" ? "Campaign terminated. Remaining queued recipients were cancelled." : "Next batch started.");
    } catch (error) {
      onError(error.message);
    } finally {
      setBusyId("");
    }
  }

  return (
    <div className="campaigns-page">
      <section className="section-heading">
        <div><div className="eyebrow">EMAIL WORKFLOW</div><h2>Campaigns</h2><p>Monitor sending progress, batches, and recipient-level results.</p></div>
        <button className="secondary-button" onClick={refreshCampaigns} disabled={loading}>Refresh</button>
      </section>
      {loading ? <section className="panel empty-state">Loading campaigns...</section> : !campaigns.length ? (
        <section className="panel campaigns-empty"><div className="empty-icon">✉</div><h3>No campaigns yet</h3><p>When you send an email from Compose, its progress and results will appear here.</p></section>
      ) : campaigns.map((campaign) => {
        const percent = Math.round(((campaign.completed || 0) / Math.max(campaign.total || 0, 1)) * 100);
        return (
          <section className="panel campaign-card" key={campaign.id}>
            <div className="campaign-card-heading">
              <div><div className="eyebrow">{campaign.testMode ? "JSON TEST MODE" : "SMTP DELIVERY"}</div><h3>{campaign.subject || "Untitled campaign"}</h3><p>{new Date(campaign.createdAt).toLocaleString()} · {campaign.total} recipients</p></div>
              <div className="campaign-card-actions">
                <span className={"campaign-state " + campaign.status}>{String(campaign.status || "unknown").replaceAll("_", " ")}</span>
                {["queued", "sending"].includes(campaign.status) && <button className="secondary-button" disabled={busyId === campaign.id} onClick={() => controlCampaign(campaign.id, "pause")}>Pause</button>}
                {["queued", "sending", "paused", "waiting_next_batch"].includes(campaign.status) && <button className="secondary-button" disabled={busyId === campaign.id} onClick={() => openMessageEditor(campaign)}>Edit message</button>}
                {campaign.status === "paused" && <button className="primary-button" disabled={busyId === campaign.id} onClick={() => controlCampaign(campaign.id, "resume")}>Resume</button>}
                {campaign.status === "waiting_next_batch" && <button className="primary-button" disabled={busyId === campaign.id} onClick={() => controlCampaign(campaign.id, "next")}>Start batch {Number(campaign.currentBatchNumber || 1) + 1}</button>}
                {["queued", "sending", "paused", "waiting_next_batch"].includes(campaign.status) && <button className="danger-button" disabled={busyId === campaign.id} onClick={() => { if (window.confirm("Terminate this campaign? Remaining queued emails will be cancelled. An email already being sent may still finish. This cannot be undone.")) controlCampaign(campaign.id, "terminate"); }}>Terminate</button>}
              </div>
            </div>
            {["queued", "sending", "paused", "waiting_next_batch"].includes(campaign.status) && <div className="campaign-live-batch-mode">
              <div><strong>Batch progression</strong><small>Choose whether the next batch starts automatically or waits for your approval.</small></div>
              <label>Execution mode
                <select value={campaign.batchMode || "automatic"} disabled={busyId === campaign.id} onChange={(event) => updateCampaignBatchMode(campaign, event.target.value)}>
                  <option value="automatic">Automatic</option>
                  <option value="manual">Manual</option>
                </select>
              </label>
              <span className="campaign-batch-mode-hint">{campaign.batchMode === "manual" ? "Manual: waits for you after each batch." : "Automatic: starts the next batch when the current one finishes."}</span>
            </div>}
            {["queued", "sending", "paused"].includes(campaign.status) && <div className="campaign-live-delay">
              <div><strong>Live sending delay</strong><small>Changing this resets the current wait immediately. Values are in seconds.</small></div>
              <label>Minimum
                <input type="number" min="0" max="86400" step="1" value={campaignDelayDraft(campaign).min} onChange={(event) => setDelayDrafts((current) => ({ ...current, [campaign.id]: { ...campaignDelayDraft(campaign), min: event.target.value } }))} />
              </label>
              <label>Maximum
                <input type="number" min="0" max="86400" step="1" value={campaignDelayDraft(campaign).max} onChange={(event) => setDelayDrafts((current) => ({ ...current, [campaign.id]: { ...campaignDelayDraft(campaign), max: event.target.value } }))} />
              </label>
              <button className="primary-button" disabled={busyId === campaign.id} onClick={() => applyCampaignDelay(campaign)}>Apply new delay</button>
            </div>}
            <div className="campaign-progress-summary"><strong>{campaign.completed || 0} / {campaign.total} processed</strong><strong>{percent}%</strong></div>
            <div className="queue-progress-track"><span style={{ width: percent + "%" }} /></div>
            <div className="campaign-metrics"><span>Queued <strong>{campaign.queued || 0}</strong></span><span>Sending <strong>{campaign.sending || 0}</strong></span><span>Sent <strong>{campaign.sent || 0}</strong></span><span>Failed <strong>{campaign.failed || 0}</strong></span><span>Cancelled <strong>{campaign.cancelled || 0}</strong></span></div>
            <div className="campaign-batch-list">
              <div className="campaign-batch-heading"><strong>{campaign.batchCount || campaign.batchGroups?.length || 1} batch(es)</strong><small>{campaign.batchMode === "manual" ? "Manual batch progression" : "Automatic batch progression"} · Up to {campaign.batchSize || 100} per batch</small></div>
              {(campaign.batchGroups || []).map((group) => <div className="campaign-batch-row" key={group.number}><span><strong>Batch {group.number}</strong><small>Recipients {group.start}–{group.end}</small></span><span>{group.completed}/{group.total} processed</span><span className={"queue-status " + group.status}>{String(group.status).replaceAll("_", " ")}</span></div>)}
            </div>
            <>
            {failedItems(campaign).length > 0 && <div className="campaign-recovery-actions">
              <strong>{failedItems(campaign).length} failed recipient(s) can be recovered</strong>
              <div className="campaign-card-actions">
                <button className="primary-button" onClick={() => retryRecipients(campaign, failedItems(campaign))}>Review &amp; retry all failed</button>
                <button className="secondary-button" disabled={busyId === campaign.id} onClick={() => createFailedGroup(campaign, failedItems(campaign))}>Add all failed to group</button>
              </div>
            </div>}
            <details className="campaign-recipient-details">
              <summary>Recipient results <span>{campaign.items?.length || 0} recipients</span></summary>
              {failedItems(campaign).length > 0 && <div className="campaign-recovery-actions">
                <strong>Select failed recipients</strong>
                <div className="queue-results">{failedItems(campaign).map((item) => {
                  const recipientId = item.recipientId || item.recipient?.id;
                  const checked = (selectedFailed[campaign.id] || []).includes(recipientId);
                  return <label className="queue-result-row" key={item.id}><input type="checkbox" checked={checked} disabled={!recipientId} onChange={(event) => toggleFailed(campaign.id, recipientId, event.target.checked)} /><span className={"queue-status " + item.status}>{item.status}</span><span>{item.recipientName || item.recipientEmail}</span><small>{item.error || item.recipientEmail}</small></label>;
                })}</div>
                <div className="campaign-card-actions">
                  <button className="primary-button" disabled={!(selectedFailed[campaign.id] || []).length} onClick={() => retryRecipients(campaign, failedItems(campaign).filter((item) => (selectedFailed[campaign.id] || []).includes(item.recipientId || item.recipient?.id)))}>Review &amp; retry selected</button>
                  <button className="secondary-button" disabled={busyId === campaign.id || !(selectedFailed[campaign.id] || []).length} onClick={() => createFailedGroup(campaign, failedItems(campaign).filter((item) => (selectedFailed[campaign.id] || []).includes(item.recipientId || item.recipient?.id)))}>Add selected to group</button>
                </div>
              </div>}
              <div className="queue-results">{campaign.items?.map((item) => <div className="queue-result-row" key={item.id}><span className={"queue-status " + item.status}>{item.status}</span><span>{item.recipientName || item.recipientEmail}</span><small>{item.error || item.recipientEmail}</small></div>)}</div>
            </details>
            </>
          </section>
        );
      })}

      {messageDialog && <div className="modal-backdrop">
        <form className="recipient-form panel failed-group-dialog campaign-message-dialog" onSubmit={saveCampaignMessage}>
          <div className="form-heading"><div><div className="eyebrow">LIVE CAMPAIGN EDITOR</div><h3>Edit campaign email</h3><p>Changes apply to recipients that have not started sending yet.</p></div><button type="button" className="icon-button" onClick={() => setMessageDialog(null)}>×</button></div>
          <label>Subject *<input required value={messageDraft.subject} onChange={(event) => setMessageDraft((current) => ({ ...current, subject: event.target.value }))} /></label>
          <label>Message *<textarea required rows="12" value={messageDraft.body} onChange={(event) => setMessageDraft((current) => ({ ...current, body: event.target.value }))} /></label>
          <p className="muted-note">An email already being transmitted will finish with its original content. The revised subject and message will be used for the remaining queued recipients. You can also pause the campaign, edit it here, and resume later.</p>
          <div className="form-actions"><button type="button" className="secondary-button" onClick={() => setMessageDialog(null)}>Cancel</button><button className="primary-button" disabled={busyId === messageDialog.id || !messageDraft.subject.trim() || !messageDraft.body.trim()}>{busyId === messageDialog.id ? "Saving..." : "Save changes"}</button></div>
        </form>
      </div>}

      {groupDialog && <div className="modal-backdrop">
        <form className="recipient-form panel failed-group-dialog" onSubmit={saveFailedGroup}>
          <div className="form-heading"><div><div className="eyebrow">FAILED RECIPIENTS</div><h3>Add failed recipients to a group</h3><p>{groupDialog.recipientIds.length} failed recipient(s) selected.</p></div><button type="button" className="icon-button" onClick={() => setGroupDialog(null)}>×</button></div>
          <div className="form-grid">
            <label>Group action<select value={groupMode} onChange={(event) => setGroupMode(event.target.value)}><option value="create">Create a new group</option><option value="existing">Add to an existing group</option></select></label>
            {groupMode === "create" ? <label>New group name *<input required value={groupName} onChange={(event) => setGroupName(event.target.value)} placeholder="e.g. Failed recipients - Campaign" /></label> : <label>Existing group *<select required value={groupId} onChange={(event) => setGroupId(event.target.value)}><option value="">Choose a group</option>{groupOptions.map((group) => <option key={group.id} value={group.id}>{group.name} · {group.recipientCount} contacts</option>)}</select></label>}
          </div>
          {groupMode === "existing" && !groupOptions.length && <p className="muted-note">There are no groups yet. Switch to create a new group first.</p>}
          <div className="form-actions"><button type="button" className="secondary-button" onClick={() => setGroupDialog(null)}>Cancel</button><button className="primary-button" disabled={busyId === groupDialog.campaignId || (groupMode === "create" ? !groupName.trim() : !groupId)}>{busyId === groupDialog.campaignId ? "Saving..." : groupMode === "create" ? "Create group and add" : "Add to selected group"}</button></div>
        </form>
      </div>}
    </div>
  );
}
