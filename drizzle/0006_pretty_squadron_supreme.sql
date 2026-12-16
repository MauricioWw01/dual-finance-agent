CREATE TABLE "profit_distribution" (
	"user_id" integer NOT NULL,
	"id" serial PRIMARY KEY NOT NULL,
	"kind" text NOT NULL,
	"amount_cents" integer NOT NULL,
	"date" date NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "transactions" ADD COLUMN "profit_distribution_id" integer;--> statement-breakpoint
ALTER TABLE "profit_distribution" ADD CONSTRAINT "profit_distribution_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;