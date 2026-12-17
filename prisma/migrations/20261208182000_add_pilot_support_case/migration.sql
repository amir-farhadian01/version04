CREATE TYPE "PilotSupportStatus" AS ENUM ('open', 'in_review', 'resolved');

CREATE TABLE "pilot_support_cases" (
  "order_id" TEXT NOT NULL,
  "assigned_operator_id" TEXT,
  "status" "PilotSupportStatus" NOT NULL DEFAULT 'open',
  CONSTRAINT "pilot_support_cases_pkey" PRIMARY KEY ("order_id")
);

ALTER TABLE "pilot_support_cases"
  ADD CONSTRAINT "pilot_support_cases_order_id_fkey"
  FOREIGN KEY ("order_id") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "pilot_support_cases"
  ADD CONSTRAINT "pilot_support_cases_assigned_operator_id_fkey"
  FOREIGN KEY ("assigned_operator_id") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
