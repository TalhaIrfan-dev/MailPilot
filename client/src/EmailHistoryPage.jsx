import { useEffect, useMemo, useState } from "react";

const API = import.meta.env.VITE_API_URL || "http://localhost:5000";
async function request(path) {
  const response = await fetch(API + path);
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.message || "Unable to load email history.");
  return data;
}
export default function EmailHistoryPage({ onError }) {
  const [history, setHistory] = useState([]);
  const [batches, setBatches] = useState([]);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [selectedBatch, setSelectedBatch] = useState("");
  const [loading, setLoading] = useState(true);
  async function load() {
    try {
      const [h, b, q] = await Promise.all([request("/api/email/history"), request("/api/email/batches"), request("/api/email/queue")]);
      setHistory(h.history || []);
      setBatches(b.batches || []);
      setQueueBatches(q.batches || []);
    } catch (error) { onError(error.message); }
    finally { setLoading(false); }
  }
  const [queueBatches, setQueueBatches] = useState([]);
  useEffect(() => {
    load();
    const timer = window.setInterval(load, 4000);
    return () => window.clearInterval(timer);
  }, []);
  const allBatches = useMemo(() => [...queueBatches.map((item) => ({ ...item, source: "queue" })), ...batches.map((item) => ({ ...item, source: "send" }))], [queueBatches, batches]);
  const visible = useMemo(() => history.filter((item) => {
    const term = search.trim().toLowerCase();
    const matchesSearch = !term || [item.recipientName, item.recipientEmail, item.subject, item.error].some((value) => String(value || "").toLowerCase().includes(term));
    const matchesStatus = status === "all" || item.status === status;
    const matchesBatch = !selectedBatch || item.batchId === selectedBatch;
    return matchesSearch && matchesStatus && matchesBatch;
  }), [history, search, status, selectedBatch]);
  const counts = useMemo(() => ({
    total: history.length,
    sent: history.filter((item) => item.status === "sent").length,
    failed: history.filter((item) => item.status === "failed").length,
    test: history.filter((item) => item.testMode).length
  }), [history]);
  return <div className="history-page">
    <section className="section-heading"><div><div className="eyebrow">DELIVERY RECORDS</div><h2>Email history</h2><p>Review individual delivery attempts and batch outcomes.</p></div><button className="secondary-button" onClick={load}>↻ Refresh</button></section>
    <section className="history-stats">
      <article className="setup-card"><div className="card-status">ALL RECORDS</div><strong className="stat-number">{counts.total}</strong><p>Total individual messages recorded</p></article>
      <article className="setup-card"><div className="card-status">SENT</div><strong className="stat-number">{counts.sent}</strong><p>Messages accepted by the configured transport</p></article>
      <article className="setup-card"><div className="card-status">FAILED</div><strong className="stat-number">{counts.failed}</strong><p>Messages that returned a send error</p></article>
      <article className="setup-card"><div className="card-status">TEST MODE</div><strong className="stat-number">{counts.test}</strong><p>Simulated messages, not real deliveries</p></article>
    </section>
    <section className="panel history-panel">
      <div className="directory-heading"><div><h3>Message records <span className="count-pill">{visible.length}</span></h3><p>Search recipient, subject, or error details.</p></div>
        <input className="search-input" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search history..." />
      </div>
      <div className="history-filters">
        <label>Status<select value={status} onChange={(event) => setStatus(event.target.value)}><option value="all">All statuses</option><option value="sent">Sent</option><option value="failed">Failed</option></select></label>
        <label>Batch<select value={selectedBatch} onChange={(event) => setSelectedBatch(event.target.value)}><option value="">All batches</option>{allBatches.map((batch) => <option key={batch.id} value={batch.id}>{new Date(batch.createdAt).toLocaleString()} · {batch.total} messages</option>)}</select></label>
      </div>
      {loading ? <div className="empty-state">Loading email history...</div> : <div className="table-wrap"><table><thead><tr><th>RECIPIENT</th><th>SUBJECT</th><th>STATUS</th><th>MODE</th><th>DATE</th><th>DETAILS</th></tr></thead><tbody>
        {visible.map((item) => <tr key={item.id}><td><strong>{item.recipientName || "—"}</strong><small className="history-email">{item.recipientEmail}</small></td><td>{item.subject || "—"}</td><td><span className={"history-status " + item.status}>{item.status}</span></td><td>{item.testMode ? "Test" : "SMTP"}</td><td>{item.createdAt ? new Date(item.createdAt).toLocaleString() : "—"}</td><td>{item.error || (item.testMode ? "Simulated only" : item.messageId || "Accepted by transport")}</td></tr>)}
        {!visible.length && <tr><td colSpan="6" className="empty-state">No email records match these filters.</td></tr>}
      </tbody></table></div>}
    </section>
    <section className="panel batch-history"><div className="form-heading"><div><h3>Recent batches</h3><p>Queue progress and legacy send summaries</p></div></div>
      {allBatches.slice(0, 10).map((batch) => <div className="batch-row" key={batch.id}><span>{new Date(batch.createdAt).toLocaleString()}</span><strong>{batch.total} messages</strong><span>{batch.status || (batch.failed ? "completed_with_errors" : "completed")}</span><span>{batch.sent ?? batch.completed ?? 0} sent · {batch.failed || 0} failed</span></div>)}
      {!allBatches.length && <div className="empty-state">No batches have been created.</div>}
    </section>
  </div>;
}
