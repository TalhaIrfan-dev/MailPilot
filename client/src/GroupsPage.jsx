import { useEffect, useMemo, useState } from "react";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

async function request(path, options = {}) {
  const response = await fetch(`${API_URL}${path}`, options);
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.message || "Something went wrong.");
  return data;
}

export default function GroupsPage({ onMessage, onError }) {
  const [groups, setGroups] = useState([]);
  const [recipients, setRecipients] = useState([]);
  const [imports, setImports] = useState([]);
  const [selectedGroup, setSelectedGroup] = useState(null);
  const [selectedIds, setSelectedIds] = useState([]);
  const [form, setForm] = useState({ name: "", description: "", smartType: "custom", importId: "" });
  const [editingId, setEditingId] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [busy, setBusy] = useState(false);

  async function refreshGroups(preferredId = selectedGroup?.id) {
    const data = await request("/api/groups");
    setGroups(data.groups);
    if (preferredId) {
      const refreshed = data.groups.find((group) => group.id === preferredId);
      if (refreshed) {
        const detail = await request(`/api/groups/${preferredId}`);
        setSelectedGroup(detail.group);
      } else {
        setSelectedGroup(null);
      }
    }
  }

  useEffect(() => {
    Promise.all([request("/api/groups"), request("/api/recipients"), request("/api/groups/imports/options")])
      .then(([groupData, recipientData, importData]) => {
        setGroups(groupData.groups);
        setRecipients(recipientData.recipients);
        setImports(importData.imports || []);
      })
      .catch((error) => onError(error.message));
  }, []);

  const availableRecipients = useMemo(() => {
    const memberIds = new Set(selectedGroup?.recipientIds || []);
    return recipients.filter((recipient) => !memberIds.has(recipient.id));
  }, [recipients, selectedGroup]);

  function startCreate() {
    setEditingId(null);
    setForm({ name: "", description: "", smartType: "custom", importId: imports[0]?.id || "" });
    setShowForm(true);
    onError("");
  }

  function startEdit(group) {
    setEditingId(group.id);
    setForm({ name: group.name, description: group.description || "", smartType: "custom", importId: "" });
    setShowForm(true);
    onError("");
  }

  async function saveGroup(event) {
    event.preventDefault();
    setBusy(true);
    onError("");
    try {
      await request(editingId ? `/api/groups/${editingId}` : "/api/groups", {
        method: editingId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form)
      });
      setShowForm(false);
      setForm({ name: "", description: "", smartType: "custom" });
      await refreshGroups();
      onMessage(editingId ? "Group updated." : "Group created.");
      setEditingId(null);
    } catch (error) {
      onError(error.message);
    } finally {
      setBusy(false);
    }
  }

  async function openGroup(group) {
    try {
      const data = await request(`/api/groups/${group.id}`);
      setSelectedGroup(data.group);
      setSelectedIds([]);
      onError("");
    } catch (error) {
      onError(error.message);
    }
  }

  async function removeGroup(group) {
    if (!window.confirm(`Delete "${group.name}"? Recipients will remain in your directory.`)) return;
    try {
      await request(`/api/groups/${group.id}`, { method: "DELETE" });
      if (selectedGroup?.id === group.id) setSelectedGroup(null);
      await refreshGroups(null);
      onMessage("Group deleted. Recipients were not deleted.");
    } catch (error) {
      onError(error.message);
    }
  }

  async function addMembers() {
    if (!selectedGroup || !selectedIds.length) return;
    setBusy(true);
    try {
      const data = await request(`/api/groups/${selectedGroup.id}/recipients`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ recipientIds: selectedIds })
      });
      setSelectedGroup(data.group);
      setSelectedIds([]);
      await refreshGroups(selectedGroup.id);
      onMessage("Recipients added to group.");
    } catch (error) {
      onError(error.message);
    } finally {
      setBusy(false);
    }
  }

  async function removeMember(recipientId) {
    try {
      const data = await request(`/api/groups/${selectedGroup.id}/recipients/${recipientId}`, { method: "DELETE" });
      setSelectedGroup(data.group);
      await refreshGroups(selectedGroup.id);
      onMessage("Recipient removed from this group.");
    } catch (error) {
      onError(error.message);
    }
  }

  return (
    <>
      <section className="recipients-toolbar">
        <div><div className="eyebrow">RECIPIENT ORGANIZATION</div><h2>Manage your groups</h2><p>Create collections of recipients for easier email targeting.</p></div>
        <div className="toolbar-actions"><button className="primary-button" onClick={startCreate}>＋ Create group</button></div>
      </section>

      {showForm && <form className="recipient-form panel" onSubmit={saveGroup}>
        <div className="form-heading"><div><h3>{editingId ? "Edit group" : "Create group"}</h3><p>Group names must be unique.</p></div><button type="button" className="icon-button" onClick={() => setShowForm(false)}>×</button></div>
        <div className="form-grid">
          <label>Group name *<input required value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="e.g. Erasmus Universities" /></label>
          <label>Description<input value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} placeholder="Optional description" /></label>
          {!editingId && <label>Group membership<select value={form.smartType} onChange={(event) => setForm({ ...form, smartType: event.target.value })}><option value="custom">Custom group (add members later)</option><option value="new">All new recipients (entire directory)</option><option value="existing">All existing recipients (entire directory)</option><option value="import-new">New recipients from a specific import</option><option value="import-existing">Existing recipients from a specific import</option></select><small>Choose directory-wide membership or limit the group to a single import.</small></label>}
          {!editingId && form.smartType.startsWith("import-") && <label>Source import<select required value={form.importId} onChange={(event) => setForm({ ...form, importId: event.target.value })}><option value="">Choose an import</option>{imports.map((item) => <option key={item.id} value={item.id}>{item.fileName} · {new Date(item.createdAt).toLocaleString()} · {item.newCount} new / {item.existingCount} existing</option>)}</select><small>This group includes only contacts classified during the selected import.</small></label>}
        </div>
        <div className="form-actions"><button type="button" className="secondary-button" onClick={() => setShowForm(false)}>Cancel</button><button className="primary-button" disabled={busy}>{busy ? "Saving..." : "Save group"}</button></div>
      </form>}

      <section className="groups-layout">
        <div className="panel group-list-panel">
          <div className="directory-heading"><div><h3>All groups <span className="count-pill">{groups.length}</span></h3><p>Deleting a group never deletes its recipients.</p></div></div>
          {groups.map((group) => <article className={`group-list-item ${selectedGroup?.id === group.id ? "selected" : ""}`} key={group.id}>
            <button className="group-open" onClick={() => openGroup(group)}><span className="group-symbol">◫</span><span><strong>{group.name}</strong><small>{group.recipientCount} recipients</small></span></button>
            <div className="row-actions"><button onClick={() => startEdit(group)}>Edit</button><button className="delete-action" onClick={() => removeGroup(group)}>Delete</button></div>
          </article>)}
          {!groups.length && <div className="empty-state">No groups yet. Create your first group.</div>}
        </div>

        <div className="panel group-detail-panel">
          {selectedGroup ? <>
            <div className="form-heading"><div><div className="eyebrow">GROUP DETAILS</div><h3>{selectedGroup.name}</h3><p>{selectedGroup.description || "No description provided."}</p></div><span className="count-pill">{selectedGroup.recipientCount} members</span></div>
            <div className="member-add">
              <strong>Add recipients</strong><p>Select contacts that are not already in this group.</p>
              <div className="member-picker">
                {availableRecipients.map((recipient) => <label key={recipient.id}><input type="checkbox" checked={selectedIds.includes(recipient.id)} onChange={(event) => setSelectedIds((current) => event.target.checked ? [...current, recipient.id] : current.filter((id) => id !== recipient.id))} /><span>{recipient.name}<small>{recipient.email}</small></span></label>)}
                {!availableRecipients.length && <span className="muted-note">All available recipients are already in this group.</span>}
              </div>
              <button className="primary-button" disabled={busy || !selectedIds.length} onClick={addMembers}>Add selected recipients</button>
            </div>
            <div className="member-list-heading"><strong>Group members</strong><span>{selectedGroup.recipientCount} total</span></div>
            {selectedGroup.recipients.map((recipient) => <div className="member-row" key={recipient.id}><span><strong>{recipient.name}</strong><small>{recipient.email}</small></span><button className="delete-action" onClick={() => removeMember(recipient.id)}>Remove</button></div>)}
            {!selectedGroup.recipients.length && <div className="empty-state">This group has no members yet.</div>}
          </> : <div className="group-placeholder"><span>◫</span><h3>Select a group</h3><p>Choose a group to view its members and manage recipients.</p></div>}
        </div>
      </section>
    </>
  );
}
