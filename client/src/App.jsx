import { useEffect, useMemo, useState } from "react";
import GroupsPage from "./GroupsPage.jsx";
import ComposePage from "./ComposePage.jsx";
import EmailHistoryPage from "./EmailHistoryPage.jsx";
import CampaignsPage from "./CampaignsPage.jsx";
import SettingsPage from "./SettingsPage.jsx";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";
const emptyForm = { name: "", email: "", backupEmail: "", organization: "", country: "", category: "", notes: "" };

async function apiRequest(path, options = {}) {
  const response = await fetch(`${API_URL}${path}`, options);
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.message || "Something went wrong.");
  return data;
}

function guessColumn(columns, terms) {
  return columns.find((column) => terms.includes(column.trim().toLowerCase())) || "";
}

export default function App() {
  const [apiStatus, setApiStatus] = useState("checking");
  const [theme, setTheme] = useState("light");
  const [page, setPage] = useState("dashboard");
  const [campaignRecovery, setCampaignRecovery] = useState(null);
  const [recipients, setRecipients] = useState([]);
  const [search, setSearch] = useState("");
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [importData, setImportData] = useState(null);
  const [mapping, setMapping] = useState({ name: "", email: "", backupEmail: "", organization: "", category: "", notes: "" });
  const [createImportGroup, setCreateImportGroup] = useState(false);
  const [importGroupName, setImportGroupName] = useState("");
  const [importGroupScope, setImportGroupScope] = useState("all");
  const [importGroupMode, setImportGroupMode] = useState("create");
  const [importGroupId, setImportGroupId] = useState("");
  const [availableGroups, setAvailableGroups] = useState([]);
  const [importStatusFilter, setImportStatusFilter] = useState("all");
  const [outreachFilter, setOutreachFilter] = useState("all");
  const [countryFilter, setCountryFilter] = useState("");
  const [emailSummary, setEmailSummary] = useState({ total: 0, sent: 0, failed: 0, queued: 0, sending: 0 });
  const [importHistory, setImportHistory] = useState([]);

  async function loadRecipients(term = search) {
    const params = new URLSearchParams({ search: term, importStatus: importStatusFilter, outreach: outreachFilter, country: countryFilter });
    const data = await apiRequest(`/api/recipients?${params.toString()}`);
    setRecipients(data.recipients);
  }

  async function loadImportHistory() {
    const data = await apiRequest("/api/recipients/imports");
    setImportHistory(data.imports || []);
  }

  useEffect(() => {
    let active = true;
    Promise.all([apiRequest("/api/health"), apiRequest("/api/recipients")])
      .then(([, data]) => {
        if (!active) return;
        setApiStatus("online");
        setRecipients(data.recipients);
      })
      .catch(() => { if (active) setApiStatus("offline"); });
    Promise.all([apiRequest("/api/email/history"), apiRequest("/api/email/queue")]).then(([historyData, queueData]) => {
      if (!active) return;
      const history = historyData.history || [];
      const batches = queueData.batches || [];
      setEmailSummary({ total: history.length, sent: history.filter((item) => item.status === "sent").length, failed: history.filter((item) => item.status === "failed").length, queued: batches.reduce((sum, item) => sum + (item.queued || 0), 0), sending: batches.reduce((sum, item) => sum + (item.sending || 0), 0) });
    }).catch(() => {});
    return () => { active = false; };
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (page === "recipients") {
        loadRecipients(search).catch((e) => setError(e.message));
        loadImportHistory().catch((e) => setError(e.message));
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [search, page, importStatusFilter, outreachFilter, countryFilter]);

  const stats = useMemo(() => ({
    total: recipients.length,
    organizations: new Set(recipients.map((item) => item.organization).filter(Boolean)).size
  }), [recipients]);

  function openNewRecipient() {
    setEditingId(null);
    setForm(emptyForm);
    setShowForm(true);
    setError("");
    setMessage("");
  }

  function openEditRecipient(recipient) {
    setEditingId(recipient.id);
    setForm({
      name: recipient.name,
      email: recipient.email,
      backupEmail: recipient.backupEmail || "",
      organization: recipient.organization || "",
      country: recipient.country || "",
      category: recipient.category || "",
      notes: recipient.notes || ""
    });
    setShowForm(true);
    setError("");
    setMessage("");
  }

  async function saveRecipient(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await apiRequest(editingId ? `/api/recipients/${editingId}` : "/api/recipients", {
        method: editingId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form)
      });
      const wasEditing = Boolean(editingId);
      setShowForm(false);
      setForm(emptyForm);
      setEditingId(null);
      // A manually added contact is classified as Existing, so clear filters
      // that could hide it (especially the "New" import-status filter).
      setSearch("");
      setImportStatusFilter("all");
      setOutreachFilter("all");
      setCountryFilter("");
      const refreshed = await apiRequest("/api/recipients");
      setRecipients(refreshed.recipients || []);
      setMessage(wasEditing ? "Recipient updated." : "Recipient added.");
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function deleteRecipient(id) {
    if (!window.confirm("Delete this recipient?")) return;
    setError("");
    setMessage("");
    try {
      await apiRequest(`/api/recipients/${id}`, { method: "DELETE" });
      await loadRecipients();
      setMessage("Recipient deleted.");
    } catch (e) {
      setError(e.message);
    }
  }

  async function previewImport(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setError("");
    setMessage("");
    setImportData(null);
    const body = new FormData();
    body.append("file", file);
    try {
      const data = await apiRequest("/api/recipients/import/preview", { method: "POST", body });
      setImportData(data);
      const groupData = await apiRequest("/api/groups");
      setAvailableGroups(groupData.groups || []);
      setImportGroupId(groupData.groups?.[0]?.id || "");
      setMapping({
        name: guessColumn(data.columns, ["name", "full name", "recipient", "contact name", "university name", "institution name"]),
        email: guessColumn(data.columns, ["email", "email address", "e-mail", "primary email"]),
        backupEmail: guessColumn(data.columns, ["backup email", "backup/dept email", "department email", "secondary email"]),
        organization: guessColumn(data.columns, ["organization", "organization name", "company"]),
        country: guessColumn(data.columns, ["country", "country name", "nation"]),
        category: guessColumn(data.columns, ["category", "priority group", "priority"]),
        notes: guessColumn(data.columns, ["notes", "note", "comments"])
      });
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
      event.target.value = "";
    }
  }

  async function confirmImport() {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const result = await apiRequest("/api/recipients/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rows: importData.rows, mapping, fileName: importData.fileName, createGroup: createImportGroup && importGroupMode === "create", groupMode: createImportGroup ? importGroupMode : "none", groupId: importGroupId, groupName: importGroupName, groupScope: importGroupScope })
      });
      setImportData(null);
      setCreateImportGroup(false);
      setImportGroupName("");
      setImportGroupMode("create");
      setImportGroupId("");
      setImportStatusFilter("all");
      setOutreachFilter("all");
      const groupNotice = result.groupCreated ? ` Group "${result.groupName}" created with ${result.groupRecipientCount} contacts.` : result.groupUpdated ? ` Added ${result.groupRecipientCount} contacts to existing group "${result.groupName}".` : "";
      await loadRecipients("");
      await loadImportHistory();
      setSearch("");
      setPage("recipients");
      setMessage(`Added ${result.newCount} new contacts; matched ${result.existingCount} existing contacts; skipped ${result.duplicates} duplicate rows and ${result.invalid} invalid rows.${groupNotice}`);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <a className="brand" href="#dashboard" onClick={() => setPage("dashboard")}><span className="brand-mark">M</span><span>MailPilot</span></a>
        <div className="sidebar-label">WORKSPACE</div>
        <nav className="navigation" aria-label="Main navigation">
          <button className={`nav-link ${page === "dashboard" ? "active" : ""}`} onClick={() => setPage("dashboard")}><span>▦</span> Dashboard</button>
          <button className={`nav-link ${page === "recipients" ? "active" : ""}`} onClick={() => setPage("recipients")}><span>♙</span> Recipients</button>
          <button className={`nav-link ${page === "groups" ? "active" : ""}`} onClick={() => setPage("groups")}><span>◫</span> Groups</button>
          <button className={`nav-link ${page === "compose" ? "active" : ""}`} onClick={() => setPage("compose")}><span>✉</span> Compose</button>
          <button className={`nav-link ${page === "campaigns" ? "active" : ""}`} onClick={() => setPage("campaigns")}><span>▤</span> Campaigns</button>
          <span className="nav-link disabled"><span>⌁</span> Attachments <small>SOON</small></span>
          <button className={`nav-link ${page === "history" ? "active" : ""}`} onClick={() => setPage("history")}><span>◷</span> Email history</button>
          <button className={`nav-link ${page === "settings" ? "active" : ""}`} onClick={() => setPage("settings")}><span>⚙</span> Settings</button>
        </nav>
        <div className="sidebar-bottom">
          <div className="api-indicator"><span className={`status-dot ${apiStatus}`} /> API {apiStatus}</div>
          <button className="theme-button" onClick={() => setTheme(theme === "light" ? "dark" : "light")}>{theme === "light" ? "☾  Dark theme" : "☀  Light theme"}</button>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div><div className="eyebrow">WORKSPACE</div><h1>{page === "dashboard" ? "Dashboard" : page === "recipients" ? "Recipients" : page === "groups" ? "Groups" : page === "history" ? "Email history" : page === "settings" ? "Settings" : page === "campaigns" ? "Campaigns" : "Compose"}</h1></div>
          <div className="local-badge"><span /> Local workspace</div>
        </header>

        {error && <div className="alert error" role="alert">{error}<button onClick={() => setError("")}>×</button></div>}
        {message && <div className="alert success" role="status">{message}<button onClick={() => setMessage("")}>×</button></div>}

        {page === "dashboard" ? (
          <>
            <section className="welcome-panel">
              <div className="welcome-copy">
                <div className="welcome-kicker">YOUR EMAIL WORKSPACE</div>
                <h2>Your emails, organized<br />and delivered.</h2>
                <p>One place to organize recipients, prepare personalized messages, and manage your email workflow.</p>
                <button className="primary-button" onClick={() => setPage("recipients")}>Manage recipients <span>→</span></button>
              </div>
              <div className="welcome-art" aria-hidden="true"><div className="orbit orbit-one" /><div className="orbit orbit-two" /><div className="mail-illustration"><div className="mail-flap" /><div className="mail-line line-one" /><div className="mail-line line-two" /><div className="mail-line line-three" /><div className="mail-check">✓</div></div><span className="spark spark-one">✦</span><span className="spark spark-two">✧</span></div>
            </section>
            <section className="section-heading"><div><div className="eyebrow">YOUR DATA</div><h2>Workspace overview</h2></div><span className="phase-tag">Email workspace</span></section>
            <section className="setup-grid">
              <article className="setup-card"><div className="card-icon purple">♙</div><div className="card-status">LIVE</div><h3>Total recipients</h3><strong className="stat-number">{stats.total}</strong><p>Contacts saved in your local workspace.</p></article>
              <article className="setup-card"><div className="card-icon orange">▤</div><div className="card-status">JSON</div><h3>Organizations</h3><strong className="stat-number">{stats.organizations}</strong><p>Unique organizations represented by your contacts.</p></article>
              <article className="setup-card"><div className="card-icon green">✉</div><div className="card-status">DELIVERY</div><h3>Emails sent</h3><strong className="stat-number">{emailSummary.sent}</strong><p>{emailSummary.failed} failed · {emailSummary.queued + emailSummary.sending} currently pending or sending.</p><button className="text-button" onClick={() => setPage("history")}>View email history →</button></article>
            </section>
          </>
        ) : page === "recipients" ? (
          <>
            <section className="recipients-toolbar">
              <div><div className="eyebrow">CONTACT DIRECTORY</div><h2>Manage your recipients</h2><p>Store, classify, and track your outreach contacts.</p></div>
              <div className="toolbar-actions">
                <label className="secondary-button upload-button">＋ Import Excel<input type="file" accept=".xlsx,.xls,.csv" onChange={previewImport} disabled={busy} /></label>
                <button className="secondary-button" onClick={async () => { try { const allData = await apiRequest("/api/recipients?importStatus=all&outreach=all"); const total = allData.count || 0; if (!total || !window.confirm(`Delete all ${total} contacts? Groups will remain but become empty. Campaign and import history will be preserved.`)) return; const result = await apiRequest("/api/recipients/all", { method: "DELETE" }); await loadRecipients(""); setMessage(result.message); } catch (e) { setError(e.message); } }}>Delete All Contacts</button>
                <button className="primary-button" onClick={openNewRecipient}>＋ Add recipient</button>
              </div>
            </section>

            <section className="import-guidance panel">
              <div className="import-guidance-heading"><strong>Before importing your Excel/CSV file</strong><a href="/templates/mailpilot-contact-template.csv" download>Download sample template ↓</a></div>
              <p>Use the first row for column headers. Each following row should contain one contact. At minimum, include a <strong>Name</strong> (for example, University Name) and a valid <strong>Email</strong> (for example, Primary Email). Optional columns include Backup Email, Organization, Country, Category, and Notes.</p>
              <ul><li>Keep one contact per row and avoid merged cells.</li><li>Remove blank rows and check email addresses for typing errors.</li><li>Extra columns are okay. You will choose which columns to import in the next step.</li><li>Duplicate email addresses and invalid rows will be skipped.</li></ul>
              <small>Supported files: .xlsx, .xls, and .csv. The first worksheet is used for Excel workbooks.</small>
            </section>

            {showForm && <form className="recipient-form panel" onSubmit={saveRecipient}>
              <div className="form-heading"><h3>{editingId ? "Edit recipient" : "Add recipient"}</h3><button type="button" className="icon-button" onClick={() => setShowForm(false)}>×</button></div>
              <div className="form-grid">
                <label>Full name *<input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Ayesha Khan" /></label>
                <label>Email address *<input required type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="name@example.com" /></label>
                <label>Backup email<input type="email" value={form.backupEmail} onChange={(e) => setForm({ ...form, backupEmail: e.target.value })} placeholder="Optional secondary email" /></label>
                <label>Organization<input value={form.organization} onChange={(e) => setForm({ ...form, organization: e.target.value })} placeholder="Company or university" /></label>
                <label>Country<input value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })} placeholder="e.g. Pakistan" /></label>
                <label>Category<input value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} placeholder="e.g. Top Priority" /></label>
                <label>Notes<input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Optional notes" /></label>
              </div>
              <div className="form-actions"><button type="button" className="secondary-button" onClick={() => setShowForm(false)}>Cancel</button><button className="primary-button" disabled={busy}>{busy ? "Saving..." : "Save recipient"}</button></div>
            </form>}

            {importData && <section className="import-panel panel">
              <div className="form-heading"><div><div className="eyebrow">IMPORT PREVIEW</div><h3>{importData.fileName}</h3><p>{importData.totalRows} rows found · showing first {Math.min(10, importData.totalRows)}</p></div><button className="icon-button" onClick={() => setImportData(null)}>×</button></div>
              <div className="mapping-grid">
                {[
                  ["name", "Name column *", true],
                  ["email", "Email column *", true],
                  ["backupEmail", "Backup email column", false],
                  ["organization", "Organization column", false],
                  ["country", "Country column", false],
                  ["category", "Category column", false],
                  ["notes", "Notes column", false]
                ].map(([key, label, required]) => <label key={key}>{label}<select required={required} value={mapping[key]} onChange={(e) => setMapping({ ...mapping, [key]: e.target.value })}><option value="">Do not map</option>{importData.columns.map((column) => <option key={column} value={column}>{column}</option>)}</select></label>)}
              </div>
              <div className="import-group-options">
                <label className="import-group-toggle"><input type="checkbox" checked={createImportGroup} onChange={(event) => setCreateImportGroup(event.target.checked)} /> Organize imported contacts into a group</label>
                {createImportGroup && <div className="mapping-grid import-group-fields">
                  <label>Group action<select value={importGroupMode} onChange={(event) => setImportGroupMode(event.target.value)}><option value="create">Create a new group</option><option value="existing">Add to an existing group</option></select></label>
                  {importGroupMode === "create" ? <label>Group name *<input required value={importGroupName} onChange={(event) => setImportGroupName(event.target.value)} placeholder="e.g. Spring 2027 Universities" /></label> : <label>Existing group *<select required value={importGroupId} onChange={(event) => setImportGroupId(event.target.value)}><option value="">Choose a group</option>{availableGroups.map((group) => <option key={group.id} value={group.id}>{group.name} · {group.recipientCount} contacts</option>)}</select></label>}
                  <label>Contacts to include<select value={importGroupScope} onChange={(event) => setImportGroupScope(event.target.value)}><option value="all">All contacts from this file</option><option value="new">Only new recipients</option><option value="existing">Only existing recipients</option></select></label>
                </div>}
                {createImportGroup && !availableGroups.length && importGroupMode === "existing" && <small>Create a group first, or switch to “Create a new group”.</small>}
              </div>
              <div className="table-wrap preview-table"><table><thead><tr>{importData.columns.map((column) => <th key={column}>{column}</th>)}</tr></thead><tbody>{importData.preview.map((row, index) => <tr key={index}>{importData.columns.map((column) => <td key={column}>{String(row[column] ?? "")}</td>)}</tr>)}</tbody></table></div>
              <div className="form-actions"><button className="secondary-button" onClick={() => setImportData(null)}>Cancel</button><button className="primary-button" disabled={busy || !mapping.name || !mapping.email || (createImportGroup && (importGroupMode === "create" ? !importGroupName.trim() : !importGroupId))} onClick={confirmImport}>{busy ? "Importing..." : `Import ${importData.totalRows} rows`}</button></div>
            </section>}

            <section className="directory-panel panel">
              <div className="directory-heading"><div><h3>Contacts <span className="count-pill">{recipients.length}</span></h3><p>New means first imported; existing means already in MailPilot. Outreach is tracked separately.</p></div><input className="search-input" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search recipients..." /></div>
              <div className="recipient-status-filters">
                <label>Country contains<input value={countryFilter} onChange={(event) => setCountryFilter(event.target.value)} placeholder="Filter by country..." /></label>
                <label>Import status<select value={importStatusFilter} onChange={(event) => setImportStatusFilter(event.target.value)}><option value="all">All contacts</option><option value="new">New in first import</option><option value="existing">Existing before import or re-imported</option></select></label>
                <label>Outreach status<select value={outreachFilter} onChange={(event) => setOutreachFilter(event.target.value)}><option value="all">All outreach statuses</option><option value="never_contacted">Never contacted</option><option value="contacted">Contacted (SMTP)</option><option value="failed">Last SMTP attempt failed</option></select></label>
              </div>
              <div className="table-wrap"><table><thead><tr><th>NAME</th><th>EMAIL</th><th>IMPORT STATUS</th><th>OUTREACH</th><th>IMPORTS</th><th>EMAILS SENT</th><th>ORGANIZATION</th><th>COUNTRY</th><th>ACTIONS</th></tr></thead><tbody>
                {recipients.map((recipient) => <tr key={recipient.id}><td><strong>{recipient.name}</strong></td><td>{recipient.email}</td><td><span className={`contact-state ${(!recipient.firstImportId || (recipient.importCount || 0) > 1) ? "existing" : "new"}`}>{(!recipient.firstImportId || (recipient.importCount || 0) > 1) ? "Existing" : "New"}</span></td><td><span className={`contact-state ${recipient.lastEmailStatus === "failed" ? "failed" : recipient.totalEmailsSent > 0 ? "contacted" : "never"}`}>{recipient.lastEmailStatus === "failed" ? "Failed (last attempt)" : recipient.totalEmailsSent > 0 ? "Contacted" : "Never contacted"}</span></td><td>{recipient.importCount || 0}</td><td>{recipient.totalEmailsSent || 0}</td><td>{recipient.organization || "—"}</td><td>{recipient.country || "—"}</td><td><div className="row-actions"><button onClick={() => openEditRecipient(recipient)}>Edit</button><button className="delete-action" onClick={() => deleteRecipient(recipient.id)}>Delete</button></div></td></tr>)}
                {!recipients.length && <tr><td colSpan="9" className="empty-state">No recipients match these filters.</td></tr>}
              </tbody></table></div>
            </section>

            <section className="panel import-history-panel">
              <div className="directory-heading"><div><h3>Import history <span className="count-pill">{importHistory.length}</span></h3><p>Review previous Excel and CSV imports.</p></div><button className="secondary-button" onClick={() => loadImportHistory().catch((e) => setError(e.message))}>Refresh</button></div>
              {importHistory.slice(0, 10).map((item) => <div className="import-history-row" key={item.id}><span><strong>{item.fileName}</strong><small>{new Date(item.createdAt).toLocaleString()}</small></span><span className="import-history-counts"><span>{item.newCount} new</span><span>{item.existingCount} existing</span><span>{item.duplicates} duplicates</span><span>{item.invalid} invalid</span></span></div>)}
              {!importHistory.length && <div className="empty-state">No imports recorded yet.</div>}
            </section>
          </>
        ) : (
          page === "groups" ? <GroupsPage onMessage={setMessage} onError={setError} /> : page === "history" ? <EmailHistoryPage onError={setError} /> : page === "campaigns" ? <CampaignsPage onError={setError} onMessage={setMessage} onRetry={(draft) => { setCampaignRecovery(draft); setPage("compose"); setMessage("Failed recipients loaded in Compose. Review the message before sending."); }} /> : page === "settings" ? <SettingsPage onMessage={setMessage} onError={setError} onThemeChange={setTheme} /> : <ComposePage onMessage={setMessage} onError={setError} recoveryDraft={campaignRecovery} onRecoveryLoaded={() => setCampaignRecovery(null)} />
        )}
        <footer className="footer-note"><span>MailPilot</span><span>Local-first email management</span></footer>
      </main>
    </div>
  );
}
