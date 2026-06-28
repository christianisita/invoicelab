const BASE = import.meta.env.VITE_API_URL ?? "http://localhost:3001";

async function req<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    headers: { "Content-Type": "application/json" },
    ...init,
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error ?? `HTTP ${res.status}`);
  }
  if (res.status === 204) return undefined as unknown as T;
  return res.json();
}

export type Client = {
  id: number;
  name: string;
  email: string;
  address: string | null;
  created_at: string;
};

export type LineItem = {
  id: number;
  invoice_id: number;
  description: string;
  quantity: number;
  unit_price: number;
};

export type Invoice = {
  id: number;
  client_id: number;
  client_name: string;
  status: "draft" | "sent" | "paid";
  issue_date: string;
  due_date: string;
  tax_rate: number;
  notes: string | null;
  subtotal?: number;
  created_at: string;
  updated_at: string;
  line_items?: LineItem[];
};

export type InvoiceSummary = {
  subtotal: number;
  tax_rate: number;
  tax_amount: number;
  total: number;
};

export const api = {
  clients: {
    list: () => req<Client[]>("/clients"),
    get: (id: number) => req<Client>(`/clients/${id}`),
    create: (data: Omit<Client, "id" | "created_at">) =>
      req<Client>("/clients", { method: "POST", body: JSON.stringify(data) }),
    update: (id: number, data: Partial<Omit<Client, "id" | "created_at">>) =>
      req<Client>(`/clients/${id}`, { method: "PUT", body: JSON.stringify(data) }),
    delete: (id: number) => req<void>(`/clients/${id}`, { method: "DELETE" }),
  },
  invoices: {
    list: () => req<Invoice[]>("/invoices"),
    get: (id: number) => req<Invoice>(`/invoices/${id}`),
    summary: (id: number) => req<InvoiceSummary>(`/invoices/${id}/summary`),
    create: (data: unknown) => req<Invoice>("/invoices", { method: "POST", body: JSON.stringify(data) }),
    update: (id: number, data: unknown) =>
      req<Invoice>(`/invoices/${id}`, { method: "PUT", body: JSON.stringify(data) }),
    updateStatus: (id: number, status: string) =>
      req<Invoice>(`/invoices/${id}/status`, { method: "PATCH", body: JSON.stringify({ status }) }),
    delete: (id: number) => req<void>(`/invoices/${id}`, { method: "DELETE" }),
  },
};
