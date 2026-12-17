-- Existing orders remain unknown; do not infer an outcome from match exhaustion.
ALTER TABLE "Order" ADD COLUMN "last_submit_match_outcome" TEXT;
