import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api/client";
import type { Invoice } from "../api/client";

const STATUS_COLORS: Record<string, string> = {
  draft: "#888",
  sent: "#2563eb",
  paid: "#16a34a",
};

export default function InvoicesPage() {
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("all");

  const load = () => api.invoices.list().then(setInvoices).catch((e) => setError(e.message));
  useEffect(() => { load(); }, []);

  const visible = filter === "all" ? invoices : invoices.filter((i) => i.status === filter);

  return (
    <div>
      <h1>Invoices</h1>
      {error && <p className="error">{error}</p>}

      <div className="toolbar">
        <div className="filters">
          {["all", "draft", "sent", "paid"].map((s) => (
            <button
              key={s}
              className={filter === s ? "active" : ""}
              onClick={() => setFilter(s)}
            >
              {s.charAt(0).toUpperCase() + s.slice(1)}
            </button>
          ))}
        </div>
        <Link to="/invoices/new">
          <button>New Invoice</button>
        </Link>
      </div>

      <table>
        <thead>
          <tr>
            <th>#</th>
            <th>Client</th>
            <th>Status</th>
            <th>Issue Date</th>
            <th>Due Date</th>
            <th>Subtotal</th>
          </tr>
        </thead>
        <tbody>
          {visible.map((inv) => (
            <tr key={inv.id}>
              <td>
                <Link to={`/invoices/${inv.id}`}>#{inv.id}</Link>
              </td>
              <td>{inv.client_name}</td>
              <td>
                <span className="badge" style={{ background: STATUS_COLORS[inv.status] }}>
                  {inv.status}
                </span>
              </td>
              <td>{inv.issue_date?.slice(0, 10)}</td>
              <td>{inv.due_date?.slice(0, 10)}</td>
              <td>${Number(inv.subtotal ?? 0).toFixed(2)}</td>
            </tr>
          ))}
          {visible.length === 0 && (
            <tr>
              <td colSpan={6}>No invoices found.</td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
