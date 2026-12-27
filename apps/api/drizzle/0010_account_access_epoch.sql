ALTER TABLE "users" ADD COLUMN "access_epoch" uuid;
--> statement-breakpoint
UPDATE "users" SET "access_epoch" = gen_random_uuid() WHERE "deletion_requested_at" IS NOT NULL;
