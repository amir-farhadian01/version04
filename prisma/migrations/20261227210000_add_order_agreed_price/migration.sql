-- The package price the customer agreed to. A later change of the package does not change it.
ALTER TABLE "Order"
  ADD COLUMN "agreed_price" DOUBLE PRECISION,
  ADD COLUMN "agreed_currency" TEXT;

-- Bookings that exist already: the price of the approved contract. Without one, what was agreed
-- is not known any more, and they keep the price of today.
UPDATE "Order" o
SET "agreed_price" = COALESCE(v."amount", p."finalPrice"),
    "agreed_currency" = CASE WHEN v."amount" IS NULL THEN p."currency" ELSE COALESCE(v."currency", p."currency") END
FROM "ProviderServicePackage" p, "Order" booking
LEFT JOIN "OrderContract" c ON c."orderId" = booking."id"
LEFT JOIN "ContractVersion" v ON v."id" = c."currentVersionId" AND v."status" = 'approved'
WHERE booking."id" = o."id"
  AND p."id" = o."matchedPackageId"
  AND o."status" IN ('contracted', 'paid', 'in_progress', 'completed', 'disputed', 'closed');
