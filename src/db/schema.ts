import { sql } from "drizzle-orm";
import { pgTable, serial, text, integer, bigint, date, timestamp, uniqueIndex, boolean } from "drizzle-orm/pg-core";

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
  userId: integer("user_id").notNull().references(() => users.id),
  id: serial("id").primaryKey(),
  accountId: integer("account_id").references(() => accounts.id),
  categoryId: integer("category_id").references(() => categories.id),
  scope: text("scope").$type<Scope>().notNull(),
  kind: text("kind").$type<Kind>().notNull(),
  amountCents: integer("amount_cents").notNull(),
  description: text("description").notNull(),
  date: date("date").notNull(),
  proLaboreId: integer("pro_labore_id"),
  profitDistributionId: integer("profit_distribution_id"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const goals = pgTable("goals", {
  userId: integer("user_id").notNull().references(() => users.id),
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  scope: text("scope").$type<Scope>().notNull(),
  targetCents: integer("target_cents").notNull(),
  savedCents: integer("saved_cents").default(0).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const proLabore = pgTable("pro_labore", {
  userId: integer("user_id").notNull().references(() => users.id),
  id: serial("id").primaryKey(),
  month: text("month").notNull(), // YYYY-MM
  amountCents: integer("amount_cents").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (t) => [uniqueIndex("pro_labore_user_month_uq").on(t.userId, t.month)]); // um pró-labore por mês

export const distributionKindValues = ["advance", "regular"] as const; // antecipação | distribuição apurada
export type DistributionKind = (typeof distributionKindValues)[number];

/** Retirada de lucro: saída na PJ + entrada na PF, vinculadas por transactions.profit_distribution_id. */
export const profitDistribution = pgTable("profit_distribution", {
  userId: integer("user_id").notNull().references(() => users.id),
  id: serial("id").primaryKey(),
  kind: text("kind").$type<DistributionKind>().notNull(),
  amountCents: integer("amount_cents").notNull(),
  date: date("date").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

/** Falhas de login por usuário digitado ("u:...") e por IP ("ip:..."), para limitar tentativas. */
export const loginAttempt = pgTable("login_attempt", {
  key: text("key").primaryKey(),
  failures: integer("failures").notNull(),
  windowStart: timestamp("window_start").defaultNow().notNull(),
  lockedUntil: timestamp("locked_until"),
});

export const roleValues =["admin", "user"] as const;
export const useModeValues = ["both", "pf", "pj"] as const;
export type UseMode = (typeof useModeValues)[number];
export type Role = (typeof roleValues)[number];

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  username: text("username").notNull(),
  name: text("name").notNull(),
  passwordHash: text("password_hash").notNull(),
  watermarkData: text("watermark_data"), // imagem em base64 (marca d'água do cliente)
  watermarkMime: text("watermark_mime"),
  watermarkVersion: integer("watermark_version").default(0).notNull(),
  /** Sessões emitidas antes deste instante deixam de valer (troca/redefinição de senha). */
  sessionsValidFrom: timestamp("sessions_valid_from"),
  role: text("role").$type<Role>().default("user").notNull(),
  useMode: text("use_mode").$type<UseMode>().default("both").notNull(), // o que o cliente controla: pf, pj ou both
  active: boolean("active").default(true).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (t) => [uniqueIndex("users_username_lower_uq").on(sql`lower(${t.username})`)]);
export const budgets = pgTable(
  "budgets",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id").notNull().references(() => users.id),
    scope: text("scope").$type<Scope>().notNull(),
    categoryId: integer("category_id").notNull().references(() => categories.id),
    limitCents: integer("limit_cents").notNull(), // limite mensal (vale para todos os meses)
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [uniqueIndex("budgets_user_scope_category_uq").on(t.userId, t.scope, t.categoryId)],
);

export const closingStatusValues = ["OPEN", "CLOSED"] as const;
export type ClosingStatus = (typeof closingStatusValues)[number];

/** Fechamento mensal da empresa. Mês CLOSED = lançamentos da empresa (PJ) e pares trancados; reabrir volta para OPEN. */
export const monthlyClosing = pgTable("monthly_closing", {
  userId: integer("user_id").notNull().references(() => users.id),
  id: serial("id").primaryKey(),
  month: text("month").notNull(), // YYYY-MM
  status: text("status").$type<ClosingStatus>().notNull(),
  netProfitCents: bigint("net_profit_cents", { mode: "number" }).notNull(), // resultado (estimativa de caixa) no fechamento
  distributedCents: bigint("distributed_cents", { mode: "number" }).notNull(), // retiradas de lucro do mês no fechamento
  closedAt: timestamp("closed_at").defaultNow().notNull(),
  reopenedAt: timestamp("reopened_at"),
}, (t) => [uniqueIndex("monthly_closing_user_month_uq").on(t.userId, t.month)]);
