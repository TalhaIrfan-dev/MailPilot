import { useEffect, useState } from "react";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";
const initial = { senderName: "MailPilot", signature: "", sendingDelayMs: 1000, maximumBatchSize: 100, maximumAttachmentSizeMb: 10, theme: "system" };
async function request(path, options = {}) {
  const response = await fetch(API_URL + path, options);
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.message || "Unable to save settings.");
  return data;
}
export default function SettingsPage({ onMessage, onError, onThemeChange }) {
  const [settings, setSettings] = useState(initial);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    let active = true;
    request("/api/settings").then((data) => {
      if (active) { setSettings({ ...initial, ...data.settings }); onThemeChange(data.settings.theme); }
    }).catch((error) => onError(error.message)).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);
  function change(key, value) { setSettings((current) => ({ ...current, [key]: value })); }
  async function save(event) {
    event.preventDefault(); setSaving(true); onError("");
    try {
      const data = await request("/api/settings", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(settings) });
      setSettings(data.settings); onThemeChange(data.settings.theme); onMessage("Settings saved.");
    } catch (error) { onError(error.message); }
    finally { setSaving(false); }
  }
  if (loading) return <section className="panel settings-panel">Loading settings...</section>;
  return <form className="panel settings-panel" onSubmit={save}>
    <div className="section-heading"><div><div className="eyebrow">WORKSPACE PREFERENCES</div><h2>Application settings</h2><p>Preferences are saved locally in a JSON file.</p></div></div>
    <div className="settings-grid">
      <label>Sender display name<input maxLength="80" value={settings.senderName} onChange={(event) => change("senderName", event.target.value)} /></label>
      <label>Theme<select value={settings.theme} onChange={(event) => change("theme", event.target.value)}><option value="system">System default</option><option value="light">Light</option><option value="dark">Dark</option></select></label>
      <label>Delay between emails (milliseconds)<input type="number" min="0" max="60000" step="100" value={settings.sendingDelayMs} onChange={(event) => change("sendingDelayMs", Number(event.target.value))} /><small>Allowed range: 0–60000 ms. Applies to newly created queue batches.</small></label>
      <label>Recipients per campaign batch<input type="number" min="1" max="100" value={settings.maximumBatchSize} onChange={(event) => change("maximumBatchSize", Number(event.target.value))} /><small>Campaigns larger than this are automatically split into multiple batches. Allowed range: 1–100 recipients per batch.</small></label>
      <label>Maximum attachment size (MB)<input type="number" min="1" max="25" value={settings.maximumAttachmentSizeMb} onChange={(event) => change("maximumAttachmentSizeMb", Number(event.target.value))} /><small>Preference value; current upload enforcement remains 10 MB.</small></label>
      <label className="settings-signature">Email signature<textarea rows="5" maxLength="2000" value={settings.signature} onChange={(event) => change("signature", event.target.value)} placeholder="Kind regards,&#10;Your name" /><small>Saved as a reusable preference; it is not automatically appended to messages yet.</small></label>
    </div>
    <div className="form-actions"><button className="primary-button" disabled={saving}>{saving ? "Saving..." : "Save settings"}</button></div>
    <div className="settings-note"><strong>Email safety</strong><p>MailPilot continues to use JSON test transport by default. Real email delivery requires explicit SMTP configuration in the backend environment file. Never put SMTP passwords in this settings page.</p></div>
  </form>;
}
