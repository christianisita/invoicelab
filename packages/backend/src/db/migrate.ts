import fs from "fs";
import path from "path";
import { db } from "./client";

async function migrate() {
  const migrationsDir = path.join(__dirname, "../../migrations");
  const files = fs.readdirSync(migrationsDir).filter((f) => f.endsWith(".sql")).sort();

  for (const file of files) {
    const sql = fs.readFileSync(path.join(migrationsDir, file), "utf8");
    console.log(`Running migration: ${file}`);
    await db.query(sql);
  }

  console.log("Migrations complete.");
  await db.end();
}

migrate().catch((err) => {
  console.error(err);
  process.exit(1);
});
