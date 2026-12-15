import { pgTable, serial, text, integer, date, timestamp, uniqueIndex } from "drizzle-orm/pg-core";

export const scopeValues = ["PF", "PJ"] as const;
export const kindValues = ["in", "out"] as const;
export type Scope = (typeof scopeValues)[number];
export type Kind = (typeof kindValues)[number];

export const accounts = pgTable("accounts", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  scope: text("scope").$type<Scope>().notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const categories = pgTable(
  "categories",
  {
    id: serial("id").primaryKey(),
    name: text("name").notNull(),
    scope: text("scope").$type<Scope>().notNull(),
    kind: text("kind").$type<Kind>().notNull(),
  },
  (t) => [uniqueIndex("categories_name_scope_kind_uq").on(t.name, t.scope, t.kind)],
);

export const transactions = pgTable("transactions", {
  id: serial("id").primaryKey(),
  accountId: integer("account_id").references(() => accounts.id),
  categoryId: integer("category_id").references(() => categories.id),
  scope: text("scope").$type<Scope>().notNull(),
  kind: text("kind").$type<Kind>().notNull(),
  amountCents: integer("amount_cents").notNull(),
  description: text("description").notNull(),
  date: date("date").notNull(),
  proLaboreId: integer("pro_labore_id"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const goals = pgTable("goals", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  scope: text("scope").$type<Scope>().notNull(),
  targetCents: integer("target_cents").notNull(),
  savedCents: integer("saved_cents").default(0).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const proLabore = pgTable("pro_labore", {
  id: serial("id").primaryKey(),
  month: text("month").notNull(), // YYYY-MM
  amountCents: integer("amount_cents").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});
