import { Pool } from "pg";

export const db = new Pool({
  connectionString: process.env.DATABASE_URL ?? "postgres://playground:playground@localhost:5432/invoices",
});
