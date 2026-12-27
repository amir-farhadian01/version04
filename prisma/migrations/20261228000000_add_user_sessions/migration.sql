-- One row for each device a person is signed in on. Only a hash of the refresh token is kept.
CREATE TABLE "user_sessions" (
  "id" TEXT NOT NULL,
  "user_id" TEXT NOT NULL,
  "token_hash" TEXT NOT NULL,
  "device" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "last_used_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "expires_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "user_sessions_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "user_sessions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "user_sessions_token_hash_key" ON "user_sessions"("token_hash");
CREATE INDEX "user_sessions_user_id_last_used_at_idx" ON "user_sessions"("user_id", "last_used_at");

-- Whoever is signed in stays signed in. The token itself still says when it expires.
INSERT INTO "user_sessions" ("id", "user_id", "token_hash", "device", "expires_at")
SELECT gen_random_uuid()::text, "id", encode(sha256(convert_to("refreshToken", 'UTF8')), 'hex'), "lastDevice",
       CURRENT_TIMESTAMP + INTERVAL '7 days'
FROM "User"
WHERE "refreshToken" IS NOT NULL
ON CONFLICT ("token_hash") DO NOTHING;

UPDATE "User" SET "refreshToken" = NULL WHERE "refreshToken" IS NOT NULL;
