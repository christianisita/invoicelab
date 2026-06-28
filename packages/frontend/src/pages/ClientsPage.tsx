import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api/client";
import type { Client } from "../api/client";

export default function ClientsPage() {
  const [clients, setClients] = useState<Client[]>([]);
  const [error, setError] = useState("");
  const [form, setForm] = useState({ name: "", email: "", address: "" });
  const [editId, setEditId] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);

  const load = () => api.clients.list().then(setClients).catch((e) => setError(e.message));

  useEffect(() => { load(); }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      if (editId !== null) {
        await api.clients.update(editId, form);
      } else {
        await api.clients.create(form);
      }
      setForm({ name: "", email: "", address: "" });
      setEditId(null);
      await load();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (c: Client) => {
    setEditId(c.id);
    setForm({ name: c.name, email: c.email, address: c.address ?? "" });
  };

  const handleDelete = async (id: number) => {
    if (!confirm("Delete this client?")) return;
    try {
      await api.clients.delete(id);
      await load();
    } catch (e: any) {
      setError(e.message);
    }
  };

  return (
    <div>
      <h1>Clients</h1>

      {error && <p className="error">{error}</p>}

      <form onSubmit={handleSubmit} className="form-card">
        <h2>{editId !== null ? "Edit Client" : "New Client"}</h2>
        <label>
          Name
          <input
            required
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
        </label>
        <label>
          Email
          <input
            type="email"
            required
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
          />
        </label>
        <label>
          Address
          <textarea
            value={form.address}
            onChange={(e) => setForm({ ...form, address: e.target.value })}
          />
        </label>
        <div className="form-actions">
          <button type="submit" disabled={saving}>
            {saving ? "Saving…" : editId !== null ? "Update" : "Create"}
          </button>
          {editId !== null && (
            <button type="button" onClick={() => { setEditId(null); setForm({ name: "", email: "", address: "" }); }}>
              Cancel
            </button>
          )}
        </div>
      </form>

      <table>
        <thead>
          <tr>
            <th>Name</th>
            <th>Email</th>
            <th>Address</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {clients.map((c) => (
            <tr key={c.id}>
              <td>
                <Link to={`/clients/${c.id}`}>{c.name}</Link>
              </td>
              <td>{c.email}</td>
              <td>{c.address ?? "—"}</td>
              <td>
                <button onClick={() => handleEdit(c)}>Edit</button>{" "}
                <button onClick={() => handleDelete(c.id)}>Delete</button>
              </td>
            </tr>
          ))}
          {clients.length === 0 && (
            <tr>
              <td colSpan={4}>No clients yet.</td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
