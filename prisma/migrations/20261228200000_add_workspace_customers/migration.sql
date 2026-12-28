-- Customers a business adds by hand, and an empty column that links an invoice or an appointment to one.
-- Only adds: no row that exists is changed.
-- AlterTable
ALTER TABLE "Invoice" ADD COLUMN     "workspaceCustomerId" TEXT;

-- AlterTable
ALTER TABLE "staff_slot_blocks" ADD COLUMN     "workspace_customer_id" TEXT;

-- CreateTable
CREATE TABLE "workspace_customers" (
    "id" TEXT NOT NULL,
    "workspace_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "phone" TEXT,
    "email" TEXT,
    "address" TEXT,
    "note" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "archived_at" TIMESTAMP(3),

    CONSTRAINT "workspace_customers_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "workspace_customers_workspace_id_name_idx" ON "workspace_customers"("workspace_id", "name");

-- CreateIndex
CREATE INDEX "Invoice_workspaceCustomerId_idx" ON "Invoice"("workspaceCustomerId");

-- CreateIndex
CREATE INDEX "staff_slot_blocks_workspace_customer_id_idx" ON "staff_slot_blocks"("workspace_customer_id");

-- AddForeignKey
ALTER TABLE "Invoice" ADD CONSTRAINT "Invoice_workspaceCustomerId_fkey" FOREIGN KEY ("workspaceCustomerId") REFERENCES "workspace_customers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "workspace_customers" ADD CONSTRAINT "workspace_customers_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "staff_slot_blocks" ADD CONSTRAINT "staff_slot_blocks_workspace_customer_id_fkey" FOREIGN KEY ("workspace_customer_id") REFERENCES "workspace_customers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

