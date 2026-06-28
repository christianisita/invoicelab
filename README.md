# invoicelab

A simple invoice generator built as a **QA automation playground**. Designed to be tinkered with — not production-grade, just deliberately explorable for UI automation, API testing, AI-assisted QA, and CI/CD pipelines.

## Stack

| Layer     | Technology                                |
|-----------|-------------------------------------------|
| Frontend  | React 19 + Vite + TypeScript (port 5173)  |
| Backend   | Express + TypeScript via `tsx` (port 3001) |
| Database  | PostgreSQL via Docker Compose             |
| DB client | `pg` (node-postgres) — raw SQL, no ORM   |
| API docs  | Swagger UI at `/api-docs`                 |

---

## Prerequisites

- [Node.js](https://nodejs.org/) v20+
- [pnpm](https://pnpm.io/) v9+ (`npm install -g pnpm`)
- [Docker Desktop](https://www.docker.com/products/docker-desktop/)

---

## Getting Started

All commands below are run from the `invoicelab/` directory.

### 1. Install dependencies

```bash
pnpm install
```

### 2. Start the database

```bash
docker compose up -d
```

This starts a PostgreSQL instance on port `5432`. Credentials are defined in `docker-compose.yml` and mirrored in `.env.example`.

### 3. Configure the backend environment

```bash
cp packages/backend/.env.example packages/backend/.env
```

Edit `.env` if you want to change the database URL or port. The defaults are set up to work with the Docker Compose database out of the box.

### 4. Run database migrations

```bash
pnpm --filter backend migrate
```

This runs all `.sql` files in `packages/backend/migrations/` in order.

### 5. Start the backend

```bash
pnpm --filter backend dev
```

Backend runs at **http://localhost:3001**

- `GET /health` — health check
- `GET /api-docs` — Swagger UI (interactive API docs)
- `GET /openapi.json` — raw OpenAPI spec

### 6. Start the frontend

In a separate terminal:

```bash
pnpm --filter frontend dev
```

Frontend runs at **http://localhost:5173**

---

## Running Both Servers Together

```bash
pnpm dev
```

Starts backend and frontend in parallel.

---

## Project Structure

```
invoicelab/
├── docker-compose.yml          # Postgres service
├── package.json                # Workspace root (pnpm)
├── pnpm-workspace.yaml
└── packages/
    ├── backend/
    │   ├── .env.example        # Environment variables template
    │   ├── migrations/
    │   │   └── 001_init.sql    # Schema: clients, invoices, line_items
    │   └── src/
    │       ├── db/
    │       │   ├── client.ts   # pg Pool connection
    │       │   └── migrate.ts  # Migration runner
    │       ├── routes/
    │       │   ├── clients.ts  # CRUD for clients
    │       │   └── invoices.ts # CRUD + status transitions for invoices
    │       └── index.ts        # Express app entry point
    └── frontend/
        └── src/
            ├── api/
            │   └── client.ts   # Typed fetch wrappers for all endpoints
            └── pages/
                ├── ClientsPage.tsx
                ├── InvoicesPage.tsx
                ├── InvoiceFormPage.tsx
                └── InvoiceDetailPage.tsx
```

---

## API Reference

Full interactive docs available at **http://localhost:3001/api-docs** when the backend is running.

### Clients

| Method | Path            | Description          |
|--------|-----------------|----------------------|
| GET    | `/clients`      | List all clients     |
| POST   | `/clients`      | Create a client      |
| GET    | `/clients/:id`  | Get client by ID     |
| PUT    | `/clients/:id`  | Update a client      |
| DELETE | `/clients/:id`  | Delete a client      |

### Invoices

| Method | Path                    | Description                          |
|--------|-------------------------|--------------------------------------|
| GET    | `/invoices`             | List all invoices (with subtotals)   |
| POST   | `/invoices`             | Create invoice with line items       |
| GET    | `/invoices/:id`         | Get invoice with line items          |
| PUT    | `/invoices/:id`         | Update invoice (draft only)          |
| DELETE | `/invoices/:id`         | Delete invoice (draft only)          |
| PATCH  | `/invoices/:id/status`  | Transition status (draft→sent→paid)  |
| GET    | `/invoices/:id/summary` | Get totals, tax, grand total         |

---

## Invoice Status Workflow

```
draft ──► sent ──► paid
```

- Only `draft` invoices can be edited or deleted.
- Transitions are one-way and enforced by the API.

---

## QA Surface

This app is intentionally designed with things to find and test:

| Area | What to explore |
|------|-----------------|
| **API** | Swagger UI at `/api-docs`, raw spec at `/openapi.json` |
| **Status guards** | Try invalid transitions (e.g. `paid → draft`) — should return `400` |
| **Numeric edge cases** | Tax rounding on `GET /invoices/:id/summary` (e.g. 3 × $1.005 at 10%) |
| **Constraints** | Duplicate client email → `409`; FK violation on client delete → `500` |
| **Edit guards** | `PUT /invoices/:id` on a `sent` invoice → `400` |
| **Empty line items** | `POST /invoices` with no line items → `400` from Zod validation |
| **UI automation** | Forms, dynamic line items table, status badge filters, navigation |
| **DB layer** | Transactions on invoice create/update — all-or-nothing with line items |

---

## Resetting the Database

To wipe all data and start fresh:

```bash
docker compose down -v
docker compose up -d
pnpm --filter backend migrate
```
