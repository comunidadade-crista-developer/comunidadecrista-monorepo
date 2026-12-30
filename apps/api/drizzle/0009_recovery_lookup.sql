ALTER TABLE "users" ADD COLUMN "recovery_lookup" text;
--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "recovery_lookup_blocked" boolean DEFAULT false NOT NULL;
--> statement-breakpoint
CREATE UNIQUE INDEX "users_recovery_lookup_unique" ON "users" USING btree ("recovery_lookup");
