import { Router, Request, Response } from "express";
import { db } from "../db/client";
import { z } from "zod";

export const clientsRouter = Router();

const ClientBody = z.object({
  name: z.string().min(1),
  email: z.string().email(),
  address: z.string().optional(),
});

/**
 * @swagger
 * /clients:
 *   get:
 *     summary: List all clients
 *     tags: [Clients]
 *     responses:
 *       200:
 *         description: Array of clients ordered by creation date descending
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 $ref: '#/components/schemas/Client'
 */
clientsRouter.get("/", async (_req: Request, res: Response) => {
  const { rows } = await db.query("SELECT * FROM clients ORDER BY created_at DESC");
  res.json(rows);
});

/**
 * @swagger
 * /clients/{id}:
 *   get:
 *     summary: Get a client by ID
 *     tags: [Clients]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         example: 1
 *     responses:
 *       200:
 *         description: Client object
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Client'
 *       404:
 *         description: Client not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
clientsRouter.get("/:id", async (req: Request, res: Response) => {
  const { rows } = await db.query("SELECT * FROM clients WHERE id = $1", [req.params.id]);
  if (rows.length === 0) return res.status(404).json({ error: "Client not found" });
  res.json(rows[0]);
});

/**
 * @swagger
 * /clients:
 *   post:
 *     summary: Create a client
 *     tags: [Clients]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/ClientInput'
 *     responses:
 *       201:
 *         description: Created client
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Client'
 *       400:
 *         description: Validation error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ValidationError'
 *       409:
 *         description: Email already exists
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
clientsRouter.post("/", async (req: Request, res: Response) => {
  const parsed = ClientBody.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });

  const { name, email, address } = parsed.data;
  try {
    const { rows } = await db.query(
      "INSERT INTO clients (name, email, address) VALUES ($1, $2, $3) RETURNING *",
      [name, email, address ?? null]
    );
    res.status(201).json(rows[0]);
  } catch (err: any) {
    if (err.code === "23505") return res.status(409).json({ error: "Email already exists" });
    throw err;
  }
});

/**
 * @swagger
 * /clients/{id}:
 *   put:
 *     summary: Update a client (partial — any subset of fields)
 *     tags: [Clients]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         example: 1
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/ClientInput'
 *     responses:
 *       200:
 *         description: Updated client
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Client'
 *       400:
 *         description: Validation error or no fields provided
 *         content:
 *           application/json:
 *             schema:
 *               oneOf:
 *                 - $ref: '#/components/schemas/ValidationError'
 *                 - $ref: '#/components/schemas/Error'
 *       404:
 *         description: Client not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
clientsRouter.put("/:id", async (req: Request, res: Response) => {
  const parsed = ClientBody.partial().safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });

  const fields = Object.entries(parsed.data).filter(([, v]) => v !== undefined);
  if (fields.length === 0) return res.status(400).json({ error: "No fields to update" });

  const setClauses = fields.map(([k], i) => `${k} = $${i + 1}`).join(", ");
  const values = fields.map(([, v]) => v);

  const { rows } = await db.query(
    `UPDATE clients SET ${setClauses} WHERE id = $${fields.length + 1} RETURNING *`,
    [...values, req.params.id]
  );
  if (rows.length === 0) return res.status(404).json({ error: "Client not found" });
  res.json(rows[0]);
});

/**
 * @swagger
 * /clients/{id}:
 *   delete:
 *     summary: Delete a client
 *     tags: [Clients]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         example: 1
 *     responses:
 *       204:
 *         description: Deleted (no body)
 *       404:
 *         description: Client not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
clientsRouter.delete("/:id", async (req: Request, res: Response) => {
  const { rowCount } = await db.query("DELETE FROM clients WHERE id = $1", [req.params.id]);
  if (rowCount === 0) return res.status(404).json({ error: "Client not found" });
  res.status(204).send();
});
