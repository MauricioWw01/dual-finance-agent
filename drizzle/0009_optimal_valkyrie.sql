CREATE TABLE "monthly_closing" (
	"user_id" integer NOT NULL,
	"id" serial PRIMARY KEY NOT NULL,
	"month" text NOT NULL,
	"status" text NOT NULL,
	"net_profit_cents" bigint NOT NULL,
	"distributed_cents" bigint NOT NULL,
	"closed_at" timestamp DEFAULT now() NOT NULL,
	"reopened_at" timestamp
);
--> statement-breakpoint
ALTER TABLE "monthly_closing" ADD CONSTRAINT "monthly_closing_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "monthly_closing_user_month_uq" ON "monthly_closing" USING btree ("user_id","month");