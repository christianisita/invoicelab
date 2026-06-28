import express from "express";
import cors from "cors";
import swaggerJsdoc from "swagger-jsdoc";
import swaggerUi from "swagger-ui-express";
import { clientsRouter } from "./routes/clients";
import { invoicesRouter } from "./routes/invoices";

const app = express();
const PORT = process.env.PORT ?? 3001;

app.use(cors());
app.use(express.json());

const swaggerSpec = swaggerJsdoc({
  definition: {
    openapi: "3.0.0",
    info: {
      title: "InvoiceLab API",
      version: "1.0.0",
      description: "REST API for managing clients, invoices, and line items",
    },
    servers: [{ url: `http://localhost:${PORT}` }],
    tags: [
      { name: "Clients", description: "Client management" },
      { name: "Invoices", description: "Invoice lifecycle (draft → sent → paid)" },
      { name: "Health", description: "Service health check" },
    ],
    components: {
      schemas: {
        Client: {
          type: "object",
          properties: {
            id: { type: "integer", example: 1 },
            name: { type: "string", example: "Acme Corp" },
            email: { type: "string", format: "email", example: "billing@acme.com" },
            address: { type: "string", nullable: true, example: "123 Main St" },
            created_at: { type: "string", format: "date-time" },
          },
        },
        ClientInput: {
          type: "object",
          required: ["name", "email"],
          properties: {
            name: { type: "string", minLength: 1, example: "Acme Corp" },
            email: { type: "string", format: "email", example: "billing@acme.com" },
            address: { type: "string", example: "123 Main St" },
          },
        },
        LineItem: {
          type: "object",
          properties: {
            id: { type: "integer", example: 10 },
            invoice_id: { type: "integer", example: 5 },
            description: { type: "string", example: "Consulting hours" },
            quantity: { type: "number", example: 8 },
            unit_price: { type: "number", example: 150.0 },
          },
        },
        LineItemInput: {
          type: "object",
          required: ["description", "quantity", "unit_price"],
          properties: {
            description: { type: "string", minLength: 1, example: "Consulting hours" },
            quantity: { type: "number", exclusiveMinimum: 0, example: 8 },
            unit_price: { type: "number", minimum: 0, example: 150.0 },
          },
        },
        Invoice: {
          type: "object",
          properties: {
            id: { type: "integer", example: 5 },
            client_id: { type: "integer", example: 1 },
            client_name: { type: "string", example: "Acme Corp" },
            status: { type: "string", enum: ["draft", "sent", "paid"], example: "draft" },
            issue_date: { type: "string", format: "date", example: "2026-06-01" },
            due_date: { type: "string", format: "date", example: "2026-06-30" },
            tax_rate: { type: "number", example: 10 },
            notes: { type: "string", nullable: true },
            subtotal: { type: "number", example: 1200.0 },
            created_at: { type: "string", format: "date-time" },
            updated_at: { type: "string", format: "date-time" },
          },
        },
        InvoiceDetail: {
          allOf: [
            { $ref: "#/components/schemas/Invoice" },
            {
              type: "object",
              properties: {
                line_items: {
                  type: "array",
                  items: { $ref: "#/components/schemas/LineItem" },
                },
              },
            },
          ],
        },
        InvoiceInput: {
          type: "object",
          required: ["client_id", "issue_date", "due_date", "line_items"],
          properties: {
            client_id: { type: "integer", example: 1 },
            issue_date: { type: "string", format: "date", example: "2026-06-01" },
            due_date: { type: "string", format: "date", example: "2026-06-30" },
            tax_rate: { type: "number", minimum: 0, maximum: 100, default: 0, example: 10 },
            notes: { type: "string", example: "Net 30" },
            line_items: {
              type: "array",
              minItems: 1,
              items: { $ref: "#/components/schemas/LineItemInput" },
            },
          },
        },
        InvoiceSummary: {
          type: "object",
          properties: {
            subtotal: { type: "number", example: 1200.0 },
            tax_rate: { type: "number", example: 10 },
            tax_amount: { type: "number", example: 120.0 },
            total: { type: "number", example: 1320.0 },
          },
        },
        ValidationError: {
          type: "object",
          properties: {
            error: {
              type: "object",
              properties: {
                formErrors: { type: "array", items: { type: "string" } },
                fieldErrors: {
                  type: "object",
                  additionalProperties: { type: "array", items: { type: "string" } },
                },
              },
            },
          },
        },
        Error: {
          type: "object",
          properties: {
            error: { type: "string", example: "Not found" },
          },
        },
      },
    },
  },
  apis: ["./src/routes/*.ts", "./src/index.ts"],
});

app.get("/openapi.json", (_req, res) => res.json(swaggerSpec));
app.use(
  "/api-docs",
  swaggerUi.serve,
  swaggerUi.setup(undefined, {
    swaggerOptions: { url: "/openapi.json" },
  }),
);

app.use("/clients", clientsRouter);
app.use("/invoices", invoicesRouter);

/**
 * @swagger
 * /health:
 *   get:
 *     summary: Health check
 *     tags: [Health]
 *     responses:
 *       200:
 *         description: Service is up
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 status:
 *                   type: string
 *                   example: ok
 */
app.get("/health", (_req, res) => res.json({ status: "ok" }));

app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error(err);
  res.status(500).json({ error: "Internal server error" });
});

app.listen(PORT, () => {
  console.log(`Backend running at http://localhost:${PORT}`);
  console.log(`Swagger UI at  http://localhost:${PORT}/api-docs`);
});
