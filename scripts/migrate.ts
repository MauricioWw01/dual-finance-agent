import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import { migrate } from "drizzle-orm/neon-http/migrator";
import { DEFAULT_CATEGORIES } from "../src/lib/categorize";
import { categories } from "../src/db/schema";

// Aplica migrations (apenas aditivas) e semeia categorias padrão de forma idempotente.
const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL não configurada");
const db = drizzle(neon(url));
await migrate(db, { migrationsFolder: "./drizzle" });
await db.insert(categories).values(DEFAULT_CATEGORIES).onConflictDoNothing();
console.log("Migrations e seed de categorias aplicados.");