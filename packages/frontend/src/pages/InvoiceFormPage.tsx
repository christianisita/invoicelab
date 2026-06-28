import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { api } from "../api/client";
import type { Client } from "../api/client";

type LineItemDraft = { description: string; quantity: string; unit_price: string };

const emptyItem = (): LineItemDraft => ({ description: "", quantity: "", unit_price: "" });

export default function InvoiceFormPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const isEdit = id !== undefined;

  const [clients, setClients] = useState<Client[]>([]);
  const [clientId, setClientId] = useState("");
  const [issueDate, setIssueDate] = useState(new Date().toISOString().slice(0, 10));
  const [dueDate, setDueDate] = useState("");
  const [taxRate, setTaxRate] = useState("0");
  const [notes, setNotes] = useState("");
  const [items, setItems] = useState<LineItemDraft[]>([emptyItem()]);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api.clients.list().then(setClients);
    if (isEdit) {
      api.invoices.get(Number(id)).then((inv) => {
        setClientId(String(inv.client_id));
        setIssueDate(inv.issue_date.slice(0, 10));
        setDueDate(inv.due_date.slice(0, 10));
        setTaxRate(String(inv.tax_rate));
        setNotes(inv.notes ?? "");
        setItems(
          (inv.line_items ?? []).map((li) => ({
            description: li.description,
            quantity: String(li.quantity),
            unit_price: String(li.unit_price),
          }))
        );
      });
    }
  }, [id]);

  const setItem = (i: number, field: keyof LineItemDraft, value: string) => {
    setItems((prev) => prev.map((row, idx) => (idx === i ? { ...row, [field]: value } : row)));
  };

  const subtotal = items.reduce((sum, row) => {
    const q = parseFloat(row.quantity) || 0;
    const p = parseFloat(row.unit_price) || 0;
    return sum + q * p;
  }, 0);
  const taxAmount = Math.round(subtotal * (parseFloat(taxRate) || 0) / 100 * 100) / 100;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSaving(true);
    const payload = {
      client_id: Number(clientId),
      issue_date: issueDate,
      due_date: dueDate,
      tax_rate: parseFloat(taxRate) || 0,
      notes: notes || undefined,
      line_items: items.map((row) => ({
        description: row.description,
        quantity: parseFloat(row.quantity),
        unit_price: parseFloat(row.unit_price),
      })),
    };
    try {
      if (isEdit) {
        await api.invoices.update(Number(id), payload);
        navigate(`/invoices/${id}`);
      } else {
        const inv = await api.invoices.create(payload);
        navigate(`/invoices/${inv.id}`);
      }
    } catch (e: any) {
      setError(e.message);
      setSaving(false);
    }
  };

  return (
    <div>
      <h1>{isEdit ? "Edit Invoice" : "New Invoice"}</h1>
      {error && <p className="error">{error}</p>}

      <form onSubmit={handleSubmit} className="form-card">
        <label>
          Client
          <select required value={clientId} onChange={(e) => setClientId(e.target.value)}>
            <option value="">— Select client —</option>
            {clients.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </label>

        <div className="row">
          <label>
            Issue Date
            <input type="date" required value={issueDate} onChange={(e) => setIssueDate(e.target.value)} />
          </label>
          <label>
            Due Date
            <input type="date" required value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
          </label>
          <label>
            Tax Rate (%)
            <input type="number" min="0" max="100" step="0.01" value={taxRate} onChange={(e) => setTaxRate(e.target.value)} />
          </label>
        </div>

        <h3>Line Items</h3>
        <table>
          <thead>
            <tr>
              <th>Description</th>
              <th>Qty</th>
              <th>Unit Price</th>
              <th>Subtotal</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {items.map((row, i) => (
              <tr key={i}>
                <td>
                  <input
                    required
                    value={row.description}
                    onChange={(e) => setItem(i, "description", e.target.value)}
                  />
                </td>
                <td>
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    required
                    value={row.quantity}
                    onChange={(e) => setItem(i, "quantity", e.target.value)}
                  />
                </td>
                <td>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    value={row.unit_price}
                    onChange={(e) => setItem(i, "unit_price", e.target.value)}
                  />
                </td>
                <td>${((parseFloat(row.quantity) || 0) * (parseFloat(row.unit_price) || 0)).toFixed(2)}</td>
                <td>
                  {items.length > 1 && (
                    <button type="button" onClick={() => setItems((prev) => prev.filter((_, idx) => idx !== i))}>
                      ✕
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <button type="button" onClick={() => setItems((prev) => [...prev, emptyItem()])}>
          + Add Line Item
        </button>

        <div className="totals">
          <div>Subtotal: <strong>${subtotal.toFixed(2)}</strong></div>
          <div>Tax ({taxRate}%): <strong>${taxAmount.toFixed(2)}</strong></div>
          <div>Total: <strong>${(subtotal + taxAmount).toFixed(2)}</strong></div>
        </div>

        <label>
          Notes
          <textarea value={notes} onChange={(e) => setNotes(e.target.value)} />
        </label>

        <div className="form-actions">
          <button type="submit" disabled={saving}>{saving ? "Saving…" : "Save Invoice"}</button>
          <button type="button" onClick={() => navigate(-1)}>Cancel</button>
        </div>
      </form>
    </div>
  );
}
