CREATE TYPE "BookingSide" AS ENUM ('customer', 'business');

CREATE TYPE "BookingTimeProposalStatus" AS ENUM ('open', 'accepted', 'declined', 'withdrawn', 'closed');

CREATE TABLE "booking_time_proposals" (
  "id" TEXT NOT NULL,
  "order_id" TEXT NOT NULL,
  "proposed_by" "BookingSide" NOT NULL,
  "proposed_by_id" TEXT,
  "start_at" TIMESTAMP(3) NOT NULL,
  "previous_start_at" TIMESTAMP(3),
  "status" "BookingTimeProposalStatus" NOT NULL DEFAULT 'open',
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "ended_at" TIMESTAMP(3),
  CONSTRAINT "booking_time_proposals_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "booking_time_proposals_order_id_created_at_idx"
  ON "booking_time_proposals"("order_id", "created_at");

-- One open proposal per order. Prisma cannot describe a partial index in the schema.
CREATE UNIQUE INDEX "booking_time_proposals_one_open_per_order"
  ON "booking_time_proposals"("order_id") WHERE "status" = 'open';

ALTER TABLE "booking_time_proposals"
  ADD CONSTRAINT "booking_time_proposals_order_id_fkey"
  FOREIGN KEY ("order_id") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "booking_time_proposals"
  ADD CONSTRAINT "booking_time_proposals_proposed_by_id_fkey"
  FOREIGN KEY ("proposed_by_id") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
