ALTER TABLE "posts" ADD COLUMN "creation_key" text;
--> statement-breakpoint
ALTER TABLE "posts" ADD COLUMN "creation_request_hash" text;
--> statement-breakpoint
-- Recuperar apenas associações inequívocas ainda existentes (incluindo reservas expiradas).
-- Nunca inferir a identidade pelo conteúdo, nem converter JSON arbitrário em UUID.
WITH candidates AS (
  SELECT p.id, i.key, i.request_hash,
         count(*) OVER (PARTITION BY p.id) AS associations
  FROM idempotency_keys i
  JOIN posts p ON p.id::text = (i.response #>> '{post,id}') AND p.author_id = i.user_id
  WHERE i.operation = 'post.create'
    AND i.key ~ '^[A-Za-z0-9_-]{16,128}$'
    AND i.request_hash ~ '^[0-9a-f]{64}$'
)
UPDATE posts p SET creation_key = c.key, creation_request_hash = c.request_hash
FROM candidates c WHERE p.id = c.id AND c.associations = 1;
--> statement-breakpoint
CREATE UNIQUE INDEX "posts_author_creation_key_unique" ON "posts" USING btree ("author_id", "creation_key");
