import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api } from "../api/client";
import type { Invoice, InvoiceSummary } from "../api/client";

const NEXT_STATUS: Record<string, string | null> = {
  draft: "sent",
  sent: "paid",
  paid: null,
};

const STATUS_LABELS: Record<string, string> = {
  draft: "Mark as Sent",
  sent: "Mark as Paid",
};

export default function InvoiceDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [invoice, setInvoice] = useState<Invoice | null>(null);
  const [summary, setSummary] = useState<InvoiceSummary | null>(null);
  const [error, setError] = useState("");

  const load = async () => {
    const [inv, sum] = await Promise.all([
      api.invoices.get(Number(id)),
      api.invoices.summary(Number(id)),
    ]);
    setInvoice(inv);
    setSummary(sum);
  };

  useEffect(() => { load().catch((e) => setError(e.message)); }, [id]);

  const handleStatusChange = async () => {
    if (!invoice) return;
    const next = NEXT_STATUS[invoice.status];
    if (!next) return;
    try {
      await api.invoices.updateStatus(Number(id), next);
      await load();
    } catch (e: any) {
      setError(e.message);
    }
  };

  const handleDelete = async () => {
    if (!confirm("Delete this invoice?")) return;
    try {
      await api.invoices.delete(Number(id));
      navigate("/invoices");
    } catch (e: any) {
      setError(e.message);
    }
  };

  if (!invoice) return <p>{error || "Loading…"}</p>;

  const nextStatus = NEXT_STATUS[invoice.status];

  return (
    <div>
      <div className="toolbar">
        <h1>Invoice #{invoice.id}</h1>
        <div>
          {invoice.status === "draft" && (
            <Link to={`/invoices/${id}/edit`}>
              <button>Edit</button>
            </Link>
          )}{" "}
          {nextStatus && (
            <button onClick={handleStatusChange}>{STATUS_LABELS[invoice.status]}</button>
          )}{" "}
          {invoice.status === "draft" && (
            <button onClick={handleDelete}>Delete</button>
          )}
        </div>
      </div>

      {error && <p className="error">{error}</p>}

      <div className="detail-grid">
        <div>
          <strong>Client:</strong> {invoice.client_name}
        </div>
        <div>
          <strong>Status:</strong> <span className={`badge badge-${invoice.status}`}>{invoice.status}</span>
        </div>
        <div>
          <strong>Issue Date:</strong> {invoice.issue_date?.slice(0, 10)}
        </div>
        <div>
          <strong>Due Date:</strong> {invoice.due_date?.slice(0, 10)}
        </div>
      </div>

      <h3>Line Items</h3>
      <table>
        <thead>
          <tr>
            <th>Description</th>
            <th>Qty</th>
            <th>Unit Price</th>
            <th>Subtotal</th>
          </tr>
        </thead>
        <tbody>
          {(invoice.line_items ?? []).map((li) => (
            <tr key={li.id}>
              <td>{li.description}</td>
              <td>{li.quantity}</td>
              <td>${Number(li.unit_price).toFixed(2)}</td>
              <td>${(Number(li.quantity) * Number(li.unit_price)).toFixed(2)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {summary && (
        <div className="totals">
          <div>Subtotal: <strong>${summary.subtotal.toFixed(2)}</strong></div>
          <div>Tax ({summary.tax_rate}%): <strong>${summary.tax_amount.toFixed(2)}</strong></div>
          <div>Total: <strong>${summary.total.toFixed(2)}</strong></div>
        </div>
      )}

      {invoice.notes && (
        <div>
          <strong>Notes:</strong>
          <p>{invoice.notes}</p>
        </div>
      )}
    </div>
  );
}
