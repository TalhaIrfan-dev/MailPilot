import { useCallback, useEffect, useState } from "react";

const API = import.meta.env.VITE_API_URL || "http://localhost:5000";
async function request(path, options = {}) {
  const response = await fetch(API + path, options);
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.message || "Request failed.");
  return data;
}

export default function CampaignsPage({ onError, onMessage }) {
  const [campaigns, setCampaigns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");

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
                {campaign.status === "paused" && <button className="primary-button" disabled={busyId === campaign.id} onClick={() => controlCampaign(campaign.id, "resume")}>Resume</button>}
                {campaign.status === "waiting_next_batch" && <button className="primary-button" disabled={busyId === campaign.id} onClick={() => controlCampaign(campaign.id, "next")}>Start batch {Number(campaign.currentBatchNumber || 1) + 1}</button>}\n                {["queued", "sending", "paused", "waiting_next_batch"].includes(campaign.status) && <button className="danger-button" disabled={busyId === campaign.id} onClick={() => { if (window.confirm("Terminate this campaign? Remaining queued emails will be cancelled. An email already being sent may still finish. This cannot be undone.")) controlCampaign(campaign.id, "terminate"); }}>Terminate</button>}
              </div>
            </div>
            <div className="campaign-progress-summary"><strong>{campaign.completed || 0} / {campaign.total} processed</strong><strong>{percent}%</strong></div>
            <div className="queue-progress-track"><span style={{ width: percent + "%" }} /></div>
            <div className="campaign-metrics"><span>Queued <strong>{campaign.queued || 0}</strong></span><span>Sending <strong>{campaign.sending || 0}</strong></span><span>Sent <strong>{campaign.sent || 0}</strong></span><span>Failed <strong>{campaign.failed || 0}</strong></span><span>Cancelled <strong>{campaign.cancelled || 0}</strong></span></div>
            <div className="campaign-batch-list">
              <div className="campaign-batch-heading"><strong>{campaign.batchCount || campaign.batchGroups?.length || 1} batch(es)</strong><small>{campaign.batchMode === "manual" ? "Manual batch progression" : "Automatic batch progression"} · Up to {campaign.batchSize || 100} per batch</small></div>
              {(campaign.batchGroups || []).map((group) => <div className="campaign-batch-row" key={group.number}><span><strong>Batch {group.number}</strong><small>Recipients {group.start}–{group.end}</small></span><span>{group.completed}/{group.total} processed</span><span className={"queue-status " + group.status}>{String(group.status).replaceAll("_", " ")}</span></div>)}
            </div>
            <details className="campaign-recipient-details">
              <summary>Recipient results <span>{campaign.items?.length || 0} recipients</span></summary>
              <div className="queue-results">{campaign.items?.map((item) => <div className="queue-result-row" key={item.id}><span className={"queue-status " + item.status}>{item.status}</span><span>{item.recipientName || item.recipientEmail}</span><small>{item.error || item.recipientEmail}</small></div>)}</div>
            </details>
          </section>
        );
      })}
    </div>
  );
}
