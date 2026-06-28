import { Router, Request, Response } from "express";
import { db } from "../db/client";
import { z } from "zod";

export const invoicesRouter = Router();

const LineItemBody = z.object({
  description: z.string().min(1),
  quantity: z.number().positive(),
  unit_price: z.number().min(0),
});

const InvoiceBody = z.object({
  client_id: z.number().int().positive(),
  issue_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  due_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  tax_rate: z.number().min(0).max(100).default(0),
  notes: z.string().optional(),
  line_items: z.array(LineItemBody).min(1),
});

const VALID_TRANSITIONS: Record<string, string[]> = {
  draft: ["sent"],
  sent: ["paid"],
  paid: [],
};

/**
 * @swagger
 * /invoices:
 *   get:
 *     summary: List all invoices
 *     tags: [Invoices]
 *     responses:
 *       200:
 *         description: Array of invoices with client_name and subtotal, ordered by creation date descending
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 $ref: '#/components/schemas/Invoice'
 */
invoicesRouter.get("/", async (_req: Request, res: Response) => {
  const { rows } = await db.query(`
    SELECT i.*, c.name AS client_name,
      COALESCE(
        (SELECT SUM(quantity * unit_price) FROM line_items WHERE invoice_id = i.id), 0
      ) AS subtotal
    FROM invoices i
    JOIN clients c ON c.id = i.client_id
    ORDER BY i.created_at DESC
  `);
  res.json(rows);
});

/**
 * @swagger
 * /invoices/{id}:
 *   get:
 *     summary: Get invoice by ID with line items
 *     tags: [Invoices]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         example: 5
 *     responses:
 *       200:
 *         description: Invoice with nested line_items array
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/InvoiceDetail'
 *       404:
 *         description: Invoice not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
invoicesRouter.get("/:id", async (req: Request, res: Response) => {
  const { rows: invoiceRows } = await db.query(
    `SELECT i.*, c.name AS client_name FROM invoices i JOIN clients c ON c.id = i.client_id WHERE i.id = $1`,
    [req.params.id]
  );
  if (invoiceRows.length === 0) return res.status(404).json({ error: "Invoice not found" });

  const { rows: lineItems } = await db.query(
    "SELECT * FROM line_items WHERE invoice_id = $1 ORDER BY id",
    [req.params.id]
  );
  res.json({ ...invoiceRows[0], line_items: lineItems });
});

/**
 * @swagger
 * /invoices/{id}/summary:
 *   get:
 *     summary: Get computed totals for an invoice
 *     tags: [Invoices]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         example: 5
 *     responses:
 *       200:
 *         description: Subtotal, tax amount, and total (tax rounded to 2 decimal places)
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/InvoiceSummary'
 *       404:
 *         description: Invoice not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
invoicesRouter.get("/:id/summary", async (req: Request, res: Response) => {
  const { rows: inv } = await db.query("SELECT tax_rate FROM invoices WHERE id = $1", [req.params.id]);
  if (inv.length === 0) return res.status(404).json({ error: "Invoice not found" });

  const { rows: items } = await db.query(
    "SELECT quantity, unit_price FROM line_items WHERE invoice_id = $1",
    [req.params.id]
  );

  const subtotal = items.reduce((sum, r) => sum + Number(r.quantity) * Number(r.unit_price), 0);
  const taxRate = Number(inv[0].tax_rate);
  const taxAmount = Math.round(subtotal * (taxRate / 100) * 100) / 100;
  const total = Math.round((subtotal + taxAmount) * 100) / 100;

  res.json({ subtotal, tax_rate: taxRate, tax_amount: taxAmount, total });
});

/**
 * @swagger
 * /invoices:
 *   post:
 *     summary: Create an invoice with line items
 *     description: Creates invoice and all line items in a single transaction. Status starts as `draft`.
 *     tags: [Invoices]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/InvoiceInput'
 *     responses:
 *       201:
 *         description: Created invoice (does not include line_items — fetch GET /invoices/{id} for full detail)
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Invoice'
 *       400:
 *         description: Validation error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ValidationError'
 *       404:
 *         description: client_id does not exist
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
invoicesRouter.post("/", async (req: Request, res: Response) => {
  const parsed = InvoiceBody.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });

  const { client_id, issue_date, due_date, tax_rate, notes, line_items } = parsed.data;

  const client = await db.query("SELECT id FROM clients WHERE id = $1", [client_id]);
  if (client.rows.length === 0) return res.status(404).json({ error: "Client not found" });

  const pgClient = await db.connect();
  try {
    await pgClient.query("BEGIN");
    const { rows: inv } = await pgClient.query(
      `INSERT INTO invoices (client_id, issue_date, due_date, tax_rate, notes)
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [client_id, issue_date, due_date, tax_rate, notes ?? null]
    );
    const invoiceId = inv[0].id;

    for (const item of line_items) {
      await pgClient.query(
        "INSERT INTO line_items (invoice_id, description, quantity, unit_price) VALUES ($1, $2, $3, $4)",
        [invoiceId, item.description, item.quantity, item.unit_price]
      );
    }

    await pgClient.query("COMMIT");
    res.status(201).json(inv[0]);
  } catch (err) {
    await pgClient.query("ROLLBACK");
    throw err;
  } finally {
    pgClient.release();
  }
});

/**
 * @swagger
 * /invoices/{id}/status:
 *   patch:
 *     summary: Transition invoice status
 *     description: "Allowed transitions: draft → sent → paid. Reverse transitions are rejected."
 *     tags: [Invoices]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         example: 5
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [status]
 *             properties:
 *               status:
 *                 type: string
 *                 enum: [draft, sent, paid]
 *                 example: sent
 *     responses:
 *       200:
 *         description: Invoice with updated status
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Invoice'
 *       400:
 *         description: Invalid status value or forbidden transition
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       404:
 *         description: Invoice not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
invoicesRouter.patch("/:id/status", async (req: Request, res: Response) => {
  const { status: newStatus } = req.body;
  if (!["draft", "sent", "paid"].includes(newStatus)) {
    return res.status(400).json({ error: "Invalid status" });
  }

  const { rows } = await db.query("SELECT status FROM invoices WHERE id = $1", [req.params.id]);
  if (rows.length === 0) return res.status(404).json({ error: "Invoice not found" });

  const current = rows[0].status;
  if (!VALID_TRANSITIONS[current].includes(newStatus)) {
    return res.status(400).json({ error: `Cannot transition from '${current}' to '${newStatus}'` });
  }

  const { rows: updated } = await db.query(
    "UPDATE invoices SET status = $1, updated_at = NOW() WHERE id = $2 RETURNING *",
    [newStatus, req.params.id]
  );
  res.json(updated[0]);
});

/**
 * @swagger
 * /invoices/{id}:
 *   put:
 *     summary: Replace invoice and line items (draft only)
 *     description: Replaces all fields and deletes + re-inserts all line items in a transaction. Only allowed while status is `draft`.
 *     tags: [Invoices]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         example: 5
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/InvoiceInput'
 *     responses:
 *       200:
 *         description: Updated invoice
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Invoice'
 *       400:
 *         description: Validation error or invoice is not in draft status
 *         content:
 *           application/json:
 *             schema:
 *               oneOf:
 *                 - $ref: '#/components/schemas/ValidationError'
 *                 - $ref: '#/components/schemas/Error'
 *       404:
 *         description: Invoice not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
invoicesRouter.put("/:id", async (req: Request, res: Response) => {
  const { rows: existing } = await db.query("SELECT * FROM invoices WHERE id = $1", [req.params.id]);
  if (existing.length === 0) return res.status(404).json({ error: "Invoice not found" });
  if (existing[0].status !== "draft") {
    return res.status(400).json({ error: "Only draft invoices can be edited" });
  }

  const parsed = InvoiceBody.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });

  const { client_id, issue_date, due_date, tax_rate, notes, line_items } = parsed.data;

  const pgClient = await db.connect();
  try {
    await pgClient.query("BEGIN");
    const { rows: inv } = await pgClient.query(
      `UPDATE invoices SET client_id=$1, issue_date=$2, due_date=$3, tax_rate=$4, notes=$5, updated_at=NOW()
       WHERE id=$6 RETURNING *`,
      [client_id, issue_date, due_date, tax_rate, notes ?? null, req.params.id]
    );

    await pgClient.query("DELETE FROM line_items WHERE invoice_id = $1", [req.params.id]);
    for (const item of line_items) {
      await pgClient.query(
        "INSERT INTO line_items (invoice_id, description, quantity, unit_price) VALUES ($1, $2, $3, $4)",
        [req.params.id, item.description, item.quantity, item.unit_price]
      );
    }

    await pgClient.query("COMMIT");
    res.json(inv[0]);
  } catch (err) {
    await pgClient.query("ROLLBACK");
    throw err;
  } finally {
    pgClient.release();
  }
});

/**
 * @swagger
 * /invoices/{id}:
 *   delete:
 *     summary: Delete an invoice (draft only)
 *     description: Deletes the invoice and cascades to line_items. Only allowed while status is `draft`.
 *     tags: [Invoices]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         example: 5
 *     responses:
 *       204:
 *         description: Deleted (no body)
 *       400:
 *         description: Invoice is not in draft status
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       404:
 *         description: Invoice not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
invoicesRouter.delete("/:id", async (req: Request, res: Response) => {
  const { rows } = await db.query("SELECT status FROM invoices WHERE id = $1", [req.params.id]);
  if (rows.length === 0) return res.status(404).json({ error: "Invoice not found" });
  if (rows[0].status !== "draft") {
    return res.status(400).json({ error: "Only draft invoices can be deleted" });
  }

  await db.query("DELETE FROM invoices WHERE id = $1", [req.params.id]);
  res.status(204).send();
});
